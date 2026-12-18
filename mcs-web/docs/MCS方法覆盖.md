# 方法与公共正文覆盖

本体 `sha256:6cc1360df2a50820ec3c1cb960436cb15454ebb5047d967899ed7a361a1e8e59`。共 44 种方法，58 个实例，28 个节点。分布按节点去重，同段的不同方法分别计次。只统计已核对项。未列出使用段落的方法保留为覆盖缺口。

以 `node scripts/mcs-coverage.mjs` 重新生成。登记项来自对应方法的 formal 字段或学习方法库，内容可读只说明目标存在。正文核对由 data/mcs-method-review.mjs 单独登记，行号从去除首尾空白、统一 LF 的中文正文第一行起算。它核对方法在论述中承担的作用，不认证原文中的证明、公式或例子。一个示例若只有定义、提及或另一种方法，仍只算登记项。补充检索包括公共正文中的证明、反例、总结与应用段落，未作穷尽性声明。

## 构造反例的方法 · 数学

`bg:misc:counterexample-method`，4 个实例，4 个节点。

- 登记示例 · formal.Demo[0] · 常值序列 `limit:constant-seq` · 另有核对记录
- 登记示例 · formal.Demo[1] · Christoffel 系数不是张量 `tensor:non-tensor-gamma` · 另有核对记录
- 登记示例 · formal.Demo[2] · S₃ 非交换反例 `group:noncomm` · 另有核对记录
- 依赖材料 · formal.Use[0] · 专稿第 14 章反例集 · 文字条目
- 依赖材料 · formal.Use[1] · 各案例的条件反例 · 文字条目
- 正文已核对 · mcs-method-review · 常值序列 `limit:constant-seq` L5 · 用误差恒为零的常值序列，对每个精度取同一个起点，排除收敛时不能取到极限的猜想。
- 正文已核对 · mcs-method-review · Christoffel 系数不是张量 `tensor:non-tensor-gamma` L3 · 换坐标后出现非齐次项，与张量变换律冲突。指标的外形不足以判定张量性。
- 正文已核对 · mcs-method-review · S₃ 非交换反例 `group:noncomm` L3 · 固定复合顺序，比较两个置换乘积在同一点的像，反驳所有群都交换。
- 正文已核对 · mcs-method-review · 矩阵的秩 `jiang:matrix-rank` L166 · 把单位矩阵乘以零矩阵，检验去掉可逆条件后的结论。

## 用常值序列检验动态趋近意象 · 数学

`limit:method-constant-test`，3 个实例，3 个节点。

- 登记示例 · formal.Demo[0] · 收敛不推出各项不等于极限 `limit:no-never-equal` · 另有核对记录
- 适用对象 · formal.applicableTo[0] · 序列收敛 `limit:seq-conv`
- 依赖材料 · formal.Use[0] · 序列收敛 `limit:seq-conv`
- 依赖材料 · formal.Use[1] · 常值序列 `limit:constant-seq`
- 正文已核对 · mcs-method-review · 常值序列 `limit:constant-seq` L5 · 用误差恒为零的常值序列，对每个精度取同一个起点，排除收敛时不能取到极限的猜想。
- 正文已核对 · mcs-method-review · 收敛不推出各项不等于极限 `limit:no-never-equal` L5 · 用第一项就等于极限的收敛序列给出存在见证。
- 正文已核对 · mcs-method-review · 误区：收敛序列各项都不等于极限 `limit:pattern-never-equal` L5 · 用每项等于极限的序列检验收敛意象。

## 用相邻项比值判定增长量级 · 数学

`limit:method-ratio-test`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · ε–δ 与序列定义的等价 `limit:bridge` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 序列收敛 `limit:seq-conv`
- 依赖材料 · formal.Use[0] · 序列收敛 `limit:seq-conv`
- 依赖材料 · formal.Use[1] · 实数距离 `limit:distance`

## 用邻域估计替代逐点求值 · 数学

