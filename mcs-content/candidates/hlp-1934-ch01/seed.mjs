// One-time authoring seed. Markdown becomes the revision source after creation.
// Refuses to overwrite any existing document. Use check.mjs to verify revisions.
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatContentDocument } from '../../../mcs-web/shared/content-documents.mjs';
const root=dirname(fileURLToPath(import.meta.url));
const put=(p,s)=>{const f=resolve(root,p);if(existsSync(f))throw Error(`Already exists: ${p}`);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,s,'utf8');};
const constants=[
 ['zero','R','标准实数 0。'],['one','R','标准实数 1。'],['add','R -> R -> R','标准实数加法。'],['mul','R -> R -> R','标准实数乘法。'],['neg','R -> R','标准实数加法逆元。'],['inv','R -> R','实数逆元；inv(0)=0 为总化约定，除法结论另有非零条件。'],['le','R -> R -> o','标准实数非严格序。'],['lt','R -> R -> o','标准实数严格序。'],
 ['pow','R -> R -> R','x>0 时为 exp(r log x)；x=0,r>0 时为 0；其余情形总化为 0。正文只在声明的合法域使用。'],
 ['zeroN','N','自然数 0。'],['oneN','N','自然数 1。'],['leN','N -> N -> o','自然数非严格序。'],['realN','N -> R','自然数到实数的标准嵌入。'],
 ['sum','N -> (N -> R) -> R','sum(n,a)=a(1)+...+a(n)，n=0 时为 0。有限递归求和作为预登记基础背景；不是不等式或其证明的缩写。'],
 ['absC','C -> R','复数的标准模。'],['mulC','C -> C -> C','复数乘法。'],['sumC','N -> (N -> C) -> C','从 1 到 n 的有限复数和；空和为 0。'],
 ['summable','(N -> R) -> o','实序列从 1 开始的级数绝对收敛。'],['series','(N -> R) -> R','绝对收敛时为从 1 开始的级数之和；其他序列总化为 0。涉及其数学结论时显式给收敛条件。'],
 ['summableZ','(Z -> R) -> o','整数索引族的绝对可和性。'],['seriesZ','(Z -> R) -> R','绝对可和时为整数索引族之和，其他输入总化为 0；不采用条件收敛的对称求和。'],
 ['measurable','(R -> o) -> o','实直线上的 Lebesgue 可测集合，以谓词表示。'],
 ['integrable','(R -> o) -> (R -> R) -> o','实函数在所给可测域上的 Lebesgue 绝对可积性，包含可测性。'],
 ['integral','(R -> o) -> (R -> R) -> R','绝对可积时为域上的 Lebesgue 积分，否则总化为 0。有限及无限区间均可用域谓词给出。'],
 ['integrableC','(R -> o) -> (R -> C) -> o','复函数在所给域上的 Lebesgue 绝对可积性。'],
 ['measurableC','(R -> o) -> (R -> C) -> o','复函数在所给可测域上的 Lebesgue 可测性。'],
 ['integralC','(R -> o) -> (R -> C) -> C','绝对可积时的复 Lebesgue 积分，否则总化为 0。'],
 ['zeroK','K','任意交换域 K 的零元；不默认有序。'],['addK','K -> K -> K','任意交换域 K 的加法。'],['mulK','K -> K -> K','任意交换域 K 的乘法。'],['negK','K -> K','任意交换域 K 的加法逆元。'],['positiveK','K -> o','K 上待满足正锥公理的谓词；名称不附带公理。']
].map(([name,type,background])=>({name,type,background}));
const context={signature:'signature:hlp-1934-ch01/1',bases:['o','N','Z','R','C','K'],constants};
const definitions=[
 ['sq','R -> R','lam x:R. mul(x)(x)'],
 ['vscale','R -> (N -> R) -> N -> R','lam t:R a:(N -> R) i:N. mul(t)(a(i))'],
 ['nn','N -> (N -> R) -> o','lam n:N a:(N -> R). all(lam i:N. imp(and(leN(oneN)(i))(leN(i)(n)))(le(zero)(a(i))))'],
 ['nul','N -> (N -> R) -> o','lam n:N a:(N -> R). all(lam i:N. imp(and(leN(oneN)(i))(leN(i)(n)))(eq(a(i))(zero)))'],
 ['dot','N -> (N -> R) -> (N -> R) -> R','lam n:N a:(N -> R) b:(N -> R). sum(n)(lam i:N. mul(a(i))(b(i)))'],
 ['powerSum','N -> (N -> R) -> R -> R','lam n:N a:(N -> R) r:R. sum(n)(lam i:N. pow(a(i))(r))'],
 ['pnorm','N -> (N -> R) -> R -> R','lam n:N a:(N -> R) r:R. pow(powerSum(n)(a)(r))(inv(r))'],
 ['mean','N -> (N -> R) -> R','lam n:N a:(N -> R). mul(inv(realN(n)))(sum(n)(a))'],
 ['homogeneous','N -> ((N -> R) -> R) -> R -> o','lam n:N F:((N -> R) -> R) d:R. all(lam a:(N -> R). imp(nn(n)(a))(all(lam t:R. imp(lt(zero)(t))(eq(F(vscale(t)(a)))(mul(pow(t)(d))(F(a)))))))'],
 // Classical disjunction P or Q is the fixed transparent encoding (not P -> Q).
 // No claim of an intuitionistic equivalence or an ND proof certificate is made.
 ['either','o -> o -> o','lam P:o Q:o. imp(imp(P)(false))(Q)'],
 ['below','N -> ((N -> R) -> R) -> ((N -> R) -> R) -> o','lam n:N F:((N -> R) -> R) G:((N -> R) -> R). all(lam a:(N -> R). imp(nn(n)(a))(le(F(a))(G(a))))'],
 ['comparable','N -> ((N -> R) -> R) -> ((N -> R) -> R) -> o','lam n:N F:((N -> R) -> R) G:((N -> R) -> R). either(below(n)(F)(G))(below(n)(G)(F))'],
 ['lessK','K -> K -> o','lam a:K b:K. positiveK(addK(b)(negK(a)))']
].map(([name,type,source])=>({name,type,source}));
put('environment.json',JSON.stringify({schema:'hlp-candidate-environment/1',context,definitions,normalization:'Transparent definitions + formula sugar + de Bruijn alpha normalization; no beta/eta reduction.',backgroundStatus:'Fixed standard-model background; arithmetic/analysis construction is outside this chapter. K is an arbitrary commutative field. Not a machine proof of these models.',protocolStatus:'mcs-object/1 closed declarations only; contextual subterms remain candidate records.'},null,2)+'\n');
const ref=id=>({id:'obj:hlp1:'+id,version:'1',anchor:'$',formalHash:''});
const items=[];
function object(id,title,source,status,loc,notes='',type){
 const scale=type&&constants.some(c=>c.name===source)?'atom':'molecule';
 const data={schema:'mcs-object/1',id:'obj:hlp1:'+id,version:'1',title,language:'mcs-formal/1',grammar:'mcs-object-grammar/1',scale,context,definitions,assumptions:[],declarations:[{id:'statement',kind:type?'term':'formula',...(type?{type}:{}),source,status}],references:[],imports:[],members:[],exports:[],links:[],lean:[]};
 put(`objects/${id}.md`,formatContentDocument(data,`# ${title}\n\n## 注释\n\n${notes||'形式负载固定本条的类型、量词与条件；解释见本包阅读节点。'}\n\n## 依据与边界\n\n${status}。${loc}。仅候选库结构登记；机器证明未检查，人工对应审阅 pending。基础模型由 environment.json 固定，不能把类型通过当作任意符号模型中的真值证明。\n\n## 参考\n\n- Hardy, Littlewood, Pólya, *Inequalities*, Cambridge University Press, 1934，${loc}。`));
 items.push({id,title,scale,sourceLocation:loc,status});
}
for(const c of constants)object('base-'+c.name,`基础符号：${c.name}`,c.name,'DEF','第 I 章基础背景登记（编辑补充）',c.background,c.type);
for(const d of definitions)object('def-'+d.name,`透明定义：${d.name}`,d.source,'DEF',({'sq':'§1.1，p.1','vscale':'§1.4，pp.3–4','nn':'§1.3，pp.2–3','nul':'§1.4，p.3','dot':'§1.1，p.1','powerSum':'§1.4，p.4','pnorm':'§1.4，式(1.4.1)，p.4','mean':'§1.4，p.4；补查§2.1，pp.12–13','homogeneous':'§1.4，pp.3–4','either':'经典逻辑背景（编辑补充）','below':'§1.6，pp.5–6','comparable':'§1.6，pp.5–6','lessK':'§1.5，p.5'})[d.name], '缩写在所有声明中透明展开；nn/nul 只约束 1..n，homogeneous 采用正缩放且包括零向量的非负域。',d.type);
object('finite-cauchy','有限 Cauchy 不等式','forall n:N a:(N -> R) b:(N -> R). le(sq(dot(n)(a)(b)))(mul(dot(n)(a)(a))(dot(n)(b)(b)))','PROOF','§1.1，式(1.1.1)–(1.1.2)，p.1','对全部实序列的前 n 项成立；原书 n≥1，本包含空和 n=0 的明确补充。纸笔证明见 nodes/01-three-forms.md。');
object('series-cauchy','绝对平方可和序列的 Cauchy 不等式','forall a:(N -> R) b:(N -> R). (summable(lam i:N. sq(a(i))) and summable(lam i:N. sq(b(i)))) -> (summable(lam i:N. mul(a(i))(b(i))) and le(sq(series(lam i:N. mul(a(i))(b(i)))))(mul(series(lam i:N. sq(a(i))))(series(lam i:N. sq(b(i))))))','REF','§1.1，式(1.1.5)，pp.1–2','补入有限值平方可和条件；原章导言未详列收敛条件。扩展无穷值约定未纳入。');
object('bilateral-cauchy','双边绝对平方可和族的 Cauchy 不等式','forall a:(Z -> R) b:(Z -> R). (summableZ(lam i:Z. sq(a(i))) and summableZ(lam i:Z. sq(b(i)))) -> (summableZ(lam i:Z. mul(a(i))(b(i))) and le(sq(seriesZ(lam i:Z. mul(a(i))(b(i)))))(mul(seriesZ(lam i:Z. sq(a(i))))(seriesZ(lam i:Z. sq(b(i))))))','REF','§1.1，式(1.1.3)及p.2首段','双边求和明确采用绝对可和族；不把主值求和与它合并。');
object('integral-cauchy','平方可积函数的 Cauchy 不等式','forall D:(R -> o) f:(R -> R) g:(R -> R). (measurable(D) and integrable(D)(lam x:R. sq(f(x))) and integrable(D)(lam x:R. sq(g(x))) and integrable(D)(lam x:R. mul(f(x))(g(x)))) -> le(sq(integral(D)(lam x:R. mul(f(x))(g(x)))))(mul(integral(D)(lam x:R. sq(f(x))))(integral(D)(lam x:R. sq(g(x)))))','REF','§1.1，式(1.1.6)，p.2','域谓词可取原书有限或无限区间。这里显式要求乘积可积，避免由平方的可测性错误推出实函数本身可测；阅读中说明标准 L² 假设。');
object('complex-triangle','有限复数和的三角不等式','forall n:N u:(N -> C). le(absC(sumC(n)(u)))(sum(n)(lam i:N. absC(u(i))))','REF','§1.3，式(1.3.1)，p.3');
object('complex-cauchy','复数 Cauchy 的两步放缩','forall n:N a:(N -> C) b:(N -> C). le(sq(absC(sumC(n)(lam i:N. mulC(a(i))(b(i))))))(sq(sum(n)(lam i:N. mul(absC(a(i)))(absC(b(i)))))) and le(sq(sum(n)(lam i:N. mul(absC(a(i)))(absC(b(i))))))(mul(sum(n)(lam i:N. sq(absC(a(i)))))(sum(n)(lam i:N. sq(absC(b(i))))))','PROOF','§1.3，式(1.3.2)，p.3','保留原书 ab 的双线性表达，不擅自改为 a 的共轭乘 b；与 Hermitian 形式的关系在 L 中另作说明。');
object('complex-integral','复数积分 Cauchy 的有限值版本','forall D:(R -> o) f:(R -> C) g:(R -> C). (measurable(D) and measurableC(D)(f) and measurableC(D)(g) and integrable(D)(lam x:R. sq(absC(f(x)))) and integrable(D)(lam x:R. sq(absC(g(x))))) -> (integrableC(D)(lam x:R. mulC(f(x))(g(x))) and le(sq(absC(integralC(D)(lam x:R. mulC(f(x))(g(x))))))(mul(integral(D)(lam x:R. sq(absC(f(x)))))(integral(D)(lam x:R. sq(absC(g(x)))))))','REF','§1.3，式(1.3.3)，p.3','显式补齐可测性与 L² 条件；不声称已核对后续章节所有无穷值约定。');
object('nul-equality','Cauchy 的零向量等号情形','forall n:N a:(N -> R) b:(N -> R). nul(n)(a) -> sq(dot(n)(a)(b)) = mul(dot(n)(a)(a))(dot(n)(b)(b))','PROOF','§1.4，p.3');
object('diagonal-equality','Cauchy 的对角等号情形','forall n:N a:(N -> R). sq(dot(n)(a)(a)) = mul(dot(n)(a)(a))(dot(n)(a)(a))','PROOF','§1.4，p.3','只登记 a=b 的充分情形；不是全部等号条件。');
object('homogeneous-zero','正次数齐次函数在零向量处为零','forall n:N F:((N -> R) -> R) d:R. (lt(zero)(d) and homogeneous(n)(F)(d)) -> F(lam i:N. zero) = zero','PROOF','§1.4，p.3','零向量必须属于定义域；本定义已包含它。取缩放因子 2 即得结论。');
object('power-normalized','幂和归一化后的比较','forall n:N a:(N -> R) r:R s:R. (nn(n)(a) and lt(zero)(r) and lt(r)(s) and powerSum(n)(a)(r) = one) -> le(powerSum(n)(a)(s))(one)','PROOF','§1.4，式(1.4.1)后的证明，p.4');
object('power-bound','非负有限列的未平均幂和比较','forall n:N a:(N -> R) r:R s:R. (nn(n)(a) and lt(zero)(r) and lt(r)(s)) -> le(pnorm(n)(a)(s))(pnorm(n)(a)(r))','PROOF','§1.4，式(1.4.1)–(1.4.2)，p.4','先处理零列，再除以正的 r 次幂和范数；0<r<1 时 pnorm 仅为表达名，不声称满足范数公理。');
object('mean-cauchy','Cauchy 在总和改为平均后的形式','forall n:N a:(N -> R) b:(N -> R). leN(oneN)(n) -> le(sq(mean(n)(lam i:N. mul(a(i))(b(i)))))(mul(mean(n)(lam i:N. sq(a(i))))(mean(n)(lam i:N. sq(b(i)))))','PROOF','§1.4，p.4','n≥1 必须保留；两边同时乘以 n 的负二次方。');
object('weight-normalization','正权重可归一化为总和一','forall n:N p:(N -> R). (leN(oneN)(n) and all(lam i:N. imp(and(leN(oneN)(i))(leN(i)(n)))(lt(zero)(p(i))))) -> sum(n)(lam i:N. mul(p(i))(inv(sum(n)(p)))) = one','PROOF','§1.4，p.4；补查§2.2，p.13','这是归一化的合法性，不是对所有阶数加权均值的定义或零权处理。');
object('positive-trichotomy','正锥公理 I：互斥且穷尽','forall a:K. (either(eq(a)(zeroK))(either(positiveK(a))(positiveK(negK(a))))) and (a = zeroK -> (not positiveK(a) and not positiveK(negK(a)))) and (positiveK(a) -> not positiveK(negK(a)))','DEF','§1.5，公理I，p.5','K 的域公理为背景；positiveK 的三分性由本式声明，不是自动证明。either 是固定的经典析取编码。');
object('positive-add','正锥公理 II：加法封闭','forall a:K b:K. (positiveK(a) and positiveK(b)) -> positiveK(addK(a)(b))','DEF','§1.5，公理II，p.5');
object('positive-mul','正锥公理 II：乘法封闭','forall a:K b:K. (positiveK(a) and positiveK(b)) -> positiveK(mulK(a)(b))','DEF','§1.5，公理II，p.5');
object('degree-obstruction','正值齐次函数的比较强制次数一致','forall n:N F:((N -> R) -> R) G:((N -> R) -> R) r:R s:R. (homogeneous(n)(F)(r) and homogeneous(n)(G)(s) and below(n)(F)(G) and ex(lam a:(N -> R). and(nn(n)(a))(and(lt(zero)(F(a)))(lt(zero)(G(a)))))) -> r = s','PROOF','§1.6，p.6','将原书 positive 条件精确化为同一射线上两者严格正，排除零函数退化。详见阅读的条件调查。');
object('holder','Hölder 的共轭指数有限值形式','forall n:N a:(N -> R) b:(N -> R) k:R q:R. (nn(n)(a) and nn(n)(b) and lt(one)(k) and lt(one)(q) and add(inv(k))(inv(q)) = one) -> le(dot(n)(a)(b))(mul(pnorm(n)(a)(k))(pnorm(n)(b)(q)))','REF','§1.7，式(1.7.1)，p.7；原文指向定理13','导言省略的指数范围显式补齐。本文未证明 Hölder，也不以此式覆盖端点或反向版本。');
for(const [id,title,ids] of [
 ['unit-forms','有限、级数与积分比较单元',['finite-cauchy','series-cauchy','bilateral-cauchy','integral-cauchy','complex-triangle','complex-cauchy','complex-integral']],
 ['unit-scaling','齐次性与归一化单元',['def-nul','def-homogeneous','def-powerSum','def-pnorm','def-mean','nul-equality','diagonal-equality','homogeneous-zero','power-normalized','power-bound','mean-cauchy','weight-normalization']],
 ['unit-order','正锥、可比性与方法单元',['positive-trichotomy','positive-add','positive-mul','def-lessK','def-below','def-comparable','degree-obstruction','holder']]
]) {
 const data={schema:'mcs-object/1',id:'obj:hlp1:'+id,version:'1',title,language:'mcs-formal/1',grammar:'mcs-object-grammar/1',scale:'unit',context,definitions:[],assumptions:[],declarations:[],references:[],imports:[],members:ids.map(ref),exports:[],links:[],lean:[]};
 put(`objects/${id}.md`,formatContentDocument(data,`# ${title}\n\n## 注释\n\n按阅读与研究主题组织已有声明。成员归属不产生逻辑推导或学习先修。\n\n## 依据与边界\n\nDEF：本次有限组织。不同成员的附加条件和证据状态分别保留。\n\n## 参考\n\n- Hardy, Littlewood, Pólya, *Inequalities*, 1934，第 I 章。`));
}
put('source-items.json',JSON.stringify(items,null,2)+'\n');
console.log(`Seeded ${items.length+3} candidate objects; not sealed or admitted.`);
