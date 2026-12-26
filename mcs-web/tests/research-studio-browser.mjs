import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from 'fflate';
import { startTestServer } from './helpers.mjs';
import { CHROME_PATH, PLAYWRIGHT_SPECIFIER } from './browser-runtime.mjs';
import { readResearchPackage,createResearchPackage } from '../web/src/research/exchange.ts';
const { chromium }=await import(PLAYWRIGHT_SPECIFIER);
let host,browser;
test.before(async()=>{
  host=await startTestServer();
  host.config.dev=false;
  browser=await chromium.launch({executablePath:CHROME_PATH??undefined,headless:true,
    args:['--proxy-server=http://127.0.0.1:1','--proxy-bypass-list=<-loopback>;'+host.origin]});
});
test.after(async()=>{try{await browser?.close();}finally{await host?.cleanup();}});
const reply={
  title:'两类条件',claims:[{at:'p1.l3',title:'可微',expr:'Differentiable',meaning:'给定函数在该点可微。'}],
  reading:'把固定点附近的问题限定为一次近似。',uncertainties:['给定点须核对'],
  invention:{challenge:'怎样校准一台仪器？',tools:['一元极限'],guard:['全导数'],
    tasks:[{title:'试一试',ask:'缩小输入时，读数怎样变化？',purpose:'控制精度',hints:['比较两次输入']}],
    transfer:'换个方向。',answer:'试用线性近似。'},
};
async function session(t,width=1280) {
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width,height:900}});
  const page=await ctx.newPage(), errors=[],sent=[],local=[],requests=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',async r=>{
    const req=r.request(),url=req.url(),method=req.method();
    if(new URL(url).origin===host.origin) {
      if(method==='POST'&&url.includes('/research/local'))local.push(req.postData());
      return r.continue();
    }
    const headers={'access-control-allow-origin':host.origin,'access-control-allow-headers':'content-type','access-control-allow-methods':'POST'};
    if(url==='http://127.0.0.1:1234/v1/chat/completions'){
      if(method==='OPTIONS')return r.fulfill({status:204,headers});
      sent.push(req.postDataJSON());
      return r.fulfill({status:200,headers,json:{model:'test',choices:[{message:{content:JSON.stringify(reply)}}]}});
    }
    if(!url.startsWith('data:')&&!url.startsWith('blob:'))requests.push(url);
    return r.abort();
  });
  const by=id=>page.getByTestId(id);
  const shot=async(name)=>{
    if(process.env.MCS_STUDIO_SHOTS)await page.screenshot({path:'tmp/studio-'+name+'.png',fullPage:false});
  };
  t.after(async()=>{
    if(t.passed===false)await shot('failure-'+width);
    await ctx.close();
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
  });
  const go=async p=>page.goto(host.origin+p,{waitUntil:'domcontentloaded'});
  const enter=async()=>{
    await go('/lab');
    await by('research-studio').click();
    await by('studio-desk').waitFor();
  };
  const read=async id=>{
    const result=page.waitForEvent('download');
    await by(id).click();
    return readFile(await (await result).path());
  };
  return {page,by,shot,sent,local,go,enter,read};
}
test('独立入口保留初稿与提示，迁移后才出现对照，作答不离开浏览器',async t=>{
  const {page,by,shot,go,local}=await session(t);
  await go('/invent');
  await by('route-a47-1').waitFor();
  await shot('menu');
  await by('route-a47-1').click();
  await by('invent-hint').first().click();
  const secret='MY_PRIVATE_TRIAL';
  await by('invent-note').fill(secret);
  await page.reload();
  await by('invent-note').waitFor();
  assert.equal(await by('invent-note').inputValue(),secret);
  await shot('task');
  for(let i=0;i<5;i++)await by('invent-next').click();
  assert.equal(await by('invent-freeze').isDisabled(),true);
  await by('invent-definition').fill(secret+' 误差');
  await by('invent-freeze').click();
  await by('invent-transfer').fill(secret+' 检验');
  assert.doesNotMatch(await by('invent-work').textContent(),/Fréchet|全导数|命题投影|assumptions/);
  await by('invent-compare').click();
  await by('invent-comparison').waitFor();
  assert.match(await by('invent-comparison').textContent(),/Fréchet/);
  assert.equal(await by('invent-work').locator('.katex-error').count(),0);
  assert.ok(local.every(x=>!x.includes(secret)));
});
test('阅读正文后回到独立入口仍是再构造，移动端不溢出',async t=>{
  const {page,by,go,shot}=await session(t,390);
  await go('/learning-nodes/learn%3Atdg%3Agradient');
  await by('invention-link').click();
  await by('route-m83-0').click();
  await by('invent-note').waitFor();
  assert.match(await by('invent-work').textContent(),/再构造练习/);
  await shot('mobile');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await go('/invent');
  await by('route-m83-0').waitFor();
  assert.match(await by('route-m83-0').locator('xpath=ancestor::article').textContent(),/再构造/);
  await go('/en/invent');
  await by('route-a47-0').waitFor();
  assert.match(await by('invent-page').textContent(),/Invention studio/);
});
test('消化、重建、保存、恢复、候选、设计与继续研究',async t=>{
  const {by,enter,page,shot,read,sent}=await session(t);
  await enter();
  await shot('desk');
  await by('digest-survey').click();
  await by('digest-save').waitFor();
  await shot('segments');
  const saved=await read('digest-save');
  await by('studio-tab-input').click();
  await by('studio-desk').locator('input[accept=".json"]').setInputFiles({name:'private.json',mimeType:'application/json',buffer:saved});
  await by('studio-desk').locator('.ms-segments').waitFor();
  await by('studio-tab-math').click();
  await by('digest-compile').click();
  await by('digest-typed').waitFor();
  await by('studio-tab-preview').click();
  assert.ok(await by('digest-stage').isDisabled());
  await by('digest-reviewed').check();
  await by('digest-stage').click();
  await by('digest-staged').waitFor();
  await shot('stage');
  assert.match(await by('digest-interpretation').textContent(),/SurveyTransport/);
  await by('digest-interpretation').locator('summary').click();
  assert.match(await by('digest-interpretation').textContent(),/Classical.choice/);
  await by('digest-interpretation').scrollIntoViewIfNeeded();
  await shot('interpretation');
  const buffer=await read('digest-download');
  const files=unzipSync(buffer);
  assert.equal(JSON.parse(strFromU8(files['coverage.json'])).publishable,false);
  assert.equal(Object.keys(files).filter(f=>f.startsWith('objects/')).length,59);
  await by('digest-to-research').click();
  await by('digest-design-0').click();
  await by('design-check').click();
  await by('design-try-0').click();
  await by('invent-note').waitFor();
  await page.keyboard.press('Escape');
  await by('research-assets').click();
  await page.getByText('两份高度表的校准 · 研读稿',{exact:true}).first().waitFor();
  assert.deepEqual(sent,[]);
});
test('已选摘录可走研究包往返，模型入口只发送本人确认的部分',async t=>{
  const {by,enter,page,read,sent}=await session(t);
  await enter();
  await by('digest-readouts').click();
  await by('studio-desk').locator('.ms-segment input').nth(1).check();
  const zip=await read('digest-request');
  const original=await readResearchPackage(new Blob([zip]));
  const q=original.assets.find(x=>x.kind==='question');
  assert.equal(q.data.segments.length,1);
  original.assets.find(x=>x.kind==='attempt').body=JSON.stringify(reply);
  const returned=await createResearchPackage(original,{locale:'zh'});
  await by('studio-desk').locator('input[accept=".zip"]').setInputFiles({
    name:'edited.zip',mimeType:'application/zip',buffer:Buffer.from(await returned.arrayBuffer())});
  await by('digest-check-proposal').click();
  await by('digest-adopt').waitFor();
  await by('digest-assistant').locator('summary').click();
  await by('digest-model').fill('test');
  assert.ok(await by('digest-ask').isDisabled());
  assert.equal(sent.length,0);
  await by('digest-consent').check();
  await by('digest-structured').check();
  assert.ok(await by('digest-ask').isDisabled());
  await by('digest-consent').check();
  await by('digest-ask').click();
  await page.waitForFunction(()=>!document.querySelector('[data-testid=digest-consent]')?.disabled);
  assert.equal(await by('digest-consent').isChecked(),false);
  assert.equal(sent.length,1);
  assert.equal(sent[0].response_format.type,'json_schema');
  const body=JSON.parse(sent[0].messages[1].content);
  assert.equal(body.segments.length,1);
  assert.equal(body.segments[0].id,'p1.l3');
  assert.ok(!body.segments[0].text.includes('抽出'));
  assert.deepEqual(Object.keys(body),['segments','signature']);
  await by('digest-check-proposal').click();
  await by('digest-adopt').click();
  await by('studio-tab-reading').click();
  assert.match(await by('digest-reading').inputValue(),/一次近似/);
});
test('从公共阅读取材拟题，逐项重核后分别保存练习和私有审阅单',async t=>{
  const {by,page,enter,sent,read,shot}=await session(t,980);
  await enter();
  await by('digest-kind').selectOption('reading');
  await by('digest-reading-source').selectOption('learn:tdg:gradient');
  assert.match(await by('digest-edition').inputValue(),/learn:tdg:gradient@/);
  await by('digest-run').click();
  await by('digest-plan-task').first().click();
  await by('design-check').waitFor();
  await by('design-witnesses').locator('summary').click();
  await by('verdict-0-once').selectOption('+');
  await by('studio-designer').getByRole('textbox',{name:/^题面/}).fill('把给出的记录改写成读数表，再换一对输入试一次。');
  assert.equal(await by('verdict-0-once').inputValue(),'?');
  await by('design-witnesses').scrollIntoViewIfNeeded();
  await shot('editor');
  await by('design-check').click();
  const zip=unzipSync(await read('design-send-0'));
  assert.deepEqual(Object.keys(zip).sort(),['01.md','02.md','03.md']);
  assert.doesNotMatch(Object.values(zip).map(x=>strFromU8(x)).join(''),/learn:tdg:|待核目标|目标留待|witness|book-/);
  await by('design-attach').click();
  const saved=JSON.parse((await read('digest-save')).toString());
  assert.match(saved.study.tasks[0].ask,/把给出的记录/);
  assert.equal(saved.study.choices[0].witnesses.once,'???');
  await page.goto(host.origin+'/invent');
  await by('route-m83-0').waitFor();
  assert.match(await by('route-m83-0').locator('xpath=ancestor::article').textContent(),/再构造/);
  assert.deepEqual(sent,[]);
});

