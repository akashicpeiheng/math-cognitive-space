import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { dirname, join, resolve, sep } from 'node:path';
import { loadOntology } from '../core/ontology.mjs';
import { CONTENT_ROOT } from '../core/content-library.mjs';
import { checkContribution, digest } from '../core/community-content.mjs';
import { receiptText } from '../server/contributions.mjs';

function checkedOutputs(root, bundle, ontology) {
  if (bundle.schema !== 'mcs-contribution-export/1' || !/^[a-f0-9-]{36}$/.test(bundle.id) || !Number.isSafeInteger(bundle.submittedRevision)) {
    throw Error('Invalid contribution export');
  }
  const records = checkContribution(root, bundle.draft, ontology);
  if (JSON.stringify(records) !== JSON.stringify(bundle.files)) throw Error('Approved files differ from the current candidate');
  const outputs = [...records, {path:'credits/'+bundle.id+'.json', source:receiptText(bundle), baseHash:null}];
  for (const record of outputs) {
    const target = resolve(root, record.path);
    for (const path of [target, dirname(target)]) {
      if (!path.startsWith(root+sep) || (existsSync(path) && !realpathSync(path).startsWith(root+sep))) throw Error('Invalid public path: '+record.path);
    }
    if ((existsSync(target) ? digest(readFileSync(target,'utf8')) : null) !== record.baseHash) throw Error('Conflict: '+record.path);
  }
  return outputs;
}

export function importApproved(rootDirectory, bundle, ontology, apply=false) {
  const root = realpathSync(rootDirectory);
  if (!apply) return checkedOutputs(root,bundle,ontology).map(f=>f.path);

  const lock = join(root,'.contribution-import.lock');
  writeFileSync(lock,String(bundle.id),{flag:'wx'});
  let work;
  const installed = [];
  try {
    const outputs = checkedOutputs(root,bundle,ontology);
    work = mkdtempSync(join(root,'.contribution-import-'));
    for (const [i,file] of outputs.entries()) writeFileSync(join(work,String(i)),file.source);
    for (const [i,file] of outputs.entries()) {
      const target = join(root,file.path);
      mkdirSync(dirname(target),{recursive:true});
      const original = existsSync(target) ? readFileSync(target) : null;
      if ((original ? digest(original.toString('utf8')) : null) !== file.baseHash) throw Error('Conflict: '+file.path);
      renameSync(join(work,String(i)),target);
      installed.push({target,original});
    }
    return outputs.map(f=>f.path);
  } catch (error) {
    for (const {target,original} of installed.reverse()) {
      if (original) writeFileSync(target,original);
      else unlinkSync(target);
    }
    throw error;
  } finally {
    if (work) rmSync(work,{recursive:true,force:true});
    unlinkSync(lock);
  }
}

if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const [file,mode='--check']=process.argv.slice(2);
  if(!file||!['--check','--apply'].includes(mode))throw Error('node scripts/import-contribution.mjs <approved.json> [--check|--apply]');
  const files=importApproved(CONTENT_ROOT,JSON.parse(readFileSync(file,'utf8')),await loadOntology(),mode==='--apply');
  console.log(mode,files.join('\n'));
}