`limit:method-neighborhood-estimate`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · ε–δ 与序列定义的等价 `limit:bridge` · 另有核对记录
- 适用对象 · formal.applicableTo[0] · 函数极限的 ε–δ 定义 `limit:limit-ed`
- 依赖材料 · formal.Use[0] · 函数极限的 ε–δ 定义 `limit:limit-ed`
- 依赖材料 · formal.Use[1] · 实数距离 `limit:distance`
- 正文已核对 · mcs-method-review · ε–δ 与序列定义的等价 `limit:bridge` L3 · 先用目标精度确定邻域，再控制整段尾序列的像。

## 逐对检查图册过渡正则性 · 数学

`manifold:method-regularity`，2 个实例，2 个节点。

- 登记示例 · formal.Demo[0] · C¹ 非 C² 的图册例子 `manifold:example-h` · 另有核对记录
- 适用对象 · formal.applicableTo[0] · C^k 图册 `manifold:ck-atlas`
- 依赖材料 · formal.Use[0] · 过渡映射 `manifold:transition`
- 依赖材料 · formal.Use[1] · 多元微分与 C^k 正则性 `bg:manifold:calc` · 无正文
- 正文已核对 · mcs-method-review · C¹ 非 C² 的图册例子 `manifold:example-h` L3 · 分别验证过渡函数和逆函数的一阶导数连续。
- 正文已核对 · mcs-method-review · 球面的两张球极投影卡 `top:example-sphere-charts` L15 · 通过反演的自逆性同时检查两个方向的过渡正则性。

## 先用有限张图覆盖再逐图验证 · 数学

`manifold:method-cover-by-charts`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · 拓扑流形 `top:topological-manifold` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 图册 `top:atlas`
- 依赖材料 · formal.Use[0] · 图册 `top:atlas`
- 依赖材料 · formal.Use[1] · 拓扑空间与局部欧氏性 `bg:top:space` · 无正文
- 正文已核对 · mcs-method-review · 球面的两张球极投影卡 `top:example-sphere-charts` L9 · 用两张去极点的卡覆盖球面，在各自定义域内核验坐标。

## 用延拓检验判定光滑性 · 数学

`manifold:method-extension-check`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · C¹ 非 C² 的图册例子 `manifold:example-h` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 光滑图册 `dg:smooth-atlas`
- 依赖材料 · formal.Use[0] · 光滑图册 `dg:smooth-atlas`
- 依赖材料 · formal.Use[1] · 多元微分与 C^k 正则性 `bg:manifold:calc` · 无正文

## 寻找不变量 · 数学

`tensor:method-invariant`，2 个实例，2 个节点。

- 登记示例 · formal.Demo[0] · 张量与线性算子的同构 `tensor:end-iso` · 未确认使用
- 登记示例 · formal.Demo[1] · Christoffel 系数不是张量 `tensor:non-tensor-gamma` · 未确认使用
- 适用对象 · formal.applicableTo[0] · (r,s) 型张量空间 `tensor:tensor-rs`
- 依赖材料 · formal.Use[0] · 换基规律 `tensor:basis-law`
- 正文已核对 · mcs-method-review · 矩阵的秩 `jiang:matrix-rank` L134 · 可逆左乘保持行空间，把阶梯形上算出的维数带回原矩阵。
- 正文已核对 · mcs-method-review · Gauss 消元法 `jiang:method-elimination` L35 · 用解集不变解释为什么可以在化简后的方程组中回代。

## 逐个代入上下指标验证变换律 · 数学

`tensor:method-basis-check`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 误区：所有指标数组都是张量 `tensor:pattern-index-array` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 换基规律 `tensor:basis-law`
- 依赖材料 · formal.Use[0] · 换基规律 `tensor:basis-law`
- 依赖材料 · formal.Use[1] · Christoffel 系数不是张量 `tensor:non-tensor-gamma`

## 用维数计数区分同构与同构的具体实现 · 数学

