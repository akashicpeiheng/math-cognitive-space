````mcs-node
{
  "schema": "mcs-node/1",
  "id": "learn:hlp1:order",
  "version": "1",
  "title": "不等号需要什么代数背景：从域到正锥",
  "goals": [
    "区分运算公理、域公理与序公理",
    "用正锥准确重写大小关系",
    "说明有限代数不等式不必依赖实数完备性"
  ],
  "objects": [
    {
      "id": "obj:hlp1:positive-trichotomy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:9e6d9aedd44057b16723c39d1e13015e784c5fb2dd15f338c324b490950ebb3d"
    },
    {
      "id": "obj:hlp1:positive-add",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:2018dca1a735f75678ac56c862eba49de1b8c3f1625b5b567c8dbb67a19f3f21"
    },
    {
      "id": "obj:hlp1:positive-mul",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:f19c1692efc9399c763f23259ca2a7ff05f9a77f93ac63fd17a34f6bf9fc9655"
    },
    {
      "id": "obj:hlp1:def-lessK",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:d73a3ce4fd931618853f2d701ec3cfc8c42418e5d66df7d5faa3da8e965ee5ec"
    },
    {
      "id": "obj:hlp1:positive-complex-impossible",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:cd433ccb9bacc14c88654f1aae17ad1a163b3f7dd7681580ffbb608f7a6f8cdf"
    },
    {
      "id": "obj:hlp1:imaginary-square",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:2bf356cafc7120166ed57647650c6c95538b35e49d3888359b4d99ed787a75d1"
    },
    {
      "id": "obj:hlp1:ordered-field-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:3fda7d8d0836b4ffbd5eb483e0e297a43c2c187e07fa10a7f25c0db8c263eb7e"
    },
    {
      "id": "obj:hlp1:base-sumK",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:ac11ddf7af8c304077f0b519778e9916e44ae0b47592f4e291cd4c5eb7b98149"
    },
    {
      "id": "obj:hlp1:def-leK",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:1e8153d4949607b8b5a323007e135fe18c1dc259db525d23b91c20bb285596a1"
    },
    {
      "id": "obj:hlp1:def-nonnegativeK",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:e6857bcf97e825200a661682cbac890ac3e5801938a58b0969c9f8b84194a978"
    },
    {
      "id": "obj:hlp1:def-dotK",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:774c28c98c6b5a44ee3ce6430c557cf0b44e56631530c23e3d7625a650e21919"
    }
  ],
  "prerequisites": []
}
````

# 不等号需要什么代数背景：从域到正锥

<!-- mcs-section:identity -->
## 对象与任务

写得出加法与乘法，不表示已经能比较大小。§1.5 把问题分成两层：先约定运算规则，再说明“正”如何与运算相容。这样才能知道一个证明究竟用了代数、序，还是更强的分析背景。

<!-- mcs-section:context -->
## 背景与约定

**DEF。** 本篇先固定任意交换域 $K$，加法、乘法、加法逆元与零元属于背景。域不自动带序。原书先讨论一般运算律，再加入线性方程可解性；现代术语中，模合数的剩余类运算通常构成环，不能照着原文宽泛措辞把它称为域。模素数的剩余类才形成域。

我们新增谓词 $P(a)$，表示“$a$ 为正”。这是待满足下列公理的结构，不是一个仅凭名字就成立的性质。

<!-- mcs-section:formal -->
## 精确内容

**DEF。** 原书公理 I：$a=0$、$P(a)$、$P(-a)$ 三者恰有一个成立。既要穷尽，也要两两互斥。

**DEF。** 原书公理 II 拆为两个不同声明：

$$
P(a)\land P(b)\Longrightarrow P(a+b),
$$
$$
P(a)\land P(b)\Longrightarrow P(ab).
$$

**DEF。** 定义 $a>b$ 当且仅当 $P(a-b)$；定义 $a<b$ 当且仅当 $P(b-a)$。负数是其相反数为正的数。这些定义把大小关系接到了加法结构上。

本包形式语言没有可直接书写的析取公式语法，因此固定经典逻辑编码 $P\lor Q:=(P\Rightarrow\bot)\Rightarrow Q$，透明展开后登记。此编码的含义依赖经典逻辑；没有宣称它在直觉主义逻辑下给出同样的等价，也没有伪造析取规则的机器证书。

**PROOF（编辑补充）。** 复数域不能承载与域运算相容的这种序：$i\ne0$，所以 $i$ 或 $-i$ 为正，正数平方为正，推出 $-1=i^2>0$。同理由 $1\ne0$ 得 $1>0$，这违反三分性的互斥要求。问题在于“与域运算相容”，不是复数集合不能被人为排列。

**REF + 方法解释。** 原书指出有限 Cauchy 属于这一代数背景。阅读 01 的平方和证明可以在有序域上重复：非负平方、有限和、非零元除法已经足够，没有用确界、完备性或积分。为了忠实区分实例，本包 `finite-cauchy` 的载体仍是标准实数 $R$；一般有序域版本另有独立声明，显式保存三项正锥假设；没有取得数学命题的机器证明证书。

<!-- mcs-section:evidence -->
## 依据与边界

**DEF：** 正锥公理与序定义均有独立形式记录。**PROOF：** 复数反例是补充纸笔论证。域公理体系与正锥—全序等价证明作为明确基础背景；一般有序域 Cauchy 已登记独立声明。本篇不把公理本身标成未经条件的真定理。

原书脚注指向 Artin 与 Schreier 文献；本次未追读该文献，仅登记原书的引用位置。

## 参考文献

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，§1.5，pp.4–5，公理 I–II。本地 PDF pp.18–19。
