import {geometrySampleKey} from '../../../shared/research-geometry.mjs';
import {fingerprint} from '../../../shared/research-logic.mjs';
import type {AlgebraInput,GeometryInput,Exploration,Seed} from '../../../shared/research-run.mjs';
import {autoVersion} from './projection.ts';
import {type Run,runQuestion} from './study.ts';

export type Axis='depth'|'columns'|'gradient';
const scope=(s:Seed)=>fingerprint([s.kind,s.problem,s.kind==='algebra'
  ?[s.algebra.requireUnit,s.algebra.requireAssociative]:s.kind==='geometry'?s.geometry.condition:null]);

/** Count each labelled structure once. No trials are started by a comparison. */
export function compareSamples(state:Exploration,axis:Axis,broaden=false) {
  const geometry=axis==='gradient', seen=new Set<string>(), base=scope(state.input);
  const samples:Array<{index:number;key:string;row:number;column:string;same:boolean;
    input:{geometry:GeometryInput}|{algebra:AlgebraInput}}>=[];
  let excluded=0,duplicates=0,other=0;
  for(const {index,key,step,seed,error,facts:f} of state.history) {
    if(step!==(geometry?'geometry':'algebra')||step!==seed.kind)continue;
    if(error||!f?.admissible){excluded++;continue;}
    const same=base===scope(seed);
    if(!same&&!broaden){other++;continue;}
    const id=seed.kind==='geometry'?geometrySampleKey(seed.geometry):JSON.stringify(seed.algebra.table);
    if(seen.has(id)){duplicates++;continue;}
    seen.add(id);
    const row=Number(geometry?f.kernel:f.n);
    const column=geometry?(!f.exists?'none':(f.unique?'one':'many')+(f.ascent?'+':'−')):
      axis==='columns'?String(f.s??'∞'):f.quotientWellDefined?String(f.quotientDepth):'×';
    const input=seed.kind==='geometry'?{geometry:seed.geometry}:{algebra:seed.algebra};
    samples.push({index,key,row,column,same,input});
  }
  const rows=[...new Set(samples.map(s=>s.row))].sort((a,b)=>a-b);
  const columns=geometry?['none','one+','one−','many+','many−']:
    [...Array.from({length:rows.at(-1)??0},(_,i)=>String(i)),axis==='columns'?'∞':'×'];
  const cells=rows.map(r=>columns.map(c=>samples.filter(s=>s.row===r&&s.column===c).map(s=>s.index)));
  return {axis,broaden,rows,columns,cells,samples,excluded,duplicates,other,steps:state.history.length};
}

export function comparisonLabels(axis:Axis,t:(a:string,b:string)=>string){
  const titles={depth:t('阶数与取商深度','Order and quotient depth'),columns:t('阶数与最少区分列数','Order and separating columns'),
    gradient:t('核维数与梯度解','Kernel dimension and gradient solutions')};
  const labels:Record<string,string>={none:t('无解','None'),'one+':t('唯一 ↑','One ↑'),'one−':t('唯一 ≤ 0','One ≤ 0'),
    'many+':t('多解 ↑','Many ↑'),'many−':t('多解 ≤ 0','Many ≤ 0')};
  return {title:titles[axis],row:axis==='gradient'?'dim ker B':'n',column:(key:string)=>labels[key]??key,
    legend:axis==='gradient'?t('↑ 表示 df(v) > 0。多解时同一解类的方向导数相同。','↑ means df(v) > 0. The derivative is constant on each solution class.'):
      axis==='depth'?t('列为已完成的严格取商次数。× 表示第一步就不良定义。','Columns count strict quotients completed. × means the first quotient fails.'):
      t('列为区分所有行的最少列数。∞ 表示有相同行。','Columns show the minimum number of separating columns. ∞ means duplicate rows.')};
}

export function comparisonAsset(run:Run,m:ReturnType<typeof compareSamples>) {
  const t=(a:string,b:string)=>run.state.locale==='zh'?a:b;
  const {title,legend,row,column}=comparisonLabels(m.axis,t);
  const body=[legend,m.broaden?t('包含不同条件的样本，仅作数值比较。','Includes variants under other conditions for numerical comparison only.'):
    t('仅计入与起始条件一致的样本。','Only trials with the initial conditions.'),
    t('每个表或方程只计一次，格中为实验编号。样本分布不证明一般结论。','Each table or equation is counted once. Cells list trial numbers. The distribution is finite evidence only.'),
    '',[row,...m.columns.map(column)].join(' | '),m.columns.map(()=>'---').concat('---').join(' | '),
    ...m.rows.map((v,i)=>[v,...m.cells[i].map(cell=>cell.map(j=>'#'+(j+1)).join(', ')||'·')].join(' | '))];
  return autoVersion('comparison-'+run.id+'-'+m.axis+(m.broaden?'-all':''),{kind:'experiment',title,body:body.join('\n'),
    refs:[runQuestion(run)],evidence:'FINITE',source:run.id,data:{schema:'mcs-comparison/1',...m}});
}
