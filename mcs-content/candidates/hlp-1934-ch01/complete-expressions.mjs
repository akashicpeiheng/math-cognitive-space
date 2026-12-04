// One-time completion of the chapter's declared expressions, before its final
// environment is frozen. Subsequent revisions use the Markdown sources.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readContentSources} from '../../../mcs-web/core/content-library.mjs';
import {parseContentDocument,formatContentDocument} from '../../../mcs-web/shared/content-documents.mjs';
const root=dirname(fileURLToPath(import.meta.url));
const env=JSON.parse(readFileSync(resolve(root,'environment.json'),'utf8'));
if(env.context.signature.endsWith('/2'))throw Error('Completion already applied');
env.context.signature='signature:hlp-1934-ch01/2';
env.context.constants.push(...[
 ['succ','N -> N','自然数后继；用于精确表示两项例子。'],
 ['ifR','o -> R -> R -> R','经典逻辑条件选取：条件真取第一实数，否则取第二实数。'],
 ['exp','R -> R','标准实指数函数；本章明确讨论的分析基础。'],
 ['log','R -> R','正实数上的自然对数；非正输入总化为 0，涉及对数的数学断言显式要求正底数。'],
 ['prod','N -> (N -> R) -> R','有限实数积，索引1..n，空积为1；标准有限递归背景。'],
 ['sumK','N -> (N -> K) -> K','任意固定交换域 K 中的有限和，索引1..n，空和为zeroK。'],
 ['oneK','K','交换域 K 的乘法单位元。'],
 ['zeroC','C','复数零元。'],['oneC','C','复数乘法单位元。'],['imagC','C','标准虚数单位 i，i²=-1。'],
 ['addC','C -> C -> C','标准复数加法。'],['negC','C -> C','标准复数加法逆元。']
].map(([name,type,background])=>({name,type,background})));
env.definitions.push(...[
 ['two','R','add(one)(one)'],['four','R','mul(two)(two)'],['half','R','inv(two)'],['quarter','R','inv(four)'],['twoN','N','succ(oneN)'],
 ['absR','R -> R','lam x:R. ifR(le(zero)(x))(x)(neg(x))'],
 ['range','N -> N -> o','lam n:N i:N. and(leN(oneN)(i))(leN(i)(n))'],
 ['pair','R -> R -> N -> R','lam x:R y:R i:N. ifR(eq(i)(oneN))(x)(y)'],
 ['vadd','(N -> R) -> (N -> R) -> N -> R','lam a:(N -> R) b:(N -> R) i:N. add(a(i))(b(i))'],
 ['vprod','(N -> R) -> (N -> R) -> N -> R','lam a:(N -> R) b:(N -> R) i:N. mul(a(i))(b(i))'],
 ['weightedAverage','N -> (N -> R) -> (N -> R) -> R','lam n:N p:(N -> R) a:(N -> R). mul(sum(n)(lam i:N. mul(p(i))(a(i))))(inv(sum(n)(p)))'],
 ['weightedMean','N -> (N -> R) -> (N -> R) -> R -> R','lam n:N p:(N -> R) a:(N -> R) r:R. ifR(and(lt(r)(zero))(ex(lam i:N. and(range(n)(i))(eq(a(i))(zero)))))(zero)(pow(weightedAverage(n)(p)(lam i:N. pow(a(i))(r)))(inv(r)))'],
 ['geometric','N -> (N -> R) -> R','lam n:N a:(N -> R). pow(prod(n)(a))(inv(realN(n)))'],
 ['quasiMean','N -> (N -> R) -> (R -> R) -> (R -> R) -> (N -> R) -> R','lam n:N q:(N -> R) psi:(R -> R) psiInverse:(R -> R) a:(N -> R). psiInverse(sum(n)(lam i:N. mul(q(i))(psi(a(i)))))'],
 ['interval','R -> R -> R -> o','lam l:R u:R x:R. and(le(l)(x))(le(x)(u))'],
 ['tends','(N -> R) -> R -> o','lam f:(N -> R) l:R. all(lam epsilon:R. imp(lt(zero)(epsilon))(ex(lam m:N. all(lam j:N. imp(leN(m)(j))(lt(absR(add(f(j))(neg(l))))(epsilon))))))'],
 ['nonnegativeK','K -> o','lam x:K. either(eq(x)(zeroK))(positiveK(x))'],
 ['leK','K -> K -> o','lam x:K y:K. nonnegativeK(addK(y)(negK(x)))'],
 ['dotK','N -> (N -> K) -> (N -> K) -> K','lam n:N a:(N -> K) b:(N -> K). sumK(n)(lam i:N. mulK(a(i))(b(i)))']
].map(([name,type,source])=>({name,type,source})));
env.normalization='Fixed final environment /2: expand every transparent definition and formula sugar, alpha normalize, no beta/eta reduction.';
env.protocolStatus='Closed roots use mcs-object/1; typed contextual subexpressions use mcs-object/2 and explicit construction witnesses.';
env.revisionReason='Explicitly add standard finite products, successor, conditionals, complex field operations and exp/log backgrounds needed by chapter proofs and examples; every chapter-specific abbreviation is transparent. These are not opaque replacement names for omitted expressions.';
writeFileSync(resolve(root,'environment.json'),JSON.stringify(env,null,2)+'\n','utf8');
const items=JSON.parse(readFileSync(resolve(root,'source-items.json'),'utf8'));
for(const s of readContentSources(root,['objects'])){
 const d=parseContentDocument(s.markdown,s.path);d.data.context=env.context;d.data.definitions=d.data.scale==='unit'?[]:env.definitions;
 writeFileSync(resolve(root,s.path),formatContentDocument(d.data,d.body),'utf8');
}
function add(id,title,source,status,location,type,assumptions=[]){
 const path=resolve(root,'objects',id+'.md');if(existsSync(path))throw Error('Already exists '+id);
 const scale=type&&env.context.constants.some(c=>c.name===source)?'atom':'molecule';
 const data={schema:'mcs-object/1',id:'obj:hlp1:'+id,version:'1',title,language:'mcs-formal/1',grammar:'mcs-object-grammar/1',scale,context:env.context,definitions:env.definitions,assumptions,declarations:[{id:'statement',kind:type?'term':'formula',...(type?{type}:{}),source,status}],references:[],imports:[],members:[],exports:[],links:[],lean:[]};
 writeFileSync(path,formatContentDocument(data,`# ${title}\n\n## 注释\n\n本条保留本章或明确补充所用的表达；证明、例子与条件解释见阅读节点。\n\n## 依据与边界\n\n${status}：${location}。结构登记不替代数学证明；没有新的机器证明证书。\n\n## 参考\n\n- Hardy, Littlewood, Pólya, *Inequalities*, 1934，第 I 章；${location}。`),'utf8');
 items.push({id,title,scale,sourceLocation:location,status});
}
for(const c of env.context.constants.slice(32))add('base-'+c.name,'基础符号：'+c.name,c.name,'DEF','编辑补充的标准基础背景',c.type);
for(const d of env.definitions.slice(13))add('def-'+d.name,'透明定义：'+d.name,d.source,'DEF','第 I 章表达及补充的透明缩写；具体使用见阅读节点',d.type);
const D=(a,b)=>`dot(n)(${a})(${b})`,A=D('a','a'),B=D('b','b'),C=D('a','b');
add('proof-square-nonnegative','平方和非负',`forall n:N a:(N -> R) b:(N -> R) t:R. le(zero)(sum(n)(lam i:N. sq(add(a(i))(neg(mul(t)(b(i)))))))`,'PROOF','S-01：阅读01有限 Cauchy 证明');
add('proof-quadratic-identity','平方和展开为二次式',`forall n:N a:(N -> R) b:(N -> R) t:R. sum(n)(lam i:N. sq(add(a(i))(neg(mul(t)(b(i)))))) = add(${A})(add(neg(mul(two)(mul(t)(${C}))))(mul(sq(t))(${B})))`,'PROOF','S-01：有限分配律逐项展开');
add('proof-zero-square-sum','平方和为零当且仅当全列为零',`forall n:N b:(N -> R). ${B} = zero <=> nul(n)(b)`,'PROOF','S-01：非负实数和为零逐项为零');
add('proof-optimal-t','二次式所选辅助参数',`lam n:N a:(N -> R) b:(N -> R). mul(${C})(inv(${B}))`,'DEF','S-01：在 B>0 分支选择 t=C/B','N -> (N -> R) -> (N -> R) -> R');
add('proof-residual','选取辅助参数后的余量',`forall n:N a:(N -> R) b:(N -> R). lt(zero)(${B}) -> le(zero)(add(${A})(neg(mul(sq(${C}))(inv(${B})))))`,'PROOF','S-01：平方和恒等式代入 t=C/B');
add('cauchy-equality','非零第二列的完整等号条件',`forall n:N a:(N -> R) b:(N -> R). lt(zero)(${B}) -> (sq(${C}) = mul(${A})(${B}) <=> all(lam i:N. imp(range(n)(i))(eq(a(i))(mul(mul(${C})(inv(${B})))(b(i))))))`,'PROOF','S-01：平方和为零与逐项相等；零列分支由 nul-equality 保存');
add('product-absolute-bound','乘积绝对值由两平方控制','forall x:R y:R. le(mul(two)(absR(mul(x)(y))))(add(sq(x))(sq(y)))','PROOF','S-02：由 (|x|-|y|)²≥0 得到；标准绝对值背景');
add('example-notation','配对和11与和的积21','dot(twoN)(pair(one)(two))(pair(add(two)(one))(four)) = add(add(four)(four))(add(two)(one)) and mul(sum(twoN)(pair(one)(two)))(sum(twoN)(pair(add(two)(one))(four))) = add(mul(four)(add(four)(one)))(one)','FINITE','S-03：有限有理算例复算');
add('normalized-vector','非零列的归一化向量','lam n:N a:(N -> R) r:R. vscale(inv(pnorm(n)(a)(r)))(a)','DEF','S-05：A=(Σa^r)^(1/r)，c=a/A；用于 A>0 分支','N -> (N -> R) -> R -> N -> R');
add('normalized-positive','非零非负列的尺度严格正','forall n:N a:(N -> R) r:R. (nn(n)(a) and lt(zero)(r) and not nul(n)(a)) -> lt(zero)(pnorm(n)(a)(r))','PROOF','S-05：至少一个正项及正实数幂');
add('normalization-identity','归一化后r次幂和为一','forall n:N a:(N -> R) r:R. (nn(n)(a) and lt(zero)(r) and not nul(n)(a)) -> powerSum(n)(vscale(inv(pnorm(n)(a)(r)))(a))(r) = one','PROOF','§1.4 p.4 与 S-05：实数幂律、有限和');
add('unit-power-bound','单位区间提高正指数不增大','forall x:R u:R. (le(zero)(x) and le(x)(one) and lt(one)(u)) -> le(pow(x)(u))(x)','REF','§1.4 p.4 所用标准实数幂的单调性');
add('normalized-each-term','归一化幂和每项不超过一','forall n:N a:(N -> R) r:R i:N. (nn(n)(a) and lt(zero)(r) and powerSum(n)(a)(r) = one and range(n)(i)) -> le(pow(a(i))(r))(one)','PROOF','§1.4 p.4：非负项不超过总和');
add('normalized-exponent','归一化逐项幂比较','forall n:N a:(N -> R) r:R s:R i:N. (nn(n)(a) and lt(zero)(r) and lt(r)(s) and powerSum(n)(a)(r) = one and range(n)(i)) -> (pow(a(i))(s) = pow(pow(a(i))(r))(mul(s)(inv(r))) and le(pow(a(i))(s))(pow(a(i))(r)))','PROOF','§1.4 p.4：逐项指数 s/r>1');
add('quotient-chain','未归一化商式的准确重写','forall n:N a:(N -> R) r:R s:R. (nn(n)(a) and lt(zero)(r) and lt(r)(s) and not nul(n)(a)) -> mul(pnorm(n)(a)(s))(inv(pnorm(n)(a)(r))) = pow(sum(n)(lam i:N. pow(mul(pow(a(i))(r))(inv(powerSum(n)(a)(r))))(mul(s)(inv(r)))))(inv(s))','PROOF','§1.4 p.4 未归一化商式；零列已排除');
add('quotient-chain-bound','商式的非负单位和控制','forall n:N a:(N -> R) r:R s:R. (nn(n)(a) and lt(zero)(r) and lt(r)(s) and not nul(n)(a)) -> (le(mul(pnorm(n)(a)(s))(inv(pnorm(n)(a)(r))))(pow(sum(n)(lam i:N. mul(pow(a(i))(r))(inv(powerSum(n)(a)(r)))))(inv(s))) and pow(sum(n)(lam i:N. mul(pow(a(i))(r))(inv(powerSum(n)(a)(r)))))(inv(s)) = one)','PROOF','§1.4 p.4 商式后两步');
add('weighted-homogeneity','加权幂均值对权重零次齐次','forall n:N p:(N -> R) a:(N -> R) r:R t:R. (leN(oneN)(n) and nn(n)(a) and not r = zero and lt(zero)(t) and all(lam i:N. imp(range(n)(i))(lt(zero)(p(i))))) -> weightedMean(n)(vscale(t)(p))(a)(r) = weightedMean(n)(p)(a)(r)','PROOF','§1.4 p.4；§2.2 p.13 定义与负阶含零约定；分子分母同乘t');
add('integral-constant','区间上常函数一的积分','forall l:R u:R. le(l)(u) -> integral(interval(l)(u))(lam x:R. one) = add(u)(neg(l))','REF','S-06：Lebesgue 积分对区间指示函数的标准背景');
add('integral-counterexample','直接照搬未平均幂和的积分反例','integral(interval(zero)(quarter))(lam x:R. one) = quarter and pow(quarter)(half) = half and lt(quarter)(half)','PROOF','S-06：区间长度1/4、r=1,s=2、常函数1');
add('positive-complex-impossible','复数域不能有相容正锥','forall P:(C -> o). (all(lam z:C. and(either(eq(z)(zeroC))(either(P(z))(P(negC(z)))))(and(imp(eq(z)(zeroC))(and(not(P(z)))(not(P(negC(z))))))(imp(P(z))(not(P(negC(z))))))) and all(lam z:C. all(lam w:C. imp(and(P(z))(P(w)))(and(P(addC(z)(w)))(P(mulC(z)(w))))))) -> false','PROOF','S-07：i²=-1 与正锥互斥；标准复数域背景');
add('imaginary-square','虚数单位平方','mulC(imagC)(imagC) = negC(oneC)','REF','S-07：标准复数构造背景');
add('scaling-ratio','比较沿射线化为幂的统一上界','forall n:N F:((N -> R) -> R) G:((N -> R) -> R) r:R s:R a:(N -> R) t:R. (homogeneous(n)(F)(r) and homogeneous(n)(G)(s) and below(n)(F)(G) and nn(n)(a) and lt(zero)(F(a)) and lt(zero)(G(a)) and lt(zero)(t)) -> le(pow(t)(add(r)(neg(s))))(mul(G(a))(inv(F(a))))','PROOF','S-08：按正数 t^s F(a) 除法');
add('power-unbounded','非零幂在正半轴上无统一上界','forall d:R M:R. (not d = zero and lt(zero)(M)) -> ex(lam t:R. and(lt(zero)(t))(lt(M)(pow(t)(d))))','REF','S-08：标准实数幂性质；d>0 取大t，d<0取小正t');
add('zero-function-comparable','零函数的退化比较','forall n:N G:((N -> R) -> R). all(lam a:(N -> R). imp(nn(n)(a))(le(zero)(G(a)))) -> below(n)(lam a:(N -> R). zero)(G)','PROOF','S-08：不能把0≤F≤G不加非退化条件地用于次数障碍');
add('mean-product-above','同序两项的算术均值乘积反例','mean(twoN)(vprod(pair(one)(add(two)(one)))(pair(one)(add(two)(one)))) = add(four)(one) and mul(mean(twoN)(pair(one)(add(two)(one))))(mean(twoN)(pair(one)(add(two)(one)))) = four and lt(four)(add(four)(one))','FINITE','S-09：A(ab)=5>4=A(a)A(b)');
add('mean-product-below','反序两项的算术均值乘积反例','mean(twoN)(vprod(pair(one)(add(two)(one)))(pair(add(two)(one))(one))) = add(two)(one) and mul(mean(twoN)(pair(one)(add(two)(one))))(mean(twoN)(pair(add(two)(one))(one))) = four and lt(add(two)(one))(four)','FINITE','S-09：A(ab)=3<4=A(a)A(b)');
add('inverse-n-positive','正整数倒数逐项严格正','forall m:N. leN(oneN)(m) -> lt(zero)(inv(realN(m)))','PROOF','S-10：自然数嵌入与正实数逆元');
add('inverse-n-limit','正整数倒数趋于零','tends(lam m:N. inv(realN(m)))(zero)','REF','S-10：标准实数阿基米德性质；m=0 的总化值不影响极限');
add('strict-limit-loss','严格序在极限处丢失的端点','not lt(zero)(zero) and le(zero)(zero)','PROOF','S-10：实数序反自反及自反性质');
add('difference-gap','不等式的差距表达','lam left:R right:R. add(right)(neg(left))','DEF','S-10：差距审计的Δ=右边−左边','R -> R -> R');
add('real-power-definition','正底数实指数与指数对数的对应','forall a:R k:R. lt(zero)(a) -> pow(a)(k) = exp(mul(k)(log(a)))','REF','§1.7 pp.7–8；本包所选标准实数幂定义');
const old=readContentSources(root,['objects']).map(s=>parseContentDocument(s.markdown,s.path));
const axioms=['positive-trichotomy','positive-add','positive-mul'].map(id=>old.find(d=>d.data.id==='obj:hlp1:'+id).data.declarations[0].source);
add('ordered-field-cauchy','任意有序域上的有限 Cauchy','forall n:N a:(N -> K) b:(N -> K). leK(mulK(dotK(n)(a)(b))(dotK(n)(a)(b)))(mulK(dotK(n)(a)(a))(dotK(n)(b)(b)))','PROOF','§1.5 p.5；S-01证明的有序域迁移；三项正锥假设显式保存',undefined,axioms);
writeFileSync(resolve(root,'source-items.json'),JSON.stringify(items,null,2)+'\n','utf8');
console.log('Completed source roots:',items.length);
