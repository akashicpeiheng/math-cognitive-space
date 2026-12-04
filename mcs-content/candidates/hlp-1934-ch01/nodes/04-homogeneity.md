````mcs-node
{
  "schema": "mcs-node/1",
  "id": "learn:hlp1:homogeneity",
  "version": "1",
  "title": "齐次性：把规模移走，把结构留下",
  "goals": [
    "区分变量齐次性与求和整体缩放的平衡",
    "合法使用归一化并保留零列分支",
    "证明未平均幂和的比较并解释其积分障碍"
  ],
  "objects": [
    {
      "id": "obj:hlp1:unit-scaling",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:c40dbc41c04b3fbc26e1ffcae9c47896d0f9486ac060034434ffdc61b2576d23"
    },
    {
      "id": "obj:hlp1:homogeneous-zero-step",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:1c8925aa3daffbad92a494cffba4210b5e11ac05fd0a902e2dbb505d9abb60d5"
    },
    {
      "id": "obj:hlp1:normalized-vector",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:8a5878ed62e276c95bc96c08f05d354819e2158fe95cb5cef329037113dba506"
    },
    {
      "id": "obj:hlp1:normalized-positive",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:c128dbb7d17add1e648964e1a27cc9de45c9d7a2f0d758e95cfc5851cc3363d4"
    },
    {
      "id": "obj:hlp1:normalization-identity",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:15c141d7abd7e9faed493f2e574b28a6f4faf3b8d5b18d3ac56bcddaace8e873"
    },
    {
      "id": "obj:hlp1:normalized-each-term",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:d858bba058391353cc5c2113f72f72997ab392e346fd27c3d77ff85f8c66455e"
    },
    {
      "id": "obj:hlp1:normalized-exponent",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:ec8ef4217ee2f18231928c124ba966cabba66e1f12516b745d40342a884d68a3"
    },
    {
      "id": "obj:hlp1:normalized-root-bound",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:5a11b72639e769a300ea8e97556a2fb7a5c551eda8dbdc14f6cc83a531823183"
    },
    {
      "id": "obj:hlp1:quotient-stage-one",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:07de2a2c6ed3a26f0f696cc2c96f853db70460ad6a829db2b56d1b1315ef84c0"
    },
    {
      "id": "obj:hlp1:quotient-chain",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:bcbb3abf1e5bd1d398a0e0170a314ab2be0eee3943fbc388b4647848afc05e51"
    },
    {
      "id": "obj:hlp1:quotient-chain-bound",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:de35b4a325a41acdc6ab24a49992ca61335273c1433bb275f20d6963dc9d07a7"
    },
    {
      "id": "obj:hlp1:def-interval",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:ca35a633a2b4dcc7d4416f6329866f1fdb0baa36f9ed9d740becd241824c08b2"
    },
    {
      "id": "obj:hlp1:integral-constant",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:998f3e5895f60ebb3d87a00a7955d383d0d5f155f27962083672e19becdb3eeb"
    },
    {
      "id": "obj:hlp1:integral-counterexample",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:c54597a0107fdfc8155449aef2eab82395dc3f80cb1f68fc1deec0e780254f8e"
    },
    {
      "id": "obj:hlp1:def-homogeneous",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:049508eb7c62a80d6ff59085a8e10fcda51accaf03e22761d27d49299b506f1d"
    },
    {
      "id": "obj:hlp1:def-nul",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:1028c35e584b14ec73fd2ad6b739082de547eb149c84f6e730bb0b3e7e737174"
    },
    {
      "id": "obj:hlp1:homogeneous-zero",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:b5bf9b4aeb92e60cbbf261868360d4cdaaf836e5fdc08a98f189451412fb0a43"
    },
    {
      "id": "obj:hlp1:nul-equality",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:d608895d6b8e4c166999c3d79cf3cfdac0b253a2d92d6e67b65123e41cc22161"
    },
    {
      "id": "obj:hlp1:diagonal-equality",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:1acfa39596f3fa427f7f224f70a1ab4427022c5489bd0ce3d98600d77d39fa3d"
    },
    {
      "id": "obj:hlp1:nul-b-equality",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:259a8adb55d54c4aa9fffd7a393391ad9c6b47cba2a870b4f0be7ff9932be763"
    },
    {
      "id": "obj:hlp1:cauchy-equality",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:8933931b82c0421095c3d58e79f723bf71fbbd2fe49901b005899de4663b5038"
    },
    {
      "id": "obj:hlp1:weight-normalization",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:c82f9a207929db022587100fd889ff49bda8a8820fee4a0ed94f026f77350dda"
    },
    {
      "id": "obj:hlp1:def-weightedMean",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:6086f104bacd2789afe8306aff12dafd6db6f9f3d1cf9cba9bf70305c7509540"
    },
    {
      "id": "obj:hlp1:def-weightedAverage",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:a721c86381bdc7503d5f9de9d9cf722eb3f5923fee17322122a3a082186fa169"
    },
    {
      "id": "obj:hlp1:weighted-homogeneity",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:505a0f5b3ac8bca18266e6409b6565b6d99545723e9715b7cc9774a260a73e95"
    },
    {
      "id": "obj:hlp1:power-bound",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:c9e9d083f0f8c1d052227a9ebdc9bde093211008871a54838fc8e2818c012013"
    },
    {
      "id": "obj:hlp1:def-powerSum",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:e5ede510430eaa24fa2a4b3c40e779590917a87450dd180de3774eef2b6db7f9"
    },
    {
      "id": "obj:hlp1:def-pnorm",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:a573c3430db47b6bef13befab55dcdaf2bd085387088c73324fd7a227ba99042"
    },
    {
      "id": "obj:hlp1:power-normalized",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:e15438d6df6c7b94042906d03c81e2725579d33ab559fc82a086427433a9a492"
    },
    {
      "id": "obj:hlp1:unit-power-bound",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:45f7fb0d191d715f3ac7d1d935f80250cfe9c1659747fc2a08d6e6dde7665cc6"
    },
    {
      "id": "obj:hlp1:mean-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:9b73d995697399d578ad9a85bebaece84c8fca7d4d4b708c33329c5d47a4e9fc"
    },
    {
      "id": "obj:hlp1:def-mean",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:1c5a102412b959fed0ce7d8cebbcb9dc4ae33e95f57a598b95f9f2580e3b170b"
    },
    {
      "id": "obj:hlp1:mean-scale-factor",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:9f2f5b72e98679e2d57893ebac4c7637fd5272813a52865ac6d55331cda64b6a"
    }
  ],
  "prerequisites": [
    {
      "id": "learn:hlp1:three-forms",
      "version": "1"
    }
  ]
}
````