`tensor:method-dimension-count`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 张量与线性算子的同构 `tensor:end-iso` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 张量与线性算子的同构 `tensor:end-iso`
- 依赖材料 · formal.Use[0] · (r,s) 型张量空间 `tensor:tensor-rs`
- 依赖材料 · formal.Use[1] · 张量与线性算子的同构 `tensor:end-iso`
- 依赖材料 · formal.Use[2] · 向量空间与线性映射 `bg:linear:vector` · 无正文

## 从特例抽象共同运算 · 数学

`group:method-abstract`，2 个实例，2 个节点。

- 登记示例 · formal.Demo[0] · 置换群 `group:perm` · 另有核对记录
- 登记示例 · formal.Demo[1] · 等边三角形的刚性对称 `group:triangle-sym` · 未确认使用
- 登记示例 · formal.Demo[2] · 模 5 乘法单位群 `group:units5` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 群 `group:group-concept`
- 依赖材料 · formal.Use[0] · 群 `group:group-concept`
- 正文已核对 · mcs-method-review · 群 `group:group-concept` L5 · 从对称、置换和模运算提取共同的运算公理。
- 正文已核对 · mcs-method-review · 置换群 `group:perm` L3 · 从双射复合中逐项识别结合律、单位和逆。

## 用 S₃ 反驳交换性推广 · 数学

`group:method-counterexample`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · 模 5 乘法单位群 `group:units5` · 未确认使用
- 适用对象 · formal.applicableTo[0] · S₃ 非交换反例 `group:noncomm`
- 依赖材料 · formal.Use[0] · S₃ 非交换反例 `group:noncomm`
- 正文已核对 · mcs-method-review · S₃ 非交换反例 `group:noncomm` L3 · 固定复合顺序，比较两个置换乘积在同一点的像，反驳所有群都交换。

## 用小阶乘法表核验公理与交换性 · 数学

`group:method-cayley-table`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 模 5 乘法单位群 `group:units5` · 未确认使用
- 登记示例 · formal.Demo[1] · S₃ 非交换反例 `group:noncomm` · 未确认使用
- 适用对象 · formal.applicableTo[0] · Cayley 定理 `group:cayley`
- 依赖材料 · formal.Use[0] · 群 `group:group-concept`
- 依赖材料 · formal.Use[1] · Cayley 定理 `group:cayley`

## 用元素阶数比对两个群 · 数学

`group:method-order-count`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · S₃ 非交换反例 `group:noncomm` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 群 `group:group-concept`
- 依赖材料 · formal.Use[0] · 群 `group:group-concept`
- 依赖材料 · formal.Use[1] · 置换群 `group:perm`

## 用反函数定理核验候选映射 · 数学

`dg:method-inverse-check`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · 隐函数定理 `dg:implicit-function-theorem` · 另有核对记录
- 适用对象 · formal.applicableTo[0] · 反函数定理 `dg:inverse-function-theorem`
- 依赖材料 · formal.Use[0] · 反函数定理 `dg:inverse-function-theorem`
- 依赖材料 · formal.Use[1] · 向量空间与线性映射 `bg:linear:vector` · 无正文
- 正文已核对 · mcs-method-review · 隐函数定理 `dg:implicit-function-theorem` L157 · 对保留第一分量的辅助映射应用局部反演，再解出另一分量。

## 在原点上验证闭形式是否恰当 · 数学

`dg:method-closed-form-test`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 把闭形式一律当作恰当形式 `dg:pattern-closed-implies-exact` · 无正文 · 未确认使用
- 适用对象 · formal.applicableTo[0] · Poincaré 引理 `dg:poincare-lemma`
- 依赖材料 · formal.Use[0] · Poincaré 引理 `dg:poincare-lemma`
- 依赖材料 · formal.Use[1] · 微分形式 `dg:differential-form`

## 抽象指标配平与升降指标 · 数学

