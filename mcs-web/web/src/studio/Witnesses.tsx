import { useWords } from '../research/controls';
import type { Design } from './types';

export function Witnesses({study,column,apply}:{
  study:Design;column:number;apply:(choices:Design['choices'])=>void;
}) {
  const t=useWords();
  const edit=(i:number,p:Partial<Design['choices'][number]>)=>apply(study.choices.map((c,j)=>i===j?{...c,...p}:c));
  return <details className="ms-fold" data-testid="design-witnesses">
    <summary>{t('逐项核对','Review a column')} · {study.tasks[column].title}</summary>
    <p className="ms-faint">{t('每行固定一种实现。写下计算或反例，再判定它能否完成这项试验。改题后，依赖它的试验也要复核。总问题、工具或参照定义变动时全表待查。','Keep one implementation per row. Give a calculation or counterexample. Changing a task also resets dependent tasks. A new common problem, tools or answer resets the entire table.')}</p>
    {study.choices.map((c,i)=><div key={c.id} className="ms-line">
      <strong>{c.id}{study.target===c.id?t(' · 目标',' · Target'):''}</strong>
      <div className="ms-pair">
        <label>{t('与目标的关系','Relation to target')}
          <select disabled={study.target===c.id} value={c.bridge} onChange={e=>edit(i,{bridge:e.target.value})}>
            <option value="unknown">{t('待查','Open')}</option><option value="same">{t('已证可换','Equivalent')}</option>
            <option value="different">{t('已区分','Different')}</option>
          </select></label>
        {Object.entries(c.witnesses).map(([k,v])=><label key={k}>{k}　<code>{v}</code>
          <select value={v[column]} data-testid={'verdict-'+i+'-'+k} onChange={e=>edit(i,{witnesses:{
            ...c.witnesses,[k]:v.slice(0,column)+e.target.value+v.slice(column+1),
          }})}>
            <option value="?">{t('?　待查','?　Open')}</option>
            <option value="+">{t('+　通过','+　Pass')}</option>
            <option value="-">{t('−　失败','−　Fail')}</option>
          </select></label>)}
      </div>
      <label>{t('这项构造的各次检验与分类依据','Test and classification evidence for this construction')}
        <textarea rows={3} value={c.why} onChange={e=>edit(i,{why:e.target.value})}/></label>
    </div>)}
  </details>;
}
