import { writeFileSync } from 'node:fs';
import { loadOntology } from '../core/ontology.mjs';
import { methodCoverage } from '../core/mcs-explore.mjs';
const o=await loadOntology();
const methods=methodCoverage(o.raw.nodes);
const records=methods.flatMap(m=>m.records);
const verified=rows=>rows.filter(r=>r.kind==='checked');
const stats=rows=>verified(rows).length+' 个实例，'+new Set(verified(rows).map(r=>r.target)).size+' 个节点';
const kind={demo:'登记示例',checked:'正文已核对',applicable:'适用对象',material:'依赖材料',lead:'待核对线索'};
const gaps={text:'文字条目',missing:'引用失效',empty:'无正文',stale:'正文或版本变化，须重审'};
let report=`# 方法与公共正文覆盖

本体 \`${o.version}\`。共 ${methods.length} 种方法，${stats(records)}。分布按节点去重，同段的不同方法分别计次。只统计已核对项。未列出使用段落的方法保留为覆盖缺口。

以 \`node scripts/mcs-coverage.mjs\` 重新生成。登记项来自对应方法的 formal 字段或学习方法库，内容可读只说明目标存在。正文核对由 data/mcs-method-review.mjs 单独登记，行号从去除首尾空白、统一 LF 的中文正文第一行起算。它核对方法在论述中承担的作用，不认证原文中的证明、公式或例子。一个示例若只有定义、提及或另一种方法，仍只算登记项。补充检索包括公共正文中的证明、反例、总结与应用段落，未作穷尽性声明。

`;
for(const m of methods){
  report+='## '+m.title+' · '+(m.study?'学习':'数学')+'\n\n`'+m.id+'`，'+stats(m.records)+'。\n\n';
  for(const r of m.records){
    const n=o.maybeNode(r.target);
    const coverage=r.kind==='demo'?(verified(m.records).some(p=>p.target===r.target)?' · 另有核对记录':' · 未确认使用'):'';
    report+='- '+kind[r.kind]+' · '+r.source+' · '+(n?n.title+' `'+n.id+'`':r.target)+(r.line?' L'+r.line:'')+(r.role?' · '+r.role:'')+(r.gap?' · '+gaps[r.gap]:'')+coverage+'\n';
  }
  report+='\n';
}
writeFileSync(new URL('../docs/MCS方法覆盖.md',import.meta.url),report);
console.log(stats(records));