`liang:method-index-balance`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · 与度规适配的导数算符与克氏符 `liang:christoffel` · 未确认使用
- 登记示例 · formal.Demo[1] · 里奇张量、标量曲率与爱因斯坦张量 `liang:ricci-einstein` · 另有核对记录
- 适用对象 · formal.applicableTo[0] · 抽象指标记号 `liang:abstract-index`
- 依赖材料 · formal.Use[0] · 抽象指标记号 `liang:abstract-index`
- 依赖材料 · formal.Use[1] · 张量场 `tensor:field`
- 正文已核对 · mcs-method-review · 里奇张量、标量曲率与爱因斯坦张量 `liang:ricci-einstein` L5 · 先缩并曲率张量，再用逆度规收缩得到标量曲率。

## 从度规到曲率的固定计算流程 · 数学

`liang:method-metric-curvature`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 施瓦西真空解 `liang:schwarzschild-solution` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 与度规适配的导数算符与克氏符 `liang:christoffel`
- 适用对象 · formal.applicableTo[1] · 黎曼曲率张量 `liang:riemann-tensor`
- 依赖材料 · formal.Use[0] · 与度规适配的导数算符与克氏符 `liang:christoffel`
- 依赖材料 · formal.Use[1] · 黎曼曲率张量 `liang:riemann-tensor`
- 依赖材料 · formal.Use[2] · 里奇张量、标量曲率与爱因斯坦张量 `liang:ricci-einstein`

## 用 Killing 场换守恒量 · 数学

`liang:method-symmetry-conservation`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · 哈勃定律与宇宙学红移 `liang:hubble-redshift` · 未确认使用
- 登记示例 · formal.Demo[1] · 广义相对论的经典实验验证 `liang:classical-tests` · 未确认使用
- 适用对象 · formal.applicableTo[0] · Killing 矢量场 `liang:killing-field`
- 依赖材料 · formal.Use[0] · Killing 矢量场 `liang:killing-field`
- 依赖材料 · formal.Use[1] · 测地线 `liang:geodesic`
- 依赖材料 · formal.Use[2] · 施瓦西时空的测地线 `liang:schwarzschild-geodesics`
- 正文已核对 · mcs-method-review · 施瓦西时空的测地线 `liang:schwarzschild-geodesics` L5 · 由两个对称方向得到能量和角动量，简化测地线方程。

## ε–N 与 ε–δ 估算 · 数学

`rudin:method-epsilon-estimate`，2 个实例，2 个节点。

- 登记示例 · formal.Demo[0] · 度量完备性 `dg:metric-completeness` · 未确认使用
- 登记示例 · formal.Demo[1] · 一致收敛 `rudin:uniform-convergence` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 序列收敛 `limit:seq-conv`
- 依赖材料 · formal.Use[0] · 序列收敛 `limit:seq-conv`
- 依赖材料 · formal.Use[1] · 函数在一点连续 `limit:continuous`
- 正文已核对 · mcs-method-review · 常值序列 `limit:constant-seq` L5 · 用误差恒为零的常值序列，对每个精度取同一个起点，排除收敛时不能取到极限的猜想。
- 正文已核对 · mcs-method-review · ε–δ 与序列定义的等价 `limit:bridge` L3 · 先用目标精度确定邻域，再控制整段尾序列的像。

## 用紧致性把局部结论整体化 · 数学

`rudin:method-compactness-transfer`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 连续性与紧致性 `rudin:continuity-compactness` · 无正文 · 未确认使用
- 登记示例 · formal.Demo[1] · 等度连续族 `rudin:equicontinuous` · 无正文 · 未确认使用
- 适用对象 · formal.applicableTo[0] · 紧致性 `top:compactness`
- 依赖材料 · formal.Use[0] · 紧致性 `top:compactness`
- 依赖材料 · formal.Use[1] · 函数在一点连续 `limit:continuous`

## Gauss 消元法 · 数学

`jiang:method-elimination`，3 个实例，2 个节点。

