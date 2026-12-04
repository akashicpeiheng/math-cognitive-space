// Coverage manifest authoring seed. Refuses to replace a curated manifest.
import {existsSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const items=[];
function add(id,section,pages,locator,description,node,objects=[],status='registered-context-gap',note=''){
 items.push({id,section,printPages:pages,pdfPages:pages.map(p=>p+14),locator,description,destination:node,files:[node],objects:objects.map(id=>'obj:hlp1:'+id),status,sourceCorrespondence:'Codex checked chapter image and wording; independent human review pending',note});
}
const n=i=>'nodes/'+['01-three-forms.md','02-notation.md','03-positive.md','04-homogeneity.md','05-order.md','06-comparability.md','07-methods.md','08-map.md'][i-1];
add('I-01','1.1',[1],'(1.1.1)–(1.1.2)','有限 Cauchy：全部实变量、有限 n、展开与求和两种记号',n(1),['finite-cauchy']);
add('I-02','1.1',[1],'(1.1.3)','单边与双边无穷和',n(1),['base-series','base-seriesZ'],'registered-context-gap','只选绝对可和背景；后续扩展值与条件求和不静默纳入。');
add('I-03','1.1',[1],'(1.1.4)','积分载体与可能无限的端点',n(1),['base-integral'],'registered-context-gap','用域谓词表达；不把无穷端点等同于允许任意无穷函数值。');
add('I-04','1.1',[1,2],'(1.1.5)及p.2首段','单边与双边 Cauchy',n(1),['series-cauchy','bilateral-cauchy'],'qualified-candidate','附加平方绝对可和条件；原导言未完整声明后续异常值约定。');
add('I-05','1.1',[2],'(1.1.6)','积分 Cauchy',n(1),['integral-cauchy'],'qualified-candidate','形式式显式要求平方及乘积可积；L² 到这些前提的桥接为待登记补充。');
add('I-06','1.2',[2],'变量组(a)、(b)','变量列简写与同索引配对',n(2),['def-dot'],'reading-covered');
add('I-07','1.2',[2],'Σa及(1.2.1)','省略上下限不合并不同求和对象',n(2),['base-sum','base-series','base-seriesZ'],'reading-covered');
add('I-08','1.2',[2],'∫f dx及(1.2.2)','积分省略记号，定义域须由背景恢复',n(2),['base-integral'],'reading-covered');
add('I-09','1.3',[2,3],'positive 定义及脚注','非负变量、例外指向§§8.8–8.17',n(3),['def-nn'],'reading-covered');
add('I-10','1.3',[3],'(1.3.1)','有限复数三角不等式',n(3),['complex-triangle']);
add('I-11','1.3',[3],'(1.3.2)','保留 ab、两步放缩与联合前提',n(3),['complex-cauchy'],'registered-context-gap','关系 rel:hlp1:complex-extension；模乘法性为预登记复数背景。');
add('I-12','1.3',[3],'(1.3.3)','复数积分形式',n(3),['complex-integral'],'qualified-candidate','补入可测与 L² 条件；未覆盖后续扩展值规则。');
add('I-13','1.3',[3],'末段及自变量说明','自变量、函数值、实指数参数的符号范围分别处理',n(3),[],'reading-covered');
add('I-14','1.4',[3],'齐次函数与 nul set','按变量组的齐次性；全零列非零测集',n(4),['def-homogeneous','def-nul','homogeneous-zero']);
add('I-15','1.4',[3],'Cauchy 等号例','零列及 a=b；不误称完整等号刻画',n(4),['nul-equality','diagonal-equality']);
add('I-16','1.4',[4],'权重齐次零次及Σp=1','正权重归一化及加权均值背景',n(4),['weight-normalization'],'partial-expression-coverage','权重总和一已登记；各阶均值的完整透明表达与零值约定仅背景引用§2.2。');
add('I-17','1.4',[4],'(1.4.1)–(1.4.2)','0<r<s 非负有限幂和比较',n(4),['power-bound','def-powerSum','def-pnorm']);
add('I-18','1.4',[4],'归一化证明及未归一化商式','中间幂比较、归一化与商式重写',n(4),['power-normalized'],'partial-expression-coverage','主要命题已登记；逐项不等式、缩放定义、每步商式尚未全部进入 E。');
add('I-19','1.4',[4],'对Σ齐次及平均式','总和统一缩放次数平衡',n(4),['mean-cauchy','def-mean']);
add('I-20','1.4',[4],'末段 Roughly','积分对应为启发性原则，非一般充要定理',n(4),[],'reading-covered');
add('I-21','1.5',[4,5],'域与运算公理段','运算律、线性方程可解性、域与序分层',n(5),[],'background-reference','任意交换域 K 是固定背景；模合数按现代术语澄清为环。Artin–Schreier 原论文未读取。');
add('I-22','1.5',[5],'公理 I','零、正、负的互斥与穷尽',n(5),['positive-trichotomy']);
add('I-23','1.5',[5],'公理 II','正数的和与积分别封闭',n(5),['positive-add','positive-mul']);
add('I-24','1.5',[5],'序定义','差为正定义大小关系',n(5),['def-lessK']);
add('I-25','1.5',[5],'末句','纯代数 Cauchy 可置于有序域背景',n(5),[],'partial-expression-coverage','纸笔迁移说明已给；任意 K 的 Cauchy 与有限求和 K 版本尚未独立形式登记。');
add('I-26','1.6',[5,6],'可比性定义','固定域上方向一致，析取在全称量词外',n(6),['def-below','def-comparable']);
add('I-27','1.6',[6],'齐次次数障碍','不同次数正值齐次函数的全域比较障碍',n(6),['degree-obstruction'],'registered-context-gap','显式保留同一射线严格正条件，说明零函数退化。');
add('I-28','1.6',[6],'多组变量扩展','共同定义域改为变量组乘积域',n(6),[],'reading-covered');
add('I-29','1.6',[6],'定理9预告','算术—几何平均的可比性',n(6),[],'background-reference','定位§2.5定理9，p.17；权重约定§2.2，p.13。只引用，不纳入后续定理完整证明。');
add('I-30','1.6',[6],'定理10预告','几何平均的超可加性',n(6),[],'background-reference','补查§2.7定理10，p.21，确认几何平均记号与方向。');
add('I-31','1.6',[6],'定理43预告','A(ab)与A(a)A(b)不可比',n(6),[],'partial-expression-coverage','补查§2.17 p.43；两组严格正有理反例已写并复算，表达尚未进 M。');
add('I-32','1.6',[6],'定理85预告','生成函数均值与凸／凹复合函数',n(6),[],'background-reference','补查§3.4–3.5 pp.69–70；完整定义域、逆函数与所有权重量词未建形式对象，不声称此对象已整合。');
add('I-33','1.6',[6],'Muirhead及§2.18','对称单项式和比较的后续入口',n(6),[],'background-reference','只记录导言提供的表达与位置；完整指数条件及对称化约定未核对。');
add('I-34','1.7',[6,7],'证明类型分层','代数、连续性、微分、测度、变分及重积分',n(7),[],'reading-covered');
add('I-35','1.7',[7],'(i)','基础代数定理尽量采用同层工具的作者原则',n(7),[],'reading-covered');
add('I-36','1.7',[7,8],'(ii)、(1.7.1)','Hölder 与有理／无理指数的背景区别',n(7),['holder'],'qualified-candidate','显式采用 k,q>1 共轭指数有限值版；端点与反向版不纳入本声明。');
add('I-37','1.7',[8],'a^k 的两种定义','exp(k log a)或有理指数极限',n(7),['base-pow'],'background-reference','标准实指数为预登记基础背景，不声称原书所有证明采用本包所选定义。');
add('I-38','1.7',[8],'(iii)','极限保弱序但可能丢严格性与等号信息',n(7),[],'partial-expression-coverage','原文方法论已解释；序列极限命题及 1/m 反例尚未形式登记。');
add('I-39','1.7',[8],'(iv)','多证法政策及困难定理的工具取舍',n(7),[],'reading-covered');
add('I-40','1.8',[8,9],'(i)','II–VI 系统部分、三大核心不等式',n(8),[],'reading-covered');
add('I-41','1.8',[9],'(ii)','VII–X 专题部分及 L^k 联系',n(8),[],'reading-covered');
add('I-42','1.8',[9,10],'(iii)与排除清单','数论、代数二次型、Bessel、三圆与几何不等式边界',n(8),[],'reading-covered');
add('I-43','1.8',[10,11],'简读建议(1)–(4)及告诫','正值、异常值、参数、和与积分；等号不可忽略',n(8),[],'reading-covered');
const supplements=[
 {id:'S-01',file:n(1),content:'有限 Cauchy 的 A/B/C 辅助量、平方和二次式、t=C/B、完整等号条件',status:'paper-proof-present-formal-expansion-pending'},
 {id:'S-02',file:n(1),content:'2|a_i b_i|≤a_i²+b_i²，绝对收敛与有限到无限的极限桥接',status:'paper-outline-present-formal-expansion-pending'},
 {id:'S-03',file:n(2),content:'(1,2),(3,4) 的配对和11与和的积21',status:'finite-check-passed-formal-registration-pending'},
 {id:'S-04',file:n(3),content:'共轭代入与模乘法性、复数等号分步调查',status:'background-reference-and-explanation'},
 {id:'S-05',file:n(4),content:'A及c的定义、c_i^r≤1、幂的逐项比较与商式',status:'paper-proof-present-formal-expansion-pending'},
 {id:'S-06',file:n(4),content:'m=1/4、常函数1、r=1,s=2 的积分反例',status:'finite-check-passed-formal-registration-pending'},
 {id:'S-07',file:n(5),content:'复数不能承载相容域序的 i²=-1 证明',status:'paper-proof-present-formal-expansion-pending'},
 {id:'S-08',file:n(6),content:'t^(r-s) 的两端缩放证明；零函数退化',status:'paper-proof-present-formal-expansion-pending'},
 {id:'S-09',file:n(6),content:'两组 A(ab) 对 A(a)A(b) 的反向有理数例子',status:'finite-check-passed-formal-registration-pending'},
 {id:'S-10',file:n(7),content:'0<1/m 的极限严格性反例及差距Δ方法',status:'paper-example-present-formal-registration-pending'}
];
const manifest={schema:'hlp-chapter-coverage/1',scope:'HLP 1934 Chapter I §§1.1–1.8 pp.1–11',status:'incomplete',policy:'Reference-only later-chapter entries preserve their locator and missing formal representation. They do not count as complete integration of those mathematical objects.',items,supplements};
const f=resolve(root,'coverage.json');if(existsSync(f))throw Error('Coverage already exists');writeFileSync(f,JSON.stringify(manifest,null,2)+'\n','utf8');
const lines=['# 第 I 章逐项覆盖账本','','状态：未完成。43 项原文内容均有去向；有去向不等于全部完成形式整合。所有已登记主表达也受 Γ 子表达式准入缺口影响。完整机器清单见 [coverage.json](coverage.json)。','','| 条目 | 原书位置 | 内容 | 去向 | 状态 |','| --- | --- | --- | --- | --- |'];
for(const c of items)lines.push(`| ${c.id} | §${c.section}，p.${c.printPages.join(',')}，${c.locator} | ${c.description} | [阅读](${c.destination}) | ${c.status} |`);
lines.push('','## 编辑补充及额外承诺','','| 条目 | 内容 | 证据与缺口 |','| --- | --- | --- |');
for(const s of supplements)lines.push(`| ${s.id} | [${s.content}](${s.file}) | ${s.status} |`);
lines.push('','## 状态解释','','- registered-context-gap：主要闭合表达可编译，完整子表达式不能由当前协议正式登记。','- qualified-candidate：原章略写的条件已明确补齐；不能冒称覆盖后续所有约定。','- partial-expression-coverage：阅读及部分主表达已落地，仍缺列明的中间式／一般版本。','- background-reference：保持准确的后续条目引用；不把引用过的对象算作已经完整整合。','- reading-covered：记号、编辑政策、范围说明等已落实为 L，不强造数学定理。','');
writeFileSync(resolve(root,'COVERAGE.md'),lines.join('\n'),'utf8');
console.log(`Coverage: ${items.length} source items, ${supplements.length} supplements.`);
