````mcs-node
{
  "schema": "mcs-node/1",
  "id": "learn:hlp1:comparability",
  "version": "1",
  "title": "可比性：把所有输入上的方向固定下来",
  "goals": [
    "辨认全域可比与逐点可比的量词差别",
    "用缩放否定不同次数函数的全域比较",
    "核对第 I 章预告的均值比较及其条件"
  ],
  "objects": [
    {
      "id": "obj:hlp1:def-comparable",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:4d2a8bb740f8267d784d23cd14986c894429d6d73edb6e728385eb40f56f15e5"
    },
    {
      "id": "obj:hlp1:degree-obstruction",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:91d09a71994fa971d3d7aeb84c2f59dd7602305c5ee798ed9ae3e4c919933103"
    },
    {
      "id": "obj:hlp1:scaling-ratio",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:9890be27d7bd1a3811f83a7751133844cb10873071c00a026c21923a8742a78a"
    },
    {
      "id": "obj:hlp1:power-unbounded",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:d003d2f05c4bf34cfc202201f7130659ecff7abc42821b020dc98ebb83097418"
    },
    {
      "id": "obj:hlp1:zero-function-comparable",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:3f8453d26680b616601a5d8e6ffca8bfd36c43585b7c151607bfc9981fcf3698"
    },
    {
      "id": "obj:hlp1:mean-product-above",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:40e4f855dc502a6236dfb508bb31be91efcc408961c754aa78e6e0ba1409c4a0"
    },
    {
      "id": "obj:hlp1:mean-product-below",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:67fbabcdd6763e3b9825687983f6941d56e1c53efee3914c48f91f217bdaae6a"
    },
    {
      "id": "obj:hlp1:example-positive-columns",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:462e2e23081f0743c0dd70e3bba96c24d6c600e698cfec5eb2598577ba6ec86a"
    },
    {
      "id": "obj:hlp1:def-below",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:bf4d9561ae364b5b311dba7839e4b95bd45c84ab2874e07ae2245021a183c009"
    },
    {
      "id": "obj:hlp1:def-quasiMean",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:eb2d0775e00b6c7efa78a5b127c75def4cac81043b330bbec0f429f73329ddf4"
    }
  ],
  "prerequisites": [
    {
      "id": "learn:hlp1:homogeneity",
      "version": "1"
    }
  ]
}
````

# 可比性：把所有输入上的方向固定下来

<!-- mcs-section:identity -->
## 对象与任务

对每个输入，两个实数总能比较。可比函数要求的却是：比较方向在整个约定域内保持一致。§1.6 用这个问题统一看待不等式，而不是把定理当作彼此无关的公式。

<!-- mcs-section:context -->
## 背景与约定

固定共同定义域 $D=\mathbb R_{\ge0}^n$，函数 $F,G:D\to\mathbb R$。多个变量组时，以它们的乘积域取代 $D$。换了域，可比性可能改变。

<!-- mcs-section:formal -->

有限列的序列承载约定见[齐次性](04-homogeneity.md)：原书函数只读取前 $n$ 项；通用声明对更广序列函数的推广与原文的有限变量特例分开理解。

## 精确内容

**DEF。** $F,G$ 可比指

$$
\bigl(\forall a\in D,\ F(a)\le G(a)\bigr)
\quad\text{或}\quad
\bigl(\forall a\in D,\ G(a)\le F(a)\bigr).
$$

“或”在两个全称量词之外。若写成对每个 $a$ 都有 $F(a)\le G(a)$ 或反向，则对实值函数几乎没有约束。形式定义将域、方向和量词顺序全部保留。

**PROOF。** 若 $F,G$ 分别为 $r,s$ 次齐次，在某个非负向量 $a$ 上二者严格为正，且在全部非负向量上有 $F\le G$，那么对所有 $t>0$，

$$
t^{r-s}\le G(a)/F(a).
$$

若 $r>s$，令 $t\to\infty$；若 $r<s$，令 $t\to0^+$，都会矛盾。因此 $r=s$。这解释了原书关于不同次数的正齐次多项式不可比的观察。

**条件修正。** 原书随后写出的 $0\le F\le G$ 必须结合前面的正值／非退化背景阅读。若丢掉它，$F\equiv0$ 与不同次数的非负 $G$ 永远可比。形式声明明确要求在同一射线上有 $F(a)>0,G(a)>0$，而没有把零函数漏洞带入。

以下是原章预告，按“来源引用”登记，不冒称第 I 章已提供全部证明：

- **REF：算术与几何平均。** $G(a)\le A(a)$，原书指向定理 9；均值必须使用同一套正权重，权重可归一化为和一。
- **REF：几何平均的超可加比较。** $G(a+b)\ge G(a)+G(b)$，原书指向定理 10。此处是几何平均；不能因 OCR 字形不清误读成算术平均。
- **PROOF（补充有限反例）：** $A(ab)$ 与 $A(a)A(b)$ 无固定方向。取两项等权，$a=b=(1,3)$ 时分别为 $5$ 与 $4$；取 $a=(1,3),b=(3,1)$ 时分别为 $3$ 与 $4$。两例全为严格正数，满足同一域与同一权重条件。原书把相关关系指向定理 43。
- **REF：一般函数生成的均值。** $M_\psi(a)=\psi^{-1}(\sum q_i\psi(a_i))$ 与 $M_\chi(a)$ 的全域比较，联系到 $\chi\circ\psi^{-1}$ 的凸性或凹性。为核对导言省略的条件，本次补查 §3.4：$\psi,\chi$ 在同一区间连续且严格单调，$q_i>0,\sum q_i=1$，比较针对所有容许数据与权重。若 $\chi$ 递减，不等号在施加 $\chi$ 后反向。不能只凭一个固定数据样本推出凸性。
- **REF：对称单项式和。** 原书将 $\sum a_1^{\alpha_1}\cdots a_n^{\alpha_n}$ 的比较指向 §2.18 的 Muirhead 定理；导言未给出完整指数与对称化约定。本包不补造一个缺条件的正式定理。

本次补查的 §3.5 使用中点式定义凸性，随后研究它与一般权重式的关系。对上面连续的复合函数，两种口径可联系；不能把原书对任意不连续函数的术语直接套成现代一般 Jensen 凸性。

<!-- mcs-section:evidence -->
## 依据与边界

可比性定义与次数障碍有形式候选；均值预告保留为准确位置的引用与阅读说明。一般均值的项有透明表达；有关逆函数、定义域与所有权重量词的完整比较定理按§3.4保留为准确背景引用，不把它算作本章已证明结果。算术均值的两组反例经本包的有理数检查复算；有限算例不代替一般定理。

回看：为什么检验“可比”要找两个反向例子？把域限制到 $a_i\ge1$ 后，缩放证明的哪一步不再可用？

## 参考文献

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，§1.6，pp.5–6；指向定理 9、10、43、85 与 §2.18。本地 PDF pp.19–20。
- 同书 §2.1–2.2，pp.12–13；§3.4–3.5，pp.69–70（补查定义与条件，不扩张本次章节范围）。
