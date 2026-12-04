````mcs-node
{
  "schema": "mcs-node/1",
  "id": "learn:hlp1:methods",
  "version": "1",
  "title": "证明选用什么工具，以及极限会丢掉什么",
  "goals": [
    "区分有限代数与依赖极限的证明资源",
    "说明实指数定义怎样影响证明背景",
    "用反例解释严格性不能直接传到极限"
  ],
  "objects": [
    {
      "id": "obj:hlp1:holder",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:77d24e6a8eefe0961ebfdbf4c51b22aabfdb7ed3852c7faae52295cb6bf67c56"
    },
    {
      "id": "obj:hlp1:def-tends",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:a2fc5715f2cf2f7dc0af0151973139a1e248a09e751b5b30ce520fad77504e1b"
    },
    {
      "id": "obj:hlp1:inverse-n-positive",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:9be9a93dcdb4bce045a3af4663b6d6c66b9faf10cdd56e993dd89b4c245fa0d1"
    },
    {
      "id": "obj:hlp1:inverse-n-limit",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:50f4d9b93b2cd3c5841225964714d400691c39863e6a4e001949ee139c3d6bba"
    },
    {
      "id": "obj:hlp1:strict-limit-loss",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:5fcb29cba53a4835dbf64522b2cb16e6c7a2b872a807e3fea3f6fe8191637c09"
    },
    {
      "id": "obj:hlp1:difference-gap",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:6f968ddbe1b93bc32dacb62bc73ffc5ebd9e20dae636b7ed8d1dda0324bf0ef7"
    },
    {
      "id": "obj:hlp1:base-pow",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:bee39365d3ffde5df9835f4bfd3de5fa24cdeae17ce09aca85d624e402278af2"
    },
    {
      "id": "obj:hlp1:real-power-definition",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:98d40c4845c5ba8224eef0bd03ab6642ddfc28496903f3becf7899396c4bd0f2"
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

# 证明选用什么工具，以及极限会丢掉什么

<!-- mcs-section:identity -->
## 对象与任务

证明一个命题与解释它为何属于某个理论层次，是相关但不同的任务。§1.7 既关心证明是否成立，也关心它借用了多少额外结构，尤其关心极限是否掩盖了等号条件。

<!-- mcs-section:context -->
## 背景与约定

原书在本节将 strictly elementary 限定为只使用有限代数。这个词描述工具来源，不等同于“短”“容易”或“适合初学者”。涉及连续性、Rolle 定理与极限的证明，即使熟悉，也跨出了这个限定。

<!-- mcs-section:formal -->
## 精确内容

**REF。** 本书证明资源分层为：有限代数；极限与连续性；单变量微分学；测度与 Lebesgue 积分；多变量极值、变分法、重积分等更专门的方法。复变函数论主要作为后部的说明材料，不是主线证明体系。此处记录作者的方法选择，不把它当成关于所有可能证明的分类定理。

**REF。** 原书 (1.7.1) 用 Hölder 展示参数如何改变理论背景。本篇明确采用非负列、$k>1,q>1$、$1/k+1/q=1$ 的版本：

$$
\sum_i a_i b_i\le
\left(\sum_i a_i^k\right)^{1/k}
\left(\sum_i b_i^q\right)^{1/q}.
$$

当指数有理时，可采用代数幂与正根的背景；任意有序域未必存在所有所需正根，不能把这一点藏在“代数”二字后面。当指数无理时，还须说明实指数怎样定义。原书给出两条路线：$a^k=\exp(k\log a)$，或者由有理指数逼近定义。前者带入指数与对数理论，后者带入相应极限过程。背景选择会改变一份证明实际依赖的内容。

本包为统一候选表达采用标准实数幂，正底数用指数—对数定义；没有据此断言原书所有代数证明都必须使用对数。原书所谓“不能有严格代数证明”按其所讨论的定义与工具边界理解，本包不将它升级为任意形式系统中的不可证明性定理。

**PROOF（补充反例）。** 对每个正整数 $m$，$0<1/m$，而极限只给 $0\le0$。因此，从每一步严格不等式取极限，不能直接得到严格结论。

对 Hölder，这意味着“有理指数成立，再取极限”可能只证明弱不等式。若承诺同时给出所有等号情形，还要补一个保证非等号数据仍有正差距的论证，或者另行分析等号。有限和到级数、积分的过渡也有同样问题。

**方法提炼：差距审计。** 先写 $\Delta=\text{右边}-\text{左边}$，分别问：是否已证 $\Delta\ge0$；何时为零；所用极限能否控制 $\Delta$ 趋零。这个名称是本篇编辑提炼，不是原书术语。

**REF。** 作者对简单而基础的定理给出多条证法，至少一条尽量符合其代数／最少分析工具原则；对困难或辅助结果则选择较简洁、有启发性的工具。这是作者的方法政策，不是禁止使用强工具的一般规范。

<!-- mcs-section:evidence -->
## 依据与边界

Hölder 公式是引用候选，未在本篇证明；严格性反例为补充纸笔论证。机器结构检查不验证实指数连续性、Hölder 或所有等号条件。方法论陈述属于 L；不会伪装成 M 中已证明的元定理。

回看：一份证明已经得出 $\le$，为什么还可能没有完成原定任务？“等号只在特殊情形发生”比弱不等式多承诺了什么？

## 参考文献

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，§1.7，pp.6–8，式 (1.7.1) 与 (i)–(iv)。本地 PDF pp.20–22。
