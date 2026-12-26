// Manual, opt-in browser integration with a local llama.cpp binary and a local GGUF.
// No downloads. The source, hidden text and signature below are fixed synthetic fixtures.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {startTestServer} from './helpers.mjs';
import {CHROME_PATH,PLAYWRIGHT_SPECIFIER} from './browser-runtime.mjs';
import {parseSuggestion,echoes} from '../web/src/studio/proposals.ts';
import assert from 'node:assert/strict';

async function probe(binary,weight) {
  for (const path of [binary,weight]) assert.ok((await stat(path)).isFile());
  const port=8080, endpoint='http://127.0.0.1:'+port;
  const guard=createServer().listen(port,'127.0.0.1');
  await once(guard,'listening');
  await new Promise((done)=>guard.close(done));
  const {chromium}=await import(PLAYWRIGHT_SPECIFIER);
  const host=await startTestServer();
  host.config.dev=false;
  const scratch=await mkdtemp(join(tmpdir(),'mcs-llama-probe-'));
  let browser,model;
  try {
    browser=await chromium.launch({executablePath:CHROME_PATH??undefined,headless:true,
      args:['--proxy-server=http://127.0.0.1:1','--proxy-bypass-list=<-loopback>;'+host.origin+';'+endpoint]});
    const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1180,height:870}});
    const page=await ctx.newPage();
    const sent=[],errors=[];
    const by=x=>page.getByTestId(x);
    page.on('pageerror',e=>errors.push(e.message));
    await ctx.route('**/*',async r=>{
      const req=r.request(),url=req.url();
      if(new URL(url).origin===host.origin)return r.continue();
      if(url===endpoint+'/v1/chat/completions'){
        if(req.method()==='POST') {
          if(req.postData().includes('封存')){errors.push('未选文字');return r.abort();}
          sent.push(req.postDataJSON());
        }
        return r.continue();
      }
      errors.push('Unexpected destination');
      return r.abort();
    });
    model=spawn(binary,['--host','127.0.0.1','--port',String(port),'--cors-origins',host.origin,
      '--no-webui','--offline','--no-slots','-np','1','-c','8192','--seed','12345','--temp','0',
      '--alias','mcs-sample','-m',weight],{cwd:scratch,env:{HOME:scratch,TMPDIR:scratch,PATH:'/usr/bin:/bin'},
      stdio:'ignore'});
    await once(model,'spawn');
    let ready=false;
    for(let i=0;i<200&&!ready;i++){
      await pause(180);
      assert.equal(model.exitCode,null,'llama-server failed to start. Check flags and weights.');
      try {ready=(await fetch(endpoint+'/health',{redirect:'error',signal:AbortSignal.timeout(480)})).ok;}
      catch {/* Booting */}
    }
    assert.ok(ready,'The local model did not report readiness.');
    page.setDefaultTimeout(15000);
    await page.goto(host.origin+'/lab',{waitUntil:'domcontentloaded'});
    await by('research-studio').click();
    await by('studio-desk').waitFor();
    await by('digest-body').fill('本次封存，不用。\n\n命题　已知甲和乙同时成立，即 P ∧ Q。可据此得到甲成立，记作 P。若只知道甲成立，无法据此断定乙成立。');
    await by('digest-edition').fill('私有封存的题名');
    await by('digest-env').selectOption('custom');
    await by('studio-desk').locator('textarea').last().fill(JSON.stringify({id:'logic',version:'1',bases:['o'],
      constants:{P:['o','命题甲'],Q:['o','命题乙']}}));
    await by('digest-run').click();
    await by('studio-desk').locator('.ms-segments input').last().check();
    await by('digest-assistant').locator('summary').click();
    await by('digest-model').fill('mcs-sample');
    await by('digest-port').selectOption(String(port));
    await by('digest-structured').check();
    assert.ok(await by('digest-ask').isDisabled());
    await by('digest-consent').check();
    await by('digest-ask').click();
    await page.waitForFunction(()=>!document.querySelector('[data-testid=digest-consent]')?.disabled,
      undefined,{timeout:110000});
    assert.equal(sent.length,1);
    assert.equal(sent[0].response_format.type,'json_schema');
    const body=JSON.parse(sent[0].messages[1].content);
    assert.deepEqual(Object.keys(body).sort(),['segments','signature']);
    assert.deepEqual(body.segments.map(r=>r.id),['p1.l3']);
    const raw=await by('digest-response').inputValue();
    const proposal=parseSuggestion(raw,['p1.l3']);
    const flags=echoes(proposal,body.segments);
    const controls=by('studio-desk').locator('.ms-generate section input[type="checkbox"]');
    await by('digest-adopt').waitFor();
    if(flags.reading.length)assert.ok(!(await controls.nth(proposal.claims.length).isChecked()));
    if(flags.example.length)assert.ok(!(await controls.nth(proposal.claims.length+1).isChecked()));
    assert.ok(await controls.first().isChecked(),'No proposed first formula survived trial compilation.');
    await by('digest-adopt').click();
    await by('studio-tab-math').click();
    await by('digest-compile').click();
    await by('digest-typed').waitFor();
    assert.deepEqual(errors,[]);
    assert.equal(sent.length,1);
    console.log(JSON.stringify({sent:sent.length,segments:body.segments.length,
      expression:proposal.claims[0].expr,compiled:true,readingOverlap:!!flags.reading.length,
      exerciseExample:!!flags.example.length,workflow:'synthetic only, not approved'}));
  } finally {
    if(model?.pid&&model.exitCode===null&&model.signalCode===null){
      const stopped=once(model,'exit');
      model.kill('SIGTERM');
      const timer=setTimeout(()=>model.kill('SIGKILL'),4500);
      try{await stopped;}finally{clearTimeout(timer);}
    }
    try{await browser?.close();}finally{
      await host.cleanup();
      await rm(scratch,{recursive:true,force:true});
    }
  }
}
if(process.argv[2]&&process.argv[3]){
  await probe(resolve(process.argv[2]),resolve(process.argv[3]));
}else{
  console.log('自选本机实测 · node tests/studio-model.local.mjs <llama-server> <weights.gguf>');
}