# 齐次性：把规模移走，把结构留下

<!-- mcs-section:identity -->
## 对象与任务

如果整体放大一组变量只使不等式两边乘上同一个正因子，那么“有多大”不是比较的实质。把规模固定为一，常能让证明的关键显露出来。§1.4 同时提醒：变量缩放与把“总和”改成“平均”是两种不同操作。

<!-- mcs-section:context -->
## 背景与约定

**DEF。** 在包含零向量、对正倍数封闭的非负域上，$F$ 为 $d$ 次齐次，指 $F(ta)=t^dF(a)$ 对所有 $t>0$ 成立。$F$ 在零处有定义时，若 $d>0$，取 $a=0,t=2$ 即得 $F(0)=2^dF(0)$，所以 $F(0)=0$。

原书的 nul set 指整列全为零，不能译成测度论的零测集。Cauchy 两边对 $a$ 分别是二次齐次，对 $b$ 也分别是二次齐次；若同时放大两列，则是四次。

**表示约定与补充推广。** 机器表达用自然数索引序列承载有限列。对应原文时，有限列的函数只读取前 $n$ 项，尾项不参与取值。齐次性和可比性的通用声明允许更广的序列函数，非负条件只约束前 $n$ 项；这一层是补充推广，限制到只读取前 $n$ 项的函数才对应原文的有限变量情形。通用零点命题使用处处为零的序列，不能把“前 $n$ 项为零、尾项任意”代入任意序列函数后也宣称函数值为零。