test('教师看过解答后再做有标记，移动端可编辑与核对',async t=>{
  const {page,by,go,enter,shot}=await session(t,390);
  await enter();
  await by('studio-tab-design').click();
  await by('design-new').click();
  await by('design-witnesses').waitFor();
  await by('design-p26').click();
  await by('design-try-1').waitFor();
  await by('design-witnesses').locator('summary').click();
  await by('design-witnesses').scrollIntoViewIfNeeded();
  await shot('small-editor');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await go('/invent');
  await by('route-p26-0').click();
  await by('invent-note').waitFor();
  assert.match(await by('invent-work').textContent(),/再构造练习/);
});

test('本机 PDF 与 OCR 送到独立的取材程序',{skip:!process.env.MCS_STUDIO_OCR},async t=>{
  const {page,by,enter,local,sent}=await session(t);
  page.setDefaultTimeout(60000);
  await page.setContent('<h1 style="font-family:sans-serif">A new theorem</h1><p style="font-size:30px">Two maps agree at zero.</p><p style="break-before:page">The second page.</p>');
  const pdf=await page.pdf({format:'A4'});
  const image=await page.screenshot();
  for(const [file,mimeType,buffer] of [['.pdf','application/pdf',pdf],['.png','image/png',image]]){
    await enter();
    await by('digest-kind').selectOption('file');
    await by('digest-file').setInputFiles({name:'local'+file,mimeType,buffer});
    if(file==='.pdf')await page.getByLabel('用 macOS 图像识别再读一遍').check();
    await by('digest-edition').fill('示范版一');
    await by('digest-run').click();
    await by('digest-save').waitFor();
    assert.match(await by('studio-desk').textContent(),/A new theorem/i);
    const request=JSON.parse(local.at(-1)).job;
    assert.equal(request.material.suffix,file);
    assert.equal(request.material.ocr,file==='.pdf');
    assert.deepEqual(sent,[]);
  }
});
test('从全导数讲义的题目到闭命题、解释和两条发明路线，已接触须标明',async t=>{
  const {by,enter,go,shot,page}=await session(t,1120);
  await enter();
  await by('digest-lectures').locator('summary').click();
  await by('digest-first-order').click();
  await by('digest-save').waitFor();
  assert.match(await by('studio-desk').innerText(),/5 条待审陈述/);
  await by('studio-tab-preview').click();
  await by('digest-reviewed').check();
  await by('digest-stage').click();
  await by('digest-interpretation').waitFor();
  assert.match(await by('digest-interpretation').textContent(),/FrechetRigid/);
  await by('digest-design-0').click();
  await by('design-check').click();
  await by('design-try-1').waitFor();
  await by('design-try-1').scrollIntoViewIfNeeded();
  await shot('lecture');
  await go('/invent');
  await by('route-a47-0').waitFor();
  assert.match(await by('route-a47-0').locator('xpath=ancestor::article').textContent(),/再构造练习/);
  assert.doesNotMatch(await by('route-m83-0').locator('xpath=ancestor::article').textContent(),/再构造/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
});
test('研究答复可对照原段校订，撤销和占位文字不改动已核稿',async t=>{
  const {by,enter,page,shot,sent}=await session(t,390);
  await enter();
  await by('digest-readouts').click();
  await by('studio-desk').locator('.ms-segment input').nth(1).check();
  await by('digest-edit').click();
  assert.equal(await by('draft-expr-0').inputValue(),'');
  await by('draft-cancel').click();
  await by('studio-desk').getByText('核对提案原文',{exact:true}).click();
  const testDraft={...reply,reading:'...'};
  await by('digest-response').fill(JSON.stringify(testDraft));
  await by('digest-edit').click();
  const fields=by('draft-fields');
  assert.equal(await fields.locator('select').inputValue(),'p1.l3');
  await fields.scrollIntoViewIfNeeded();
  await shot('correction');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await by('draft-submit').click();
  await fields.getByRole('alert').waitFor();
  assert.match(await fields.getByRole('alert').textContent(),/占位/);
  await by('draft-reading').fill('撤销的版本');
  await by('draft-cancel').click();
  assert.deepEqual(JSON.parse(await by('digest-response').inputValue()),testDraft);
  await by('digest-edit').click();
  await by('draft-reading').fill('先检查一点附近的增量，再尝试一次近似。');
  await by('draft-expr-0').fill('Missing');
  await by('draft-submit').click();
  await by('digest-adopt').waitFor();
  assert.ok(await by('studio-desk').getByText(/未通过试编译/).isVisible());
  await by('digest-edit').click();
  await by('draft-expr-0').fill('Differentiable');
  await by('draft-submit').click();
  await by('digest-adopt').click();
  await by('studio-tab-reading').click();
  const adopted=await by('digest-reading').inputValue();
  assert.match(adopted,/先检查一点附近的增量/);
  assert.doesNotMatch(adopted,/撤销的版本/);
  assert.equal(sent.length,0);
});
test('第二条路线可以单独改题和次序，依赖不能越过先修，增删可撤销',async t=>{
  const {by,page,enter,shot}=await session(t,1050);
  await enter();
  await by('studio-tab-design').click();
  await by('design-m83').click();
  const path=by('design-paths');
  await path.locator('summary').first().click();
  await path.locator('select').first().selectOption('1');
  await path.locator('li').first().locator('button').first().click();
  const down=path.locator('li').first().getByRole('button',{name:'下移'});
  assert.ok(await down.isDisabled());
  await path.scrollIntoViewIfNeeded();
  await shot('paths');
  const data=()=>by('design-json').inputValue().then(JSON.parse);
  const baseline=await data();
  await by('path-new').click();
  await by('path-undo').click();
  assert.deepEqual(await data(),baseline);
  await path.locator('select').first().selectOption('1');
  await by('path-entry').fill('先校定一把投影尺，再换一次单位。');
  const edited=await data();
  assert.equal(edited.routes[1].entry,'先校定一把投影尺，再换一次单位。');
  assert.deepEqual(edited.routes[0],baseline.routes[0]);
  for(const [i,c] of baseline.choices.entries())for(const [w,v] of Object.entries(c.witnesses))
    assert.equal(edited.choices[i].witnesses[w],v.slice(0,5)+'?????');
  await by('design-check').click();
  await by('design-try-1').waitFor();
  assert.equal(page.url().includes('/lab'),true);
});
/* Optional round trip against a locally installed edition. Exercise the same
 * UI, downloads and frozen files a teacher receives. No public activation. */
if(process.env.MCS_STUDIO_EDITION) {
  const edition=new URL('../../mcs-foundations/book/output/',import.meta.url);
  const published=path=>readFile(new URL(path,edition));
  test('本机介绍页的两个入口逐字节对应本版 PDF',async t=>{
    const {page,go}=await session(t);
    for(const path of ['/intro','/en/intro']){
      await go(path);
      const area=page.locator('.studio-book-links');
      await area.waitFor();
      for(const [key,file] of [['book','MCS.pdf'],['practice','MCS-practice.pdf']]){
        const url=await area.locator('a[href$="/'+key+'.pdf"]').getAttribute('href');
        assert.equal(url,'/api/v2/research/'+key+'.pdf');
        const response=await page.request.get(host.origin+url);
        assert.equal(response.status(),200);
        assert.deepEqual(await response.body(),await published(file));
        await response.dispose();
      }
    }
  });
  test('教师包六份审阅单在页面重建全部候选，并分发三题六路的无答案材料',async t=>{
    const {by,enter,read,sent}=await session(t);
    const [teacher,candidates,worksheets]=await Promise.all(['teacher','candidates','handouts']
      .map(async k=>unzipSync(await published('MCS-'+k+'.zip'))));
    const subjects={'first-order':'01',metric:'02',bracket:'03'};
    function identical(files,all,prefix) {
      const paths=Object.keys(all).filter(p=>p.startsWith(prefix)).map(p=>p.slice(prefix.length)).sort();
      assert.deepEqual(Object.keys(files).sort(),paths);
      for(const p of paths)assert.ok(Buffer.from(files[p]).equals(all[prefix+p]),'omitted or changed '+prefix+p);
      return paths.length;
    }
    let count=0,handouts=0;
    await enter();
    for(const key of ['first-order','metric','bracket','survey','margin','readouts']){
      const data=teacher['reviews/'+key+'.json'];
      await by('digest-restore').setInputFiles({name:key+'.json',mimeType:'application/json',buffer:Buffer.from(data)});
      await by('studio-desk').locator('.ms-segments').waitFor();
      await by('studio-tab-preview').click();
      assert.equal(await by('digest-stage').isDisabled(),true);
      await by('digest-reviewed').check();
      await by('digest-stage').click();
      await by('digest-interpretation').waitFor();
      const report=JSON.parse(strFromU8(teacher['records/'+key+'.json']));
      const displayed=await by('digest-interpretation').textContent();
      for(const item of report.links)assert.ok(displayed.includes(item.theorem),key+' '+item.theorem);
      count+=identical(unzipSync(await read('digest-download')),candidates,key+'/');
      if(subjects[key]){
        await by('digest-design-0').click();
        await by('design-check').click();
        for(const [i,letter] of ['A','B'].entries()) {
          const packet=unzipSync(await read('design-send-'+i));
          handouts+=identical(packet,worksheets,subjects[key]+letter+'/');
        }
      }
      await by('studio-tab-input').click();
    }
    assert.equal(count,856);
    assert.equal(handouts,18);
    assert.deepEqual(sent,[]);
  });
}
test('两个独立浏览器从选段出发，旧稿留在研究台，新答复可从正常导出包带回',async t=>{
  const author=await session(t), reviewer=await session(t);
  await author.enter();
  await author.by('digest-readouts').click();
  await author.by('studio-desk').locator('.ms-segment input').nth(1).check();
  const request=await author.read('digest-request');
  const {page,by,go}=reviewer;
  await go('/lab');
  await by('research-exchange').click();
  const button=(name)=>page.getByRole('button',{name,exact:true});
  await page.locator('.rx-panel').waitFor();
  if(await button('带回与整合').isVisible())await button('带回与整合').click();
  const choose=page.waitForEvent('filechooser');
  await button('打开研究包或成果 ZIP').click();
  await (await choose).setFiles({name:'request.zip',mimeType:'application/zip',buffer:request});
  await button('选中本组可整合项').click();
  await button('整合到新分支').click();
  await page.locator('.rr-dialog').waitFor({state:'detached'});
  await by('research-assets').click();
  await page.locator('.rr-choice[data-kind=question]').filter({hasText:'整理所选数学材料'}).click();
  await page.locator('.rr-asset-card summary').filter({hasText:'核对结构化原件'}).click();
  assert.match(await page.locator('.rr-asset-card pre').last().innerText(),/p1\.l3/);
  await page.locator('.rr-choice[data-kind=attempt]').filter({hasText:'答复范本'}).click();
  await button('修订文本').click();
  await page.getByLabel('资产标题').fill('对第二段的审读');
  await page.getByLabel('资产内容').fill(JSON.stringify(reply));
  await button('保存资产').click();
  await by('go-exchange').click();
  const ready=page.waitForEvent('download');
  await button('下载研究包 ZIP').click();
  const file=await readFile(await (await ready).path());
  const back=await readResearchPackage(new Blob([file]));
  assert.ok(back.assets.some(x=>x.title==='对第二段的审读'));
  const include=author.by('studio-desk').locator('input[accept=".zip"]');
  const upload=buffer=>include.setInputFiles({name:'answer.zip',mimeType:'application/zip',buffer});
  const attempts=back.assets.filter(x=>x.kind==='attempt');
  assert.equal(attempts.length,2);
  assert.ok(attempts.some(x=>x.title==='答复范本'));
  await upload(file);
  const warning=author.by('studio-desk').locator('.ms-generate [role=alert]').first();
  await author.by('digest-response').or(warning).filter({visible:true}).first().waitFor();
  assert.equal(await warning.count()? await warning.innerText():'','');
  await author.by('digest-check-proposal').click();
  await author.by('digest-adopt').waitFor();
  await author.by('digest-adopt').click();
  await author.by('studio-tab-reading').click();
  assert.match(await author.by('digest-reading').inputValue(),/一次近似/);
  await author.by('studio-tab-source').click();
  await upload(request);
  await warning.waitFor();
  assert.match(await warning.innerText(),/已填写/);
  await button('关闭').click();
  await by('research-assets').click();
  await page.locator('.rr-choice[data-kind=attempt]').filter({hasText:'答复范本'}).click();
  await page.setViewportSize({width:390,height:840});
  await by('edit-reply').click();
  const panel=by('edit-excerpt-reply');
  await panel.locator('summary').first().click();
  assert.match(await panel.locator('pre').last().innerText(),/Differentiable/);
  await by('draft-submit').click();
  await by('draft-fields').getByRole('alert').waitFor();
  await reviewer.shot('reply-signature');
  await panel.locator('summary').first().click();
  const fill=(label,value)=>panel.getByLabel(label,{exact:true}).fill(value);
  await fill('题名','另一份独立答复');
  await fill('陈述名',reply.claims[0].title);
  await fill('数学含义',reply.claims[0].meaning);
  await by('draft-expr-0').fill(reply.claims[0].expr);
  await by('draft-reading').fill('先把两个条件分别记下来，再检查哪一项可以单独取出。');
  await fill('起始问题',reply.invention.challenge);
  await fill('可用工具 1',reply.invention.tools[0]);
  await fill('答题前不出现的词或公式 1',reply.invention.guard[0]);
  await fill('小标题',reply.invention.tasks[0].title);
  await fill('题面',reply.invention.tasks[0].ask);
  await fill('希望区分什么',reply.invention.tasks[0].purpose);
  await fill('提示 1',reply.invention.tasks[0].hints[0]);
  await fill('迁移题',reply.invention.transfer);
  await fill('参照解答',reply.invention.answer);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await by('draft-submit').click();
  await by('go-exchange').click();
  const pending=page.waitForEvent('download');
  await button('下载研究包 ZIP').click();
  const next=await readFile(await (await pending).path());
  await upload(next);
  const choices=author.by('select-reply');
  await choices.waitFor();
  assert.equal(await choices.locator('article').count(),2);
  assert.equal(await author.by('digest-response').inputValue(),'');
  await choices.scrollIntoViewIfNeeded();
  await author.shot('reply-choice');
  await choices.locator('article').filter({hasText:'另一份独立答复'}).getByRole('button').click();
  assert.match(await author.by('digest-response').inputValue(),/先把两个条件/);
  await author.by('digest-check-proposal').click();
  await author.by('digest-adopt').waitFor();
  assert.deepEqual(author.sent.concat(reviewer.sent),[]);
});
test('本人补记既往接触，重做保留原稿，按路线取回，不向工作台交付作答',async t=>{
  const {page,by,read,go,local,shot}=await session(t,390);
  const secret='LOCAL_DRAFT_2';
  const personal=[];
  page.on('request',r=>{if(r.method()==='POST')personal.push(r.postData()??'');});
  await go('/invent');
  await by('route-p26-0').click();
  await by('invent-prior').selectOption('known');
  await by('invent-note').fill(secret+' 试验');
  await by('invent-hint').first().click();
  await page.reload();
  await by('invent-prior').waitFor();
  assert.equal(await by('invent-prior').inputValue(),'known');
  assert.match(await by('invent-work').textContent(),/再构造练习/);
  for(let j=0;j<5;j++)await by('invent-next').click();
  await by('invent-definition').fill(secret+' 定义');
  await by('invent-freeze').click();
  await by('invent-transfer').fill(secret+' 迁移');
  await by('invent-compare').click();
  await by('invent-comparison').waitFor();
  const first=JSON.parse(await read('attempt-save'));
  assert.equal(first.exercise,'p26');
  assert.equal(first.practice,true);
  assert.equal(first.entry,'problem');
  assert.equal(first.draft,secret+' 定义');
  assert.equal(first.revision,secret+' 迁移');
  assert.equal(first.prior,'known');
  assert.equal(new Set(first.history.map(h=>h.id)).size,first.history.length);
  assert.deepEqual(first.history.slice(-4).map(h=>h.event),['freeze','transfer-opened','transfer','comparison-opened']);
  assert.equal(first.history.find(h=>h.event==='hint').hints[0],1);
  await by('attempt-retry').click();
  await by('invent-note').waitFor();
  assert.equal(await by('invent-note').inputValue(),'');
  assert.doesNotMatch(await by('invent-work').textContent(),/李代数|Jacobi|雅可比/);
  await page.reload();
  await by('attempt-archives').click();
  assert.deepEqual(JSON.parse(await read('archive-0')),first);
  await shot('past');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const second=JSON.parse(await read('attempt-save'));
  assert.notEqual(first.id,second.id);
  assert.equal(second.practice,true);
  assert.equal(second.entry,'retry');
  assert.equal(second.draft,'');
  await go('/invent');
  await by('route-p26-1').click();
  await by('attempt-archives').click();
  assert.equal(await by('archive-0').count(),0);
  assert.match(await by('invent-work').textContent(),/再构造练习/);
  assert.ok([...local,...personal].every(x=>!x.includes(secret)));
});

test('另一窗口有新记录后保留两边的尝试，不让旧窗口覆盖新初稿',async t=>{
  const {page,by,read,go}=await session(t);
  await go('/invent');
  await by('route-m83-1').click();
  await by('invent-prior').selectOption('uncertain');
  const other=await page.context().newPage();
  await other.goto(page.url());
  await other.getByTestId('invent-note').fill('B 的一次尝试');
  await by('invent-note').fill('A 的独立想法');
  await by('invent-work').getByRole('alert').waitFor();
  const a=JSON.parse(await read('attempt-save'));
  assert.equal(a.prior,'uncertain');
  assert.equal(a.practice,false);
  assert.equal(a.notes[0],'A 的独立想法');
  await page.reload();
  await by('invent-note').waitFor();
  assert.equal(await by('invent-note').inputValue(),'B 的一次尝试');
  await other.close();
});
if(process.env.MCS_STUDIO_EDITION) {
  test('新签名和 G.1–G.3 原稿分别取材，失败保留，校订后重建五个根和独立发明题',async t=>{
    const {by,enter,page,read,sent}=await session(t);
    const root=new URL('../../mcs-foundations/book/',import.meta.url);
    const bytes=await readFile(new URL('experiments/tangent/desk.json',root));
    const desk=JSON.parse(bytes);
    const body=(await readFile(new URL('cases/geometry.md',root),'utf8')).replace(/\r\n/g,'\n').split('## 二　')[0];
    assert.equal(desk.material.text,body);
    await enter();
    await by('digest-kind').selectOption('text');
    await by('digest-body').fill(body);
    await by('digest-env').selectOption('custom');
    await page.locator('.ms-source').getByLabel('JSON',{exact:true})
      .fill(await readFile(new URL('experiments/tangent/environment.json',root),'utf8'));
    await by('digest-edition').fill(desk.material.edition);
    await by('digest-run').click();
    const first=JSON.parse(await read('digest-save'));
    assert.equal(first.input.items.length,13);
    assert.equal(first.input.trials.length,33);
    assert.equal(first.input.trials.filter(t=>t.wellTyped).length,0);
    assert.equal(first.plan.analysisPin,desk.plan.analysisPin);
    await by('studio-tab-input').click();
    await by('digest-restore').setInputFiles({name:'desk.json',mimeType:'application/json',buffer:bytes});
    await by('studio-desk').locator('.ms-segments').waitFor();
    await by('studio-tab-preview').click();
    await by('digest-reviewed').check();
    await by('digest-stage').click();
    await by('digest-no-proof').waitFor();
    assert.equal(await by('digest-interpretation').count(),0);
    const archive=unzipSync(await read('digest-download'));
    const coverage=JSON.parse(strFromU8(archive['coverage.json']));
    assert.deepEqual(coverage.structure.newScales,{atom:15,molecule:29,unit:1});
    assert.equal(coverage.pending.length,5);
    assert.equal(coverage.publishable,false);
    assert.equal(coverage.structure.occurrences,80);
    await by('digest-design-0').click();
    await by('design-check').click();
    const paper=unzipSync(await read('design-send-0'));
    assert.match(strFromU8(paper['01.md']),/两部影片/);
    assert.doesNotMatch(strFromU8(paper['01.md']),/切向量|曲线芽|tangent|Instruments|候选/);
    await by('design-try-0').click();
    await by('invent-note').waitFor();
    assert.match(await by('invent-work').textContent(),/第一台表/);
    assert.deepEqual(sent,[]);
  });
}
