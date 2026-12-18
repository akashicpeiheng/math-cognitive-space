import {useMemo,useState} from 'react';
import type {ResearchAsset} from './assets';
import type {Run} from './study';
import {Switch,useWords} from './controls';
import {compareSamples,comparisonAsset,comparisonLabels,type Axis} from './comparison';

type Props={run:Run;go:(index:number)=>void;add:(a:ResearchAsset[])=>void};
export function SampleMap({run,go,add}:Props){
  const t=useWords(),geometry=run.state.input.kind==='geometry';
  const [open,show]=useState(false),[axis,setAxis]=useState<Axis>(geometry?'gradient':'depth');
  const [broad,expand]=useState(false),[cell,pick]=useState<[number,string]>();
  const [saved,save]=useState('');
  const m=useMemo(()=>open?compareSamples(run.state,axis,broad):null,[run.state,axis,broad,open]);
  const view=axis+'-'+broad+'-'+run.state.history.length;
  const {title,legend,row,column}=comparisonLabels(axis,t);
  const peak=m?Math.max(1,...m.cells.flat().map(a=>a.length)):1;
  const indices=m&&cell?m.cells[m.rows.indexOf(cell[0])]?.[m.columns.indexOf(cell[1])]:undefined;
  return <details className="rr-discoveries rr-samples" data-testid="sample-map" onToggle={e=>show(e.currentTarget.open)}>
    <summary>{t('样本对照','Compare samples')}<strong>{title}</strong></summary>
    {m&&<>
      <div className="rr-row rr-apart">
        {!geometry&&<Switch<Axis> label={t('比较量','Measure')} items={[[ 'depth',t('取商深度','Quotient depth')],['columns',t('最少区分列数','Separating columns')]]}
          value={axis} change={v=>{setAxis(v);pick(undefined);}}/>}
        <label className="rr-row"><input type="checkbox" checked={broad} onChange={e=>{expand(e.target.checked);pick(undefined);}}/>
          {t('纳入不同条件，仅比较数值','Include other conditions for numerical comparison only')}</label>
      </div>
      <p>{legend}</p>
      <div className="rr-muted">{t('已计入','Counted')} {m.samples.length} · {t('重复','Duplicates')} {m.duplicates} · {t('条件不符或计算失败','Inadmissible or failed')} {m.excluded}
        {!broad&&' · '+t('条件不同','Other conditions')+' '+m.other}</div>
      {!!m.samples.length&&<>
        <div className="rr-sample-scroll">
          <table aria-label={title}><thead><tr><th scope="col">{row}</th>{m.columns.map(c=><th key={c} scope="col">{column(c)}</th>)}</tr></thead>
          <tbody>{m.rows.map((r,i)=><tr key={r}><th scope="row">{r}</th>{m.cells[i].map((list,j)=>
            <td key={j}>{list.length?<button type="button" aria-pressed={list===indices} onClick={()=>pick([r,m.columns[j]])}
              aria-label={row+' = '+r+' · '+column(m.columns[j])+' · '+list.length+t(' 个样本',' samples')}
              style={{backgroundColor:'color-mix(in srgb, var(--accent) '+(7+Math.sqrt(list.length/peak)*19)+'%, transparent)'}}>{list.length}</button>:'·'}</td>)}</tr>)}</tbody></table>
        </div>
        <div className="rr-row rr-apart">
          <span>{t('每张表或每个方程只计一次。点格子查看原实验。','Distinct tables or equations. Choose a cell to see its trials.')}</span>
          <button className="rr-button" data-testid="save-map" onClick={()=>{add([comparisonAsset(run,m)]);save(view);}}>
            {saved===view?t('已保存对照','Comparison saved'):t('保存对照','Save comparison')}</button>
        </div>
        {indices&&cell&&<div className="rr-row rr-sample-list" aria-live="polite">
          <strong>{row} = {cell[0]} · {column(cell[1])}</strong>
          {indices.map(i=><button key={i} className="rr-text-button" onClick={()=>go(i)} title={run.state.history[i].label}>#{i+1}</button>)}
        </div>}
      </>}
    </>}
  </details>;
}
