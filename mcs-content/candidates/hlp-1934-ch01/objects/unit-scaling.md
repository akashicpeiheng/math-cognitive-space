````mcs-object
{
  "schema": "mcs-object/1",
  "id": "obj:hlp1:unit-scaling",
  "version": "1",
  "title": "齐次性与归一化单元",
  "language": "mcs-formal/1",
  "grammar": "mcs-object-grammar/1",
  "scale": "unit",
  "context": {
    "signature": "signature:hlp-1934-ch01/2",
    "bases": [
      "o",
      "N",
      "Z",
      "R",
      "C",
      "K"
    ],
    "constants": [
      {
        "name": "zero",
        "type": "R",
        "background": "标准实数 0。"
      },
      {
        "name": "one",
        "type": "R",
        "background": "标准实数 1。"
      },
      {
        "name": "add",
        "type": "R -> R -> R",
        "background": "标准实数加法。"
      },
      {
        "name": "mul",
        "type": "R -> R -> R",
        "background": "标准实数乘法。"
      },
      {
        "name": "neg",
        "type": "R -> R",
        "background": "标准实数加法逆元。"
      },
      {
        "name": "inv",
        "type": "R -> R",
        "background": "实数逆元；inv(0)=0 为总化约定，除法结论另有非零条件。"
      },
      {
        "name": "le",
        "type": "R -> R -> o",
        "background": "标准实数非严格序。"
      },
      {
        "name": "lt",
        "type": "R -> R -> o",
        "background": "标准实数严格序。"
      },
      {
        "name": "pow",
        "type": "R -> R -> R",
        "background": "x>0 时为 exp(r log x)；x=0,r>0 时为 0；其余情形总化为 0。正文只在声明的合法域使用。"
      },
      {
        "name": "zeroN",
        "type": "N",
        "background": "自然数 0。"
      },
      {
        "name": "oneN",
        "type": "N",
        "background": "自然数 1。"
      },
      {
        "name": "leN",
        "type": "N -> N -> o",
        "background": "自然数非严格序。"
      },
      {
        "name": "realN",
        "type": "N -> R",
        "background": "自然数到实数的标准嵌入。"
      },
      {
        "name": "sum",
        "type": "N -> (N -> R) -> R",
        "background": "sum(n,a)=a(1)+...+a(n)，n=0 时为 0。有限递归求和作为预登记基础背景；不是不等式或其证明的缩写。"
      },
      {
        "name": "absC",
        "type": "C -> R",
        "background": "复数的标准模。"
      },
      {
        "name": "mulC",
        "type": "C -> C -> C",
        "background": "复数乘法。"
      },
      {
        "name": "sumC",
        "type": "N -> (N -> C) -> C",
        "background": "从 1 到 n 的有限复数和；空和为 0。"
      },
      {
        "name": "summable",
        "type": "(N -> R) -> o",
        "background": "实序列从 1 开始的级数绝对收敛。"
      },
      {
        "name": "series",
        "type": "(N -> R) -> R",
        "background": "绝对收敛时为从 1 开始的级数之和；其他序列总化为 0。涉及其数学结论时显式给收敛条件。"
      },
      {
        "name": "summableZ",
        "type": "(Z -> R) -> o",
        "background": "整数索引族的绝对可和性。"
      },
      {
        "name": "seriesZ",
        "type": "(Z -> R) -> R",
        "background": "绝对可和时为整数索引族之和，其他输入总化为 0；不采用条件收敛的对称求和。"
      },
      {
        "name": "measurable",
        "type": "(R -> o) -> o",
        "background": "实直线上的 Lebesgue 可测集合，以谓词表示。"
      },
      {
        "name": "integrable",
        "type": "(R -> o) -> (R -> R) -> o",
        "background": "实函数在所给可测域上的 Lebesgue 绝对可积性，包含可测性。"
      },
      {
        "name": "integral",
        "type": "(R -> o) -> (R -> R) -> R",
        "background": "绝对可积时为域上的 Lebesgue 积分，否则总化为 0。有限及无限区间均可用域谓词给出。"
      },
      {
        "name": "integrableC",
        "type": "(R -> o) -> (R -> C) -> o",
        "background": "复函数在所给域上的 Lebesgue 绝对可积性。"
      },
      {
        "name": "measurableC",
        "type": "(R -> o) -> (R -> C) -> o",
        "background": "复函数在所给可测域上的 Lebesgue 可测性。"
      },
      {
        "name": "integralC",
        "type": "(R -> o) -> (R -> C) -> C",
        "background": "绝对可积时的复 Lebesgue 积分，否则总化为 0。"
      },
      {
        "name": "zeroK",
        "type": "K",
        "background": "任意交换域 K 的零元；不默认有序。"
      },
      {
        "name": "addK",
        "type": "K -> K -> K",
        "background": "任意交换域 K 的加法。"
      },
      {
        "name": "mulK",
        "type": "K -> K -> K",
        "background": "任意交换域 K 的乘法。"
      },
      {
        "name": "negK",
        "type": "K -> K",
        "background": "任意交换域 K 的加法逆元。"
      },
      {
        "name": "positiveK",
        "type": "K -> o",
        "background": "K 上待满足正锥公理的谓词；名称不附带公理。"
      },
      {
        "name": "succ",
        "type": "N -> N",
        "background": "自然数后继；用于精确表示两项例子。"
      },
      {
        "name": "ifR",
        "type": "o -> R -> R -> R",
        "background": "经典逻辑条件选取：条件真取第一实数，否则取第二实数。"
      },
      {
        "name": "exp",
        "type": "R -> R",
        "background": "标准实指数函数；本章明确讨论的分析基础。"
      },
      {
        "name": "log",
        "type": "R -> R",
        "background": "正实数上的自然对数；非正输入总化为 0，涉及对数的数学断言显式要求正底数。"
      },
      {
        "name": "prod",
        "type": "N -> (N -> R) -> R",
        "background": "有限实数积，索引1..n，空积为1；标准有限递归背景。"
      },
      {
        "name": "sumK",
        "type": "N -> (N -> K) -> K",
        "background": "任意固定交换域 K 中的有限和，索引1..n，空和为zeroK。"
      },
      {
        "name": "oneK",
        "type": "K",
        "background": "交换域 K 的乘法单位元。"
      },
      {
        "name": "zeroC",
        "type": "C",
        "background": "复数零元。"
      },
      {
        "name": "oneC",
        "type": "C",
        "background": "复数乘法单位元。"
      },
      {
        "name": "imagC",
        "type": "C",
        "background": "标准虚数单位 i，i²=-1。"
      },
      {
        "name": "addC",
        "type": "C -> C -> C",
        "background": "标准复数加法。"
      },
      {
        "name": "negC",
        "type": "C -> C",
        "background": "标准复数加法逆元。"
      }
    ]
  },
  "definitions": [],
  "assumptions": [],
  "declarations": [],
  "references": [],
  "imports": [],
  "members": [
    {
      "id": "obj:hlp1:def-nul",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:1028c35e584b14ec73fd2ad6b739082de547eb149c84f6e730bb0b3e7e737174"
    },
    {
      "id": "obj:hlp1:def-homogeneous",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:049508eb7c62a80d6ff59085a8e10fcda51accaf03e22761d27d49299b506f1d"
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
      "id": "obj:hlp1:def-mean",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:1c5a102412b959fed0ce7d8cebbcb9dc4ae33e95f57a598b95f9f2580e3b170b"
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
      "id": "obj:hlp1:homogeneous-zero",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:b5bf9b4aeb92e60cbbf261868360d4cdaaf836e5fdc08a98f189451412fb0a43"
    },
    {
      "id": "obj:hlp1:power-normalized",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:e15438d6df6c7b94042906d03c81e2725579d33ab559fc82a086427433a9a492"
    },
    {
      "id": "obj:hlp1:power-bound",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:c9e9d083f0f8c1d052227a9ebdc9bde093211008871a54838fc8e2818c012013"
    },
    {
      "id": "obj:hlp1:mean-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:9b73d995697399d578ad9a85bebaece84c8fca7d4d4b708c33329c5d47a4e9fc"
    },
    {
      "id": "obj:hlp1:weight-normalization",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:c82f9a207929db022587100fd889ff49bda8a8820fee4a0ed94f026f77350dda"
    }
  ],
  "exports": [],
  "links": [],
  "lean": []
}
````

# 齐次性与归一化单元

## 注释

按阅读与研究主题组织已有声明。成员归属不产生逻辑推导或学习先修。

## 依据与边界

DEF：本次有限组织。不同成员的附加条件和证据状态分别保留。

## 参考

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，第 I 章。
