import { runStudio, localBook } from './research-studio.mjs';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Worker } from 'node:worker_threads';
import { McsError, CODES } from '../shared/errors.mjs';
import { kernelFileHash } from '../core/formal/kernel.mjs';
import { reviewState } from '../shared/research-run.mjs';
import { fingerprint } from '../shared/research-logic.mjs';
import { verifyResearchProof } from './research-verifier.mjs';
import { isLoopbackHost } from './deployment.mjs';

const invalid = (message,status=400) => new McsError(status===403?CODES.FORBIDDEN:CODES.BAD_REQUEST,message,status);
const requireLocal = req => {
  const origin=req.headers.origin;
  let same=false;
  try { same=!origin || new URL(origin).host===req.headers.host; } catch { /* reject */ }
  if (!isLoopbackHost(req.headers.host) || !same ||
      (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site']))) {
    throw invalid('只允许同源本机请求 · Same-origin loopback only',403);
  }
};
const limit = 3;
function openJournal(path) {
  mkdirSync(path,{recursive:true,mode:0o700});
  const db=new DatabaseSync(join(path,'checkpoints.sqlite3'));
  db.exec(`PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS studies(
      id TEXT PRIMARY KEY, origin TEXT NOT NULL, status TEXT NOT NULL, head TEXT NOT NULL, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS trials(
      id TEXT NOT NULL REFERENCES studies(id) ON DELETE CASCADE, idx INTEGER NOT NULL, body TEXT NOT NULL,
      PRIMARY KEY(id,idx));
    UPDATE studies SET status='interrupted' WHERE status='running';`);
  return db;
}

export function createResearchRunner(config) {
  let journal;
  const jobs=new Map();
  const database=()=>journal??=openJournal(join(dirname(config.dbFile),'research'));
  const update=(id,status)=>database().prepare('UPDATE studies SET status=?,updated=? WHERE id=?').run(status,new Date().toISOString(),id);
  const fetchRow=id=>database().prepare('SELECT * FROM studies WHERE id=?').get(id);
  const atomic=fn=>{
    const db=database();
    db.exec('BEGIN IMMEDIATE');
    try {fn(db);db.exec('COMMIT');}
    catch (error) {db.exec('ROLLBACK');throw error;}
  };
  function read(row) {
    const history=database().prepare('SELECT body FROM trials WHERE id=? ORDER BY idx').all(row.id).map(r=>JSON.parse(r.body));
    return {status:row.status,updated:row.updated,state:{...JSON.parse(row.head),history}};
  }
  function halt(id,status) {
    const worker=jobs.get(id);
    if (worker) {
      jobs.delete(id);
      void worker.terminate();
    }
    update(id,status);
  }
  function run(id) {
    if (jobs.has(id)) return;
    if (jobs.size>=limit) throw invalid('请先暂停一项本机计算 · Local runner busy',429);
    const {state}=read(fetchRow(id));
    reviewState(state);
    const worker=new Worker(new URL('./research-worker.mjs',import.meta.url),{
      workerData:{state,repoRoot:config.repoRoot},
      execArgv:[],resourceLimits:{maxOldGenerationSizeMb:256},
    });
    jobs.set(id,worker);
    const fail=()=>{if(jobs.get(id)===worker) halt(id,'interrupted');};
    worker.on('message',({done,head,trial})=>{
      if (jobs.get(id)!==worker) return;
      if (done) {halt(id,'complete');return;}
      try {
        atomic(db=>{
          if (head) {
            db.prepare('INSERT INTO trials VALUES(?,?,?)').run(id,trial.index,JSON.stringify(trial));
            db.prepare('UPDATE studies SET head=?,updated=? WHERE id=?').run(JSON.stringify(head),new Date().toISOString(),id);
          } else {
            db.prepare('UPDATE trials SET body=? WHERE id=? AND idx=?').run(JSON.stringify(trial),id,trial.index);
          }
        });
        worker.postMessage('continue');
      } catch {fail();}
    });
    worker.on('exit',fail);
    worker.on('error',fail);
    update(id,'running');
    worker.postMessage('continue');
  }
  return {
    bodyLimit(req) {
      requireLocal(req);
      return req.headers['x-mcs-studio'] === '2' ? 116*1024*1024 : 16*1024*1024;
    },
    request({action,token,state}) {
      if (typeof token!=='string' || !/^[a-f0-9]{64}$/.test(token)) throw invalid('任务凭据有误 · Invalid handle');
      const id=fingerprint(token);
      const row=fetchRow(id);
      if (action==='start') {
        try {reviewState(state);}
        catch {throw invalid('研究检查点损坏 · Invalid checkpoint');}
        const origin=fingerprint(state);
        if (row) {
          if (row.origin!==origin) throw invalid('请另开任务，检查点已存在 · Checkpoint already exists',409);
          return read(row);
        }
        if (jobs.size>=limit) throw invalid('请先暂停一项本机计算 · Local runner busy',429);
        const {history,...head}=state;
        atomic(db=>{
          db.prepare('INSERT INTO studies VALUES(?,?,?,?,?)').run(id,origin,'paused',JSON.stringify(head),new Date().toISOString());
          const add=db.prepare('INSERT INTO trials VALUES(?,?,?)');
          for (const {receipt,...trial} of history) add.run(id,trial.index,JSON.stringify(trial));
        });
        run(id);
      } else {
        if (!row) throw invalid('找不到这个本机任务 · No such checkpoint',404);
        if (action==='pause') {
          if (row.status==='running') halt(id,'paused');
        } else if (action==='resume') {
          if (row.status!=='complete') run(id);
        } else if (action==='remove') {
          if (row.status==='running') throw invalid('请先暂停计算 · Pause the run first',409);
          database().prepare('DELETE FROM studies WHERE id=?').run(id);
          return {status:'removed'};
        } else if (action!=='read') throw invalid('未知操作 · Unknown action');
      }
      return read(fetchRow(id));
    },
    close(){
      for(const id of jobs.keys()) halt(id,'interrupted');
      journal?.close();
      journal=undefined;
    },
  };
}

export function registerResearchLocal({route,config,enabled}) {
  const local=enabled && !config.publicMode && isLoopbackHost(config.host);
  route('GET',/^\/api\/v2\/research\/runtime$/, async ({req})=>{
    if (!local) return {local:false};
    requireLocal(req);
    let checkerSha256=null;
    try {checkerSha256=kernelFileHash(config.repoRoot);} catch { /* kernel optional */ }
    const root=config.repoRoot&&join(config.repoRoot,'mcs-foundations');
    const studio=Boolean(root && existsSync(join(root,'book/tools/studio.py')) && existsSync(join(root,'next/lab/review.py')));
    const book=Boolean(root && ['MCS.pdf','MCS-practice.pdf'].every(x=>existsSync(join(root,'book/output',x))));
    return {local:true,checkerSha256,studio,book};
  });
  if(!local) return;
  route('GET',/^\/api\/v2\/research\/(book|practice)\.pdf$/,async ({req,res,params})=>{
    requireLocal(req);
    return localBook(config.repoRoot, params[0], res);
  });
  const runner=createResearchRunner(config);
  let active=0;
  route('POST',/^\/api\/v2\/research\/local$/,async ({req,body,res})=>{
    requireLocal(req);
    if(!body || typeof body!=='object') throw invalid('研究请求有误 · Invalid research request');
    if(body.action==='studio') {
      if(req.headers['x-mcs-studio'] !== '2') throw invalid('请从本机研究台打开。',403);
      return runStudio(config.repoRoot, body.job, res);
    }
    if(body.action==='verify'){
      if (active>=limit) throw invalid('本机复核繁忙 · Verification busy',429);
      active++;
      try { return await verifyResearchProof(body.problem,body.bundle,config.repoRoot); }
      finally {active--;}
    }
    return runner.request(body);
  });
  return runner;
}