- 登记示例 · formal.Demo[0] · 矩阵的秩 `jiang:matrix-rank` · 另有核对记录
- 登记示例 · formal.Demo[1] · 线性方程组解的结构 `jiang:solution-structure` · 另有核对记录
- 适用对象 · formal.applicableTo[0] · 线性方程组解的情况 `jiang:solution-cases`
- 依赖材料 · formal.Use[0] · 初等行变换 `jiang:elementary-row-operations`
- 依赖材料 · formal.Use[1] · 线性方程组解的情况 `jiang:solution-cases`
- 正文已核对 · mcs-method-review · 矩阵的秩 `jiang:matrix-rank` L130 · 用初等行变换消成阶梯形，借主元列同时读出行秩和列秩。
- 正文已核对 · mcs-method-review · 线性方程组解的结构 `jiang:solution-structure` L137 · 化简后逐一给自由变量赋值，回代求齐次解空间的一组基。
- 正文已核对 · mcs-method-review · 线性方程组解的结构 `jiang:solution-structure` L147 · 确定自由变量，再回代得到非齐次方程的参数解。

## 配方法化二次型 · 数学

`jiang:method-completing-square`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · 正定二次型 `jiang:positive-definite` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 二次型的标准形 `jiang:quadratic-normal-form`
- 依赖材料 · formal.Use[0] · 二次型 `jiang:bilinear-quadratic-form`
- 依赖材料 · formal.Use[1] · 二次型的标准形 `jiang:quadratic-normal-form`
- 正文已核对 · mcs-method-review · 二次型的标准形 `jiang:quadratic-normal-form` L132 · 逐次换元配掉交叉项，再用正定子空间的最大维数刻画与换元无关的正惯性指数。

## 辗转相除法 · 数学

`jiang:method-euclidean-algorithm`，2 个实例，2 个节点。

- 登记示例 · formal.Demo[0] · 部分分式分解 `jiang:partial-fraction` · 未确认使用
- 登记示例 · formal.Demo[1] · 中国剩余定理 `jiang:chinese-remainder` · 另有核对记录
- 适用对象 · formal.applicableTo[0] · 最大公因式 `jiang:gcd-polynomial`
- 依赖材料 · formal.Use[0] · 带余除法 `jiang:division-algorithm`
- 依赖材料 · formal.Use[1] · 最大公因式 `jiang:gcd-polynomial`
- 正文已核对 · mcs-method-review · 最大公因式 `jiang:gcd-polynomial` L131 · 沿余式链求最大公因式，再回代得到 Bézout 系数。
- 正文已核对 · mcs-method-review · 中国剩余定理 `jiang:chinese-remainder` L113 · 构造各分量的同余选择元时，调用扩展欧几里得算法求逆。

## 归约到标准形 · 数学

`jiang:method-reduce-to-normal-form`，3 个实例，3 个节点。

- 登记示例 · formal.Demo[0] · 矩阵的秩 `jiang:matrix-rank` · 另有核对记录
- 登记示例 · formal.Demo[1] · 正定二次型 `jiang:positive-definite` · 另有核对记录
- 登记示例 · formal.Demo[2] · 自伴算子的谱定理 `jiang:self-adjoint-spectral` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 相抵标准形 `jiang:matrix-equivalence`
- 依赖材料 · formal.Use[0] · 相抵标准形 `jiang:matrix-equivalence`
- 依赖材料 · formal.Use[1] · 二次型的标准形 `jiang:quadratic-normal-form`
- 依赖材料 · formal.Use[2] · 矩阵相似的判别 `jiang:similar-criterion`
- 正文已核对 · mcs-method-review · 矩阵的秩 `jiang:matrix-rank` L130 · 用初等行变换消成阶梯形，借主元列同时读出行秩和列秩。
- 正文已核对 · mcs-method-review · 正定二次型 `jiang:positive-definite` L132 · 用合同对角化把正定性转为对角项的符号条件。
- 正文已核对 · mcs-method-review · 二次型的标准形 `jiang:quadratic-normal-form` L132 · 逐次换元配掉交叉项，再用正定子空间的最大维数刻画与换元无关的正惯性指数。

## 格拉姆–施密特正交化 · 数学

