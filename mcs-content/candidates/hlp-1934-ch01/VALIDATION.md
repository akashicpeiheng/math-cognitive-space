# 第 I 章验收记录

验收日期：2026-11-03。范围：1934年版第I章§§1.1–1.8，书内pp.1–11。来源清单、结构验收、数学证据与软件回归分别记录。

## 内容与形式结构

| 检查 | 结果与可检查材料 |
| --- | --- |
| 来源定位 | 本地PDF文件SHA-256、题名页与页码映射见source.json；Codex逐页核对，独立人工复核pending |
| 覆盖 | 43项原文、10项标记补充，全部有对象、阅读或准确背景引用去向；见coverage.json与COVERAGE.md |
| 正式准入 | 3826对象、8阅读、15关系；类型、引用、尺度、成员组织与准确摘要通过共享编译器 |
| 构造 | 133根、3690语境对象、8650次出现；所有子项保存Γ、类型与构造位置，精确重构且不作βη约简 |
| 第二实现 | 现有Python内核独立复核3690项类型及133根重构；见kernel-validation.json |
| 公式显示 | 阅读中全部数学片段经网站同源Markdown解析与KaTeX严格渲染；数量见validation.json |
| 身份兼容 | 冻结旧协议摘要夹具通过；活动M/L版本与baseline.json一致 |
| 联合读取 | 只读组合编译得到3903对象、69阅读、225关系；原77对象与61阅读身份、版本、摘要逐项不变，见integration-validation.json |

联合读取使用objects、nodes、relations下的hlp-1934-ch01子目录模拟导入，未实际安装到活动库。有限列函数的序列承载、通用序列函数的补充推广与处处零序列约定已在阅读及I-14/I-26/I-27覆盖项说明。

## 数学证据

133根中，83个DEF、35个PROOF、12个REF、3个FINITE。PROOF是纸笔论证，REF保留引用；全部新增根均无Lean/ND证书。o型子项的DEF登记不认证真值。

FINITE复算通过15625个有限实数Cauchy实例、6561个Gaussian整数复数实例、64个非负幂和实例及正文有理反例。它不证明一般情形。Python内核只复核表示、类型与重构；其自身未获形式正确性证明。

本地未展开证明的12个REF根及审阅状态详见EVIDENCE.md。独立人工复核没有被写成reviewed；数学证明与来源审阅的这些边界不由结构检查自动消除。

## 网站与Obsidian

- 网站npm run build、npm run check通过。
- 新语境协议与原内容协议的定向测试通过，覆盖绑定丢失、错误类型、自由变量、错误构造次序、语境与背景差异、失效摘要、循环、闭合接口隔离和旧协议固定摘要。
- 网站真实浏览器使用合成语境对象夹具检查桌面、390px窄屏与Master展示；截图已人工查看。它验证页面支持，不冒充本章内容已经安装到网站API。
- Obsidian最终npm run build、npm run check、npm test通过，48项测试，0失败、0跳过。插件离线打包的旧内容没有被替换；本章内容可单独读取。
- 原生Obsidian桌面导入未实测；没有批量改写个人库。

网站浏览器截图在本地mcs-web/tmp/contextual-qa/desktop.png和mobile.png，未随公共内容快照附带。

## 全站回归记录

最终命令退出码、阶段数与跳过说明以engineering-validation.json为准。完整日志保留在仓库tmp/pdfs/hlp-ch01/中。

首次全站运行在真实Lean重放阶段出现120秒资源超时，未声称通过。最终再次运行保留了该失败记录；当前登记因源码或原文对应需要重新核对封存，真实Lean重放、取消与公网Lean项按现有规则跳过。跳过项不能写成证明通过，也没有为了使测试变绿而修改或重封旧证明材料。

最终网站日志：npm-test-final.log；检查日志：npm-check-final.log；插件最终日志：obsidian-build-final.log、obsidian-check-final.log、obsidian-test-final2.log。各文件摘要及最后状态见engineering-validation.json。

## 本地交付与回退

Markdown是修订源，快照由export.py生成到exports/；每次以内容SHA-256命名，保留旧快照，压缩包逐文件回读比较并检查CRC。快照含本章M/L、公共关系、覆盖和验收材料，不含原PDF、扫描页、个人数据、凭据或插件二进制。导入说明在压缩包IMPORT.md中。

本任务没有部署、提交发布分支、改动生产配置或写入人工审阅账本。共享协议改动前的8个文件及摘要保存在本地_ops/records/hlp-ch01-20261103/protocol-before/。如需回退，应只对照该记录恢复本次协议差异，不覆盖工作区其他改动。
