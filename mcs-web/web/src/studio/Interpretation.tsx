import { useWords } from '../research/controls';
import { saveData } from './client';
import type { Preview, Plan } from './types';

export function Interpretation({preview, plan}:{preview:Preview;plan:Plan}) {
  const t=useWords();
  const result=preview.interpretation;
  if(result?.kind!=='stored-replay' || result.candidate!==preview.pin)
    return <p className="ms-faint" data-testid="digest-no-proof">{result?.kind==='unavailable'?
      t('本机证明材料已变化或不可读。请另行复核。','Stored checks changed or are unavailable. Review independently.'):
      t('没有与这份候选完全相符的解释记录。','No stored interpretation for this exact candidate.')}</p>;

  const scope={
    'first-order':t('在有限维实赋范空间的内点比较两种误差条件。沿每个固定方向的检验较弱。唯一性还要给出表的线性。',
      'At an interior point in finite dimensions the two uniform error tests agree. Fixed-direction tests are weaker. Uniqueness uses linearity.'),
    metric:t('在正维有限维实内积空间中固定线性读数。零读数时最优方向可以不唯一。表示的存在性也适用于零空间。',
      'The rates form a linear functional on a nontrivial finite dimensional real inner product space. The existence proof also covers dimension zero.'),
    bracket:t('先固定实向量空间上的二元运算。双线性与交替是两条独立给出的前提。在这些前提下，循环和与导子律互推。',
      'The operation on a real vector space is given. With bilinearity and alternation, the cyclic identity and derivation law imply each other.'),
    survey:t('在非空顶点集上，任意两点有有限路可达。两张实值表在每条边上差分相同，沿路逐边相消便得到同一平移量。',
      'On a nonempty set with a finite path between any ordered pair, equal real edge differences imply one common shift.'),
    readouts:t('可微性和内积表示分别当作命题 P 和 Q。这里只核对合取的拆分与组合。具体函数是否可微仍需另证。',
      'Differentiability and representation stand for P and Q. Only their conjunction and projections were checked.'),
    margin:t('以自然数从零编号实数列，用实数的通常邻域解释收敛。尾部保持正下界与任意晚处仍能达到正下界，各自用到的前提不同。',
      'Real sequences are indexed from zero with the usual topology. Eventual and arbitrarily late positive lower bounds have distinct premises.'),
  };
  const label=(id:string)=>plan.claims.find(x=>x.id===id)?.title??id;
  return <section className="ms-evidence" data-testid="digest-interpretation">
    <h4>{t('放回数学背景后','Under the stated interpretation')}</h4>
    <p>{scope[result.sample]}</p>
    <p className="ms-faint">{t('与附录 E 的本机重放记录相符。本次只核对版本。原意、解释和阅读仍待审，不改变批准状态。',
      'Matched the stored run from Appendix E by version. Source meaning, interpretation and reading remain pending. Approval is unchanged.')}</p>
    {result.links.map(row=><details key={row.id} className="ms-fold">
      <summary>{row.supplement?t('补证','Additional result'):row.id}　{row.theorem}</summary>
      <p>{row.premises.length?row.premises.map(label).join(' + ')+' ⟹ ':''}{label(row.conclusion)}</p>
      <p>Lean {result.lean} · {row.declaration}</p>
      <p>{t('列出的公理','Reported axioms')}　{row.axioms.join(' · ')||'∅'}</p>
      <p className="ms-faint">{t('证明源码摘要','Proof digest')}　{row.source}</p>
    </details>)}
    <button className="ms-link" onClick={()=>saveData(result,result.sample+'-local-links.json')}>
      {t('单独保存版本与证明对应表','Save version and proof links separately')}</button>
  </section>;
}