`axler:method-gram-schmidt`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · 规范正交列表 `axler:orthonormal-list` · 无正文 · 未确认使用
- 登记示例 · formal.Demo[1] · 正交补与正交分解 `axler:orthogonal-decomposition` · 无正文 · 未确认使用
- 适用对象 · formal.applicableTo[0] · 格拉姆–施密特正交化 `axler:gram-schmidt` · 无正文
- 适用对象 · formal.applicableTo[1] · QR 与 Cholesky 分解 `axler:qr-cholesky` · 无正文
- 依赖材料 · formal.Use[0] · 格拉姆–施密特正交化 `axler:gram-schmidt` · 无正文
- 依赖材料 · formal.Use[1] · QR 与 Cholesky 分解 `axler:qr-cholesky` · 无正文
- 正文已核对 · mcs-method-review · 正交化 `jiang:orthogonalization` L48 · 依次减去已有方向上的投影，保留新方向。

## QR 分解的算法 · 数学

`axler:method-qr`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 等距与酉算子 `axler:isometry-unitary` · 无正文 · 未确认使用
- 登记示例 · formal.Demo[1] · 规范正交列表 `axler:orthonormal-list` · 无正文 · 未确认使用
- 适用对象 · formal.applicableTo[0] · QR 与 Cholesky 分解 `axler:qr-cholesky` · 无正文
- 依赖材料 · formal.Use[0] · QR 与 Cholesky 分解 `axler:qr-cholesky` · 无正文
- 依赖材料 · formal.Use[1] · 格拉姆–施密特正交化 `axler:gram-schmidt` · 无正文

## Cholesky 分解的算法 · 数学

`axler:method-cholesky`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 正算子与平方根 `axler:positive-operator` · 无正文 · 未确认使用
- 登记示例 · formal.Demo[1] · 二次型 `axler:quadratic-form` · 无正文 · 未确认使用
- 适用对象 · formal.applicableTo[0] · QR 与 Cholesky 分解 `axler:qr-cholesky` · 无正文
- 依赖材料 · formal.Use[0] · QR 与 Cholesky 分解 `axler:qr-cholesky` · 无正文
- 依赖材料 · formal.Use[1] · 正算子与平方根 `axler:positive-operator` · 无正文

## 求若尔当形 · 数学

`axler:method-jordan`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 广义特征向量与幂零算子 `axler:generalized-eigenvector` · 无正文 · 未确认使用
- 登记示例 · formal.Demo[1] · 迹 `axler:trace` · 无正文 · 未确认使用
- 适用对象 · formal.applicableTo[0] · 若尔当形 `axler:jordan-form` · 无正文
- 依赖材料 · formal.Use[0] · 若尔当形 `axler:jordan-form` · 无正文
- 依赖材料 · formal.Use[1] · 广义特征空间分解 `axler:generalized-decomposition` · 无正文

## 用覆盖论证判定紧、仿紧与连通 · 数学

`top:method-cover-check`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · Sorgenfrey 直线：A1 且可分，却不 A2 `top:ce-sorgenfrey` · 未确认使用
- 登记示例 · formal.Demo[1] · 长直线：局部欧氏 + Hausdorff + 连通，但非 A2、非仿紧 `top:ce-long-line` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 紧致性 `top:compactness`
- 适用对象 · formal.applicableTo[1] · 仿紧性 `top:paracompactness`
- 依赖材料 · formal.Use[0] · 紧致性 `top:compactness`
- 依赖材料 · formal.Use[1] · 仿紧性 `top:paracompactness`
- 正文已核对 · mcs-method-review · 紧 Hausdorff 空间是仿紧空间 `top:claim-compact-paracompact` L3 · 从任意开覆盖选有限子覆盖，用有限性获得局部有限性。

## 局部性质粘成整体（配合局部有限与单位分解） · 数学

`top:method-local-to-global`，1 个实例，1 个节点。

