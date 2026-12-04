````mcs-node
{
  "schema": "mcs-node/1",
  "id": "learn:hlp1:positive",
  "version": "1",
  "title": "先控制大小，再处理符号与相位",
  "goals": [
    "准确理解原书 positive 的非负约定",
    "从非负 Cauchy 与三角不等式推出复数形式",
    "区分双线性和与 Hermitian 内积"
  ],
  "objects": [
    {
      "id": "obj:hlp1:finite-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:50b2d38970ba6ed67e71b4e4cc012f7123138ecdd8a21b508b72ed92d083d3af"
    },
    {
      "id": "obj:hlp1:complex-triangle",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:0cb5da8b462d7d0664e3429ead7efc92d8532b87f0efca18792525989af4cf20"
    },
    {
      "id": "obj:hlp1:complex-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:db04b59dcc09b0dcded110a7e0ff86610adc4dbabc232c40f3673d7891b2dd2b"
    },
    {
      "id": "obj:hlp1:complex-integral",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:29991c0b8e2c83dd2ec0b8b8d430afa41e446f09d569fdb3279ffa5c119cdd61"
    },
    {
      "id": "obj:hlp1:def-nn",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:9c3ca8e4be3787d688710067e1bb63f6e08c1b62d1f50aac63b0003c9a8135d4"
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

# 先控制大小，再处理符号与相位

<!-- mcs-section:identity -->
## 对象与任务

一个混合和里有两种困难：每项有多大，以及它们会怎样抵消。先用模去掉抵消问题，再用非负数不等式控制大小，常能把非负结论推广到实数或复数。

<!-- mcs-section:context -->
## 背景与约定

**DEF。** §1.3 把变量全为实数且非负的有限或无穷不等式称为 positive inequality。这里允许零。原书在严格正数与非负数之间会另作区别，不能把书名词习惯误当成现代严格正号。

对积分，限制的是函数值；自变量仍可在含负数的实区间中变化。指数参数 $k,l,r,s$ 一般是实数，可正可负，但具体定理会进一步限制它们。负指数遇到零值必须另定规则。

<!-- mcs-section:formal -->
## 精确内容

**REF。** 有限复数三角不等式是原书 (1.3.1)：

$$
\left|\sum_i u_i\right|\le\sum_i|u_i|.
$$

**PROOF。** 将它与非负 Cauchy 联用：

$$
\left|\sum_i a_i b_i\right|^2
\le\left(\sum_i|a_i||b_i|\right)^2
\le\left(\sum_i|a_i|^2\right)\left(\sum_i|b_i|^2\right).
$$

第一步用三角不等式和 $|ab|=|a||b|$；两边非负，平方保持序。第二步对非负列 $(|a_i|),(|b_i|)$ 用 Cauchy。两个前提必须一起保留，不能只画一条“实数版推出复数版”的无条件箭头。

原书写的是 $\sum ab$，没有共轭。这一式本身是对的。若想使用 $\sum\overline a b$ 的 Hermitian 形式，可以把这里的 $a$ 替换为 $\overline a$，并使用 $|\overline a|=|a|$。这是另一次明确代入，不是把两种表达的身份静默合并。

**ILLUSTRATION。** 两个复项相位相反时，和的模可以远小于模的和。因此绝对值推广往往丢掉额外的等号信息。想确定最终等号，必须分别分析两次放缩何时取等号。

**REF + 条件补全。** 对复可测函数 $f,g\in L^2(I)$，原书 (1.3.3) 的有限值形式为

$$
\left|\int_I fg\,dx\right|^2\le\int_I|f|^2\,dx\int_I|g|^2\,dx.
$$

乘积可积性与积分三角不等式是这一推理所需的分析背景。不能仅凭有限和的证明就略去它们。

<!-- mcs-section:evidence -->
## 依据与边界

**PROOF：** 有限复数两步推导在本篇给出；三角不等式和复数模的乘法性作为背景引用。**REF：** 积分陈述取自 §1.3，补入有限值条件。完整复数等号刻画、无穷复级数推广和后续章节的异常值约定在本篇承诺之外。

原书说非负版“通常”带来更一般版本，并非声称所有不等式都如此；其脚注点出 §§8.8–8.17 是例外方向。

## 参考文献

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，§1.3，pp.2–3；式 (1.3.1)–(1.3.3) 及 p.2 脚注。本地 PDF pp.16–17。