<!-- mcs-section:formal -->
## 精确内容

**PROOF。** 原书 (1.4.1)–(1.4.2) 对 $a_i\ge0$、$0<r<s$ 断言

$$
\left(\sum_i a_i^s\right)^{1/s}\le\left(\sum_i a_i^r\right)^{1/r}.
$$

证明概括：用右边作尺度，把 $r$ 次幂和变为一；此时每项在 $[0,1]$ 中，提高指数只会使它变小。

先处理所有 $a_i=0$，此时两边都为零。否则令

$$
A=\left(\sum_i a_i^r\right)^{1/r}>0,\qquad c_i=a_i/A.
$$

于是 $\sum c_i^r=1$，每个 $c_i^r\in[0,1]$。因 $s/r>1$，

$$
c_i^s=(c_i^r)^{s/r}\le c_i^r,\qquad \sum_i c_i^s\le1.
$$

取 $s$ 次根再乘 $A$ 即得结论。原书还给出不显式引入 $c_i$ 的商式证明；其每个分母合法性仍依赖先排除零列。

**条件调查。** 非负条件让任意实指数有规定的意义；$r>0$ 也允许零底数。$s>r$ 决定上面的指数比较方向。$r<1$ 时该幂和表达一般不满足范数三角不等式，本篇不把名称当作范数认证。

**PROOF。** 对严格正权重 $p_i$，总权重 $P=\sum p_i>0$，故 $q_i=p_i/P$ 满足 $\sum q_i=1$。原书加权幂平均的分子与分母同时乘同一权重尺度，所以对权重为零次齐次。这里的合法性来自 $P>0$，不是“任何分母都可以归一化”。

**DEF / PROOF。** 原书所谓“对 $\Sigma$ 齐次”，是指把每个求和运算整体乘同一正数 $c$ 时，两边得到相同的乘数。Cauchy 左边乘 $c^2$，右边也乘 $c^2$。取 $c=1/n$，$n\ge1$，得到平均形式：

$$
\left(\frac1n\sum_i a_ib_i\right)^2\le
\left(\frac1n\sum_i a_i^2\right)\left(\frac1n\sum_i b_i^2\right).
$$

未平均幂和比较的两边却分别乘 $c^{1/s}$ 与 $c^{1/r}$，不能用同一理由改成平均。事实上，幂平均的方向是另一个问题，不能把未平均式直接抄过去。

**ILLUSTRATION / PROOF（补充反例）。** 在长度 $m=1/4$ 的区间上取常函数 $f=1$，$r=1,s=2$。若把未平均式中的和机械改成积分，会得到 $1/2\le1/4$，这是假的。反例只否定这种无附加条件的直接转换，不否定带测度因子的积分估计。

原书 p.4 说“对求和齐次的式子大致有积分对应”，属于启发性原则。它不是以齐次性作为充分必要条件的一般定理。还须核对定义域、测度、极限及可积性。

<!-- mcs-section:evidence -->
## 依据与边界

**PROOF：** 归一化、零列分支、平均化及反例均在本篇核算。**REF：** 加权均值背景补查 §2.2。本包已登记主要公式；证明中的辅助表达、原商式与补充反例也已列入覆盖表和构造拆解。没有运行实数幂理论的机器证明。

回看：如果把“所有 $a_i=0$”删掉，哪一行首次失去意义？为什么 Cauchy 可以从总和换为平均，幂和比较却不能原方向照搬？

## 参考文献

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，§1.4，pp.3–4；式 (1.4.1)–(1.4.2)。本地 PDF pp.17–18。
- 同书 §2.2，p.13（只核对权重及归一化定义，未纳入第 II 章完整处理范围）。
