# 数学证据与本地待证清单

形式表示的验收与数学证明分开。本章源公式、编辑补充和基础表达共133个根。它们的全部带语境子表达式另作 DEF 登记；o 型子项不因此成为真命题。

| 状态 | 表达根数 | 含义 |
| --- | --- | --- |
| DEF | 83 | 定义或基础表达登记 |
| PROOF | 35 | 本包可读纸笔论证或明确的同一证明迁移；无新增机器证书 |
| REF | 12 | 来源／固定基础背景引用，本包不重证 |
| FINITE | 3 | 已核算的有限具体实例，不推广为一般证明 |

## 本地没有展开证明的引用命题

以下 REF 根保持引用状态；不作为本包新取得的机器认证结论。它们在标准数学背景中的证据与本地证明重放是两回事。

| 对象 | 依据 |
| --- | --- |
| [绝对平方可和序列的 Cauchy 不等式](objects/series-cauchy.md) | §1.1，式(1.1.5)，pp.1–2 |
| [双边绝对平方可和族的 Cauchy 不等式](objects/bilateral-cauchy.md) | §1.1，式(1.1.3)及p.2首段 |
| [平方可积函数的 Cauchy 不等式](objects/integral-cauchy.md) | §1.1，式(1.1.6)，p.2 |
| [有限复数和的三角不等式](objects/complex-triangle.md) | §1.3，式(1.3.1)，p.3 |
| [复数积分 Cauchy 的有限值版本](objects/complex-integral.md) | §1.3，式(1.3.3)，p.3 |
| [Hölder 的共轭指数有限值形式](objects/holder.md) | §1.7，式(1.7.1)，p.7；原文指向定理13 |
| [单位区间提高正指数不增大](objects/unit-power-bound.md) | §1.4 p.4 所用标准实数幂的单调性 |
| [区间上常函数一的积分](objects/integral-constant.md) | S-06：Lebesgue 积分对区间指示函数的标准背景 |
| [虚数单位平方](objects/imaginary-square.md) | S-07：标准复数构造背景 |
| [非零幂在正半轴上无统一上界](objects/power-unbounded.md) | S-08：标准实数幂性质；d>0 取大t，d<0取小正t |
| [正整数倒数趋于零](objects/inverse-n-limit.md) | S-10：标准实数阿基米德性质；m=0 的总化值不影响极限 |
| [正底数实指数与指数对数的对应](objects/real-power-definition.md) | §1.7 pp.7–8；本包所选标准实数幂定义 |

## 人工审阅与机器边界

来源与形式表达由 Codex 根据第 I 章完整页面及所列背景位置核对；独立人工复核仍 pending，没有写入 reviewed 账本。全部 PROOF 根尚无新增 Lean / ND 机器证书。这个证据状态不妨碍按明确表示与来源义务验收，但不能改称全部定理已机器证明。

FINITE 检查覆盖15625个实数、6561个Gaussian整数复数和64个非负幂和实例，外加正文有理反例。Python内核复核只判断语境表达类型和重构，不证明这些命题的真值。