- 登记示例 · formal.Demo[0] · 球面的两张球极投影卡 `top:example-sphere-charts` · 未确认使用
- 登记示例 · formal.Demo[1] · 长直线：局部欧氏 + Hausdorff + 连通，但非 A2、非仿紧 `top:ce-long-line` · 未确认使用
- 适用对象 · formal.applicableTo[0] · 仿紧性 `top:paracompactness`
- 依赖材料 · formal.Use[0] · 仿紧性 `top:paracompactness`
- 依赖材料 · formal.Use[1] · 图册 `top:atlas`
- 正文已核对 · mcs-method-review · 黎曼度量 `gt:riemannian-metric` L177 · 用从属单位分解加权局部度量，使它们拼成整体度量。

## 向量空间的正交化 · 数学

`newvault:orthogonalization`，1 个实例，1 个节点。

- 正文已核对 · mcs-method-review · 正交化 `jiang:orthogonalization` L48 · 依次减去已有方向上的投影，保留新方向。

## 线性换元 · 数学

`newvault:linear-substitution`，1 个实例，1 个节点。

- 正文已核对 · mcs-method-review · 二次型的标准形 `jiang:quadratic-normal-form` L132 · 逐次换元配掉交叉项，再用正定子空间的最大维数刻画与换元无关的正惯性指数。

## 类比 · 数学

`method:analogy`，0 个实例，0 个节点。

- 登记示例 · formal.Demo[0] · 把有限维矩阵推广为无限维算子很自然，但“单射就是满射”在无限维失败：右移序列是单射却不能达到首项非零的序列。 · 文字条目 · 未确认使用
- 适用对象 · formal.applicableTo[0] · 构造反例的方法 `bg:misc:counterexample-method`
- 依赖材料 · formal.Use[0] · 构造反例的方法 `bg:misc:counterexample-method`

## 内省 · 学习

`study:introspection`，0 个实例，0 个节点。


## 认知发展笔记 · 学习

`study:cognitive-notes`，0 个实例，0 个节点。


## 构造反例 · 学习

`study:counterexample`，9 个实例，9 个节点。

- 登记示例 · method-library.links[0] · Christoffel 系数不是张量 `tensor:non-tensor-gamma` · 另有核对记录
- 登记示例 · method-library.links[1] · 误区：收敛序列各项都不等于极限 `limit:pattern-never-equal` · 另有核对记录
- 正文已核对 · mcs-method-review · 常值序列 `limit:constant-seq` L5 · 用误差恒为零的常值序列，对每个精度取同一个起点，排除收敛时不能取到极限的猜想。
- 正文已核对 · mcs-method-review · Christoffel 系数不是张量 `tensor:non-tensor-gamma` L3 · 换坐标后出现非齐次项，与张量变换律冲突。指标的外形不足以判定张量性。
- 正文已核对 · mcs-method-review · S₃ 非交换反例 `group:noncomm` L3 · 固定复合顺序，比较两个置换乘积在同一点的像，反驳所有群都交换。
- 正文已核对 · mcs-method-review · 收敛不推出各项不等于极限 `limit:no-never-equal` L5 · 用第一项就等于极限的收敛序列给出存在见证。
- 正文已核对 · mcs-method-review · 误区：收敛序列各项都不等于极限 `limit:pattern-never-equal` L5 · 用每项等于极限的序列检验收敛意象。
- 正文已核对 · mcs-method-review · C¹ 非 C² 的图册例子 `manifold:example-h` L5 · 比较原点两侧的二阶导数，分离一阶和二阶正则性。
- 正文已核对 · mcs-method-review · 误区：所有指标数组都是张量 `tensor:pattern-index-array` L5 · 用克氏符的非齐次项检验以指标外形识别张量的规则。
- 正文已核对 · mcs-method-review · 矩阵的秩 `jiang:matrix-rank` L166 · 把单位矩阵乘以零矩阵，检验去掉可逆条件后的结论。
- 正文已核对 · mcs-method-review · 第二可数蕴含第一可数 `top:claim-a2-a1` L10 · 用 Sorgenfrey 直线分离两个可数公理。

