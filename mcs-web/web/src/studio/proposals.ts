import type { Design, Plan, Sheet } from './types.ts';

export type Suggestion={title:string;claims:{at:string;title:string;expr:string;meaning:string}[];
  reading:string;uncertainties:string[];
  invention:{challenge:string;tools:string[];guard:string[];transfer:string;answer:string;
    tasks:{title:string;ask:string;purpose:string;hints:string[]}[]}};
const fail=()=>{throw Error('提案格式、选段编号或内容不完整 · Check proposal fields and excerpt IDs');};
function prose(v:unknown){
  if(typeof v!=='string'||!v.trim()||v.includes('\0')||v.length>32000)fail();
  if(typeof v==='string'&&/^(?:\.{2,}|…+|target name|TODO)$/i.test(v.trim()))
    throw Error('答复含有占位文字，请在原文中补全 · Replace placeholders before review');
  return v as string;
}
function object(v:unknown,keys:string[]) {
  if(!v||Array.isArray(v)||typeof v!=='object'||Object.keys(v).some(k=>!keys.includes(k)))fail();
}
function words(v:unknown,nonempty=true,check=prose) {
  if(!Array.isArray(v) || (nonempty&&!v.length))fail();
  (v as unknown[]).forEach(check);
}
export function replyTemplate(at:string):Suggestion {
  return {title:'',claims:[{at,title:'',expr:'',meaning:''}],reading:'',uncertainties:[],
    invention:{challenge:'',tools:[''],guard:[''],tasks:[{title:'',ask:'',purpose:'',hints:['']}],transfer:'',answer:''}};
}
export function parseSuggestion(raw:string,keys:string[]):Suggestion {
  return decode(raw,keys,true);
}
// This representation is for the comparison editor only. No exercise, certificate or
// addition to the draft may be made without a second, strict parse on submission.
export function editableSuggestion(raw:string,keys:string[]):Suggestion {
  return decode(raw,keys,false);
}
function decode(raw:string,keys:string[],strict:boolean):Suggestion {
  const check=strict?prose:(s:unknown)=>{
    if(typeof s!=='string'||s.length>32000||s.includes('\0'))fail();
    return s as string;
  };
  if(raw.length>64000||!keys.length)fail();
  const a:Suggestion=JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,''));
  object(a,['title','claims','reading','uncertainties','invention']);
  check(a.title);check(a.reading);words(a.uncertainties,false,check);
  if(!Array.isArray(a.claims)||a.claims.length>20)fail();
  for(const c of a.claims){
    object(c,['at','title','expr','meaning']);
    check(c.at);
    if(strict&&!keys.includes(c.at))throw Error('claims.at 须是所选段号 · Use one of '+keys.join(' / '));
    [c.title,c.expr,c.meaning].forEach(check);
  }
  const i=a.invention;
  object(i,['challenge','tools','guard','transfer','answer','tasks']);
  [i.challenge,i.transfer,i.answer].forEach(check);words(i.tools,strict,check);words(i.guard,strict,check);
  if(!Array.isArray(i.tasks)||(strict&&!i.tasks.length)||i.tasks.length>16)fail();
  for(const task of i.tasks){
    object(task,['title','ask','purpose','hints']);
    [task.title,task.ask,task.purpose].forEach(check);words(task.hints,strict,check);
  }
  return a;
}
export function draftStudy(a:Suggestion,plan:Plan,keys:string[],label:string):Design {
  const {tasks,tools,answer,challenge,guard,transfer}=a.invention;
  const source=plan.source.edition+' · '+plan.source.pin+' · '+keys.join('、');
  return {schema:'mcs-invention/2',id:'study-'+plan.id,version:plan.version,challenge,
    background:tools,guard,answer,transfer,source,motivation:label+'。现代重构，动机链和解答均待核对。',
    tasks:tasks.map((task,k)=>({...task,id:'t'+(k+1)})),routes:[{id:'one',entry:'先做一项能实际检验的尝试。',
      order:tasks.map((_,k)=>'t'+(k+1))}],
    target:'proposal',choices:[{id:'proposal',bridge:'same',why:'参照构造尚待验证，请补足区分实例。',
      witnesses:{once:'?'.repeat(tasks.length)}}]};
}
function compact(s:string) {
  return s.normalize('NFKC').toLocaleLowerCase().replace(/[\s\p{P}]+/gu,'');
}

// A coincidence warrants reading the two passages side by side. Never infer copying or equivalence.
export function echoes(a:Suggestion,segments:{id:string;text:string}[]) {
  const k=16, source=new Map<string,string>();
  for(const s of segments) {
    const v=compact(s.text).slice(0,360000);
    for(let i=0;i<=v.length-k;i++) source.set(v.slice(i,i+k),s.id);
  }
  const haystack=compact(a.reading);
  const found=new Set<string>();
  for(let i=0;i<=haystack.length-k;i++) {
    const id=source.get(haystack.slice(i,i+k));
    if(id)found.add(id);
  }
  const promptWords=['看到地湿可以','信号与行动','还原灯的状态','两辆车同时减速','试一个别的减速原因','逆命题还需要独立根据'];
  return {reading:[...found],example:promptWords.filter(s=>JSON.stringify(a.invention).includes(s))};
}

export function append(sheet:Sheet,a:Suggestion,study:Design|undefined,label:string,excerpts?:string[]):Sheet {
  const p=sheet.plan, used=new Set(p.claims.map(c=>c.id));
  const newClaims=a.claims.map(c=>{
    let n=1;
    while(used.has('draft'+n))n++;
    const id='draft'+n;used.add(id);
    return {id,items:[c.at],title:c.title,expr:c.expr,meaning:c.meaning,origin:'reconstruction',reuse:null};
  });
  const changed=new Set(a.claims.map(c=>c.at));
  const plan:Plan={...p,
    title:p.title==='待审数学材料'?a.title:p.title,
    items:p.items.map(r=>{
      if(!changed.has(r.id))return r;
      const automatic=!r.summary.trim()||r.summary.trim()===r.excerptForLocalReview.trim();
      const summary=automatic?a.claims.filter(c=>c.at===r.id).map(c=>c.meaning).join('\n\n'):r.summary;
      return {...r,disposition:'formal',summary};
    }),
    claims:[...p.claims,...newClaims],
    reading:a.reading.trim()?[p.reading,a.reading].filter(Boolean).join('\n\n'):p.reading,
  };
  return {...sheet,plan,study:sheet.study??study,proposals:[...(sheet.proposals??[]),
    {ids:Array.from(new Set(excerpts??changed)),label,uncertainties:a.uncertainties,study,claimIds:newClaims.map(x=>x.id)}]};
}
