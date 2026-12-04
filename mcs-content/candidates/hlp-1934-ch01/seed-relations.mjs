// One-time seed; relation Markdown is the subsequent revision source.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatContentDocument } from '../../../mcs-web/shared/content-documents.mjs';
const root=dirname(fileURLToPath(import.meta.url));
const obj=id=>({id:'obj:hlp1:'+id,version:'1',anchor:'statement',formalHash:''});
const node=id=>({id:'learn:hlp1:'+id,version:'1',anchor:'$',formalHash:''});
const relations=[
 {id:'complex-extension',title:'非负大小估计与三角不等式共同推出复数两步放缩',layer:'M',kind:'deduction',from:obj('finite-cauchy'),to:obj('complex-cauchy'),premises:[obj('finite-cauchy'),obj('complex-triangle')],context:'标准复数与实数背景；有限 n；模非负且 |ab|=|a||b|；对两边非负的比较平方保持序。',witness:{type:'paper-derivation',statement:'先将 triangle 代入 u_i=a_i b_i，再把 finite-cauchy 代入非负列 |a_i| 与 |b_i|；两个前提是 AND。'},evidence:{status:'PROOF',source:'HLP 1934 §1.3 p.3 (1.3.2)；本包 nodes/03-positive.md。'}},
 {id:'normalization',title:'归一化幂和估计还原为任意规模',layer:'M',kind:'deduction',from:obj('power-normalized'),to:obj('power-bound'),premises:[obj('power-normalized')],context:'a_i≥0，0<r<s；标准实数幂律、有限和与保序乘法为固定背景。先处理零列，否则 A=(Σa_i^r)^(1/r)>0，再令 c_i=a_i/A。',witness:{type:'paper-derivation',statement:'非零分支使 Σc_i^r=1，套用归一化估计，再取正次根并乘 A；零分支直接为等式。'},evidence:{status:'PROOF',source:'HLP 1934 §1.4 p.4；本包 nodes/04-homogeneity.md。'}},
 {id:'sum-to-mean',title:'Cauchy 的求和平衡允许换成平均',layer:'M',kind:'deduction',from:obj('finite-cauchy'),to:obj('mean-cauchy'),premises:[obj('finite-cauchy')],context:'n≥1，故 1/n²>0；透明 mean 定义为总和除以 n；普通实数运算为背景。',witness:{type:'paper-derivation',statement:'不等式两边同乘 1/n²，左右恰各含两次求和因子。'},evidence:{status:'PROOF',source:'HLP 1934 §1.4 p.4；本包 nodes/04-homogeneity.md。'}}
];
for(const [from,to,why] of [
 ['three-forms','positive','先理解有限 Cauchy，再调查模与三角不等式增加了什么。'],
 ['three-forms','homogeneity','用同一个 Cauchy 式观察缩放，减轻更换实例的负担。'],
 ['homogeneity','comparability','用缩放法检查次数障碍。'],
 ['three-forms','methods','用已见过的有限和与积分比较证明工具。'],
 ['order','three-forms','可选背景路线：先明确平方非负与除法的结构来源。']
])relations.push({id:`reading-${from}-${to}`,title:why,layer:'L',kind:'softPrereq',from:node(from),to:node(to),premises:[],context:'编辑提出的公共阅读路线；不衡量个人能力，不生成强制先修。',witness:{type:'editorial-rationale',statement:why},evidence:{status:'ILLUSTRATION',source:'本包 nodes/08-map.md；根据本章表达依赖组织，未作教学效果验证。'}});
mkdirSync(resolve(root,'relations'),{recursive:true});
for(const r of relations){const file=resolve(root,'relations',r.id+'.md');if(existsSync(file))throw Error('Already exists: '+file);const d={schema:'mcs-relation/1',...r,id:'rel:hlp1:'+r.id,version:'1',case:'hlp-1934-ch01'};writeFileSync(file,formatContentDocument(d,`# ${r.title}\n\n${r.witness.statement}\n\n条件：${r.context}\n\n证据：${r.evidence.status}。${r.evidence.source}\n\n候选关系。结构检查不提供数学证明证书；个人备注不进入本记录。`),'utf8');}
console.log(`Seeded ${relations.length} relations.`);
