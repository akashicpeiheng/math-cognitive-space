# Hardy–Littlewood–Pólya《Inequalities》第 I 章 MCS 内容包

**第 I 章约定范围内 MCS 化完成，以独立内容包提供。** 包内有八篇阅读、形式对象、关系、逐项来源和构造重构记录。先从[阅读地图](nodes/08-map.md)进入，再查[逐项覆盖](COVERAGE.md)、[证据清单](EVIDENCE.md)与[验收记录](VALIDATION.md)。各断言的证明方式和待核事项以证据清单为准。

## 范围与来源

来源是 Hardy、Littlewood、Pólya，*Inequalities*，Cambridge University Press，题名页标注1934。范围为第I章Introduction，§§1.1–1.8，书内pp.1–11，对应本地PDF第15–25页（从1起计）。原件共328页，文件指纹及核对方法见[source.json](source.json)。引用没有套用第二版页码。

第II–X章不属于本次任务。导言引用的均值、不等式及书中路线，按本章承诺登记为准确背景引用；局部核对后续原文是为了保留条件，不代表已整合后续章节。原PDF保持原处，本包不包含整书、OCR全文或扫描图。

## 交付内容

| 层次 | 内容 |
| --- | --- |
| 形式对象M | 3826个：1161原子、2662分子、3单元；由实际形式负载判定尺度 |
| 公共阅读L | 8篇；191个数学片段通过Markdown/KaTeX检查 |
| 公共关系 | 15条：9条数学推导、1条数学应用、5条可选阅读先修 |
| 来源覆盖 | 43项原文内容与10项明确标记的补充，均有去向 |
| 构造登记 | 133个表达根、3690个正式语境子表达式、8650次出现；3394个记录含非空继承语境 |

3690个语境对象已计入3826个总对象，不应重复相加。常元、变量、逻辑构造也有登记；它们不是新增的3690条数学定理。每次出现分别保留来源、构造路径、绑定来源和输入次序。

`candidates/`是本任务开始时使用的隔离目录名。内容通过正式共享协议校验，但尚未合入活动库，也没有部署。个人学习数据E不在此包中；覆盖、索引和检查报告属于派生材料D。

## 阅读入口

1. [一个比较问题的三种载体](nodes/01-three-forms.md)：有限Cauchy的证明、级数与积分的条件。
2. [省略记号时保留什么](nodes/02-notation.md)：索引、定义域与变量绑定。
3. [先控制大小，再处理符号与相位](nodes/03-positive.md)：非负、复数与联合前提。
4. [齐次性与归一化](nodes/04-homogeneity.md)：零列分支、幂和比较、求和与平均。
5. [从域到正锥](nodes/05-order.md)：序公理与代数背景。
6. [可比性与量词](nodes/06-comparability.md)：次数障碍、均值预告及条件。
7. [证明工具与极限的损失](nodes/07-methods.md)：Hölder、实指数及严格性。
8. [全书范围与本章路线](nodes/08-map.md)：系统部分、专题部分和可选路线。

## 形式环境、身份与复用

[environment.json](environment.json)固定`mcs-formal/1`和`signature:hlp-1934-ch01/2`。闭合根沿用`mcs-object/1`；带继承绑定语境的子表达式使用新增的`mcs-object/2`与`mcs-object-grammar/2`，协议见[语境对象说明](../../CONTEXTUAL-OBJECTS.md)。网站和Obsidian共用该实现，展示继承Γ与构造输入。

R、N、Z、C采用明示的标准背景，K是任意交换域，正锥公理另列。44个基础符号预先登记；32个透明定义全部展开，再作语法糖展开与α规范化，不作βη约简或语义等价合并。有限求和、实数幂、可和性和积分是固定基础背景；总化约定不免除收敛、可积、正性和非零条件。

已检索现有正式库并保存[基线](baseline.json)。同名阅读或相似定理不构成身份匹配；本包签名、背景和目标与旧对象不同，故没有按名称强行合并。检查器再次确认活动M/L的版本及摘要保持不变，旧对象没有被重封。新协议保留旧版哈希语义。

## 验收与复现

```powershell
cd E:\MCS
node mcs-content/candidates/hlp-1934-ch01/check.mjs --write-report
python mcs-content/candidates/hlp-1934-ch01/kernel-check.py
python mcs-content/candidates/hlp-1934-ch01/finite-check.py
```

正式表达修改且已核对来源后，可用同一检查器的`--seal --write-report`仅更新本包的准确引用。Markdown是修订源；`seed*.mjs`、`make-coverage.mjs`、`complete-expressions.mjs`保存初建过程，不应用来覆盖修订内容。

- [validation.json](validation.json)：类型、引用、尺度、构造、覆盖与191个公式片段，结果为`complete-in-declared-scope`。
- [construction-registry.json](construction-registry.json)：每个语境对象的正式引用与全部出现位置。
- [kernel-validation.json](kernel-validation.json)：独立Python内核复核3690项类型及133根重构。
- [finite-validation.json](finite-validation.json)：22250个有限实例及正文反例的复算；不替代一般证明。
- [EVIDENCE.md](EVIDENCE.md)：83个DEF、35个PROOF、12个REF、3个FINITE根；PROOF为纸笔论证，无新增Lean/ND证书。
- [GAPS.md](GAPS.md)：已关闭的表示缺口与仍须保留的证据边界。

Codex已按原章完整页面核对来源与形式表达；独立人工复核仍为pending，没有写入人工reviewed账本。详细工程测试、跳过项及交付方式见[验收记录](VALIDATION.md)。