## 从特例切入 · 学习

`study:special-case`，2 个实例，2 个节点。

- 正文已核对 · mcs-method-review · 常值序列 `limit:constant-seq` L5 · 用误差恒为零的常值序列，对每个精度取同一个起点，排除收敛时不能取到极限的猜想。
- 正文已核对 · mcs-method-review · 群 `group:group-concept` L5 · 从对称、置换和模运算提取共同的运算公理。

## 找不变量 · 学习

`study:invariant`，5 个实例，5 个节点。

- 登记示例 · method-library.links[0] · 寻找不变量 `tensor:method-invariant` · 未确认使用
- 正文已核对 · mcs-method-review · 施瓦西时空的测地线 `liang:schwarzschild-geodesics` L5 · 由两个对称方向得到能量和角动量，简化测地线方程。
- 正文已核对 · mcs-method-review · 矩阵的秩 `jiang:matrix-rank` L134 · 可逆左乘保持行空间，把阶梯形上算出的维数带回原矩阵。
- 正文已核对 · mcs-method-review · Gauss 消元法 `jiang:method-elimination` L35 · 用解集不变解释为什么可以在化简后的方程组中回代。
- 正文已核对 · mcs-method-review · 二次型的标准形 `jiang:quadratic-normal-form` L132 · 逐次换元配掉交叉项，再用正定子空间的最大维数刻画与换元无关的正惯性指数。
- 正文已核对 · mcs-method-review · 初等行变换 `jiang:elementary-row-operations` L44 · 借逆行变换证明原解集和新解集互相包含。

## 逆向分析 · 学习

`study:reverse-analysis`，0 个实例，0 个节点。

- 登记示例 · method-library.links[0] · 常值取值证书 `limit:proof-eval-constant` · 未确认使用

## 直觉的建立与失效 · 学习

`study:intuition`，5 个实例，5 个节点。

- 登记示例 · method-library.links[0] · 误区：收敛序列各项都不等于极限 `limit:pattern-never-equal` · 另有核对记录
- 登记示例 · method-library.links[1] · 误区：只检验一个过渡方向 `manifold:pattern-one-direction` · 另有核对记录
- 正文已核对 · mcs-method-review · Christoffel 系数不是张量 `tensor:non-tensor-gamma` L3 · 换坐标后出现非齐次项，与张量变换律冲突。指标的外形不足以判定张量性。
- 正文已核对 · mcs-method-review · 收敛不推出各项不等于极限 `limit:no-never-equal` L7 · 把任意接近和始终不同分开，检查直观图像多加了哪个条件。
- 正文已核对 · mcs-method-review · 误区：收敛序列各项都不等于极限 `limit:pattern-never-equal` L5 · 用每项等于极限的序列检验收敛意象。
- 正文已核对 · mcs-method-review · 误区：只检验一个过渡方向 `manifold:pattern-one-direction` L5 · 从有序图对的量词发现单向检查漏掉了逆映射。
- 正文已核对 · mcs-method-review · 模 5 乘法单位群 `group:units5` L5 · 把特定乘法的交换性和群公理区分开。

## 不轻易诉诸「显然」 · 学习

`study:not-obvious`，0 个实例，0 个节点。


## 独立的动机溯源练习 · 学习

`study:motivation-tracing`，2 个实例，2 个节点。

- 正文已核对 · mcs-method-review · 群 `group:group-concept` L5 · 从对称、置换和模运算提取共同的运算公理。
- 正文已核对 · mcs-method-review · 矩阵的秩 `jiang:matrix-rank` L30 · 从不同阶梯形里哪些读数可靠的问题引出秩。

## 次阶段的应用 ≠ 本阶段的特定联系 · 学习

`study:stage-connections`，0 个实例，0 个节点。

- 登记示例 · method-library.links[0] · Christoffel 系数不是张量 `tensor:non-tensor-gamma` · 未确认使用
- 登记示例 · method-library.links[1] · 寻找不变量 `tensor:method-invariant` · 未确认使用

