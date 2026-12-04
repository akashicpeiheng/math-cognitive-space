````mcs-object
{
  "schema": "mcs-object/1",
  "id": "obj:hlp1:unit-order",
  "version": "1",
  "title": "正锥、可比性与方法单元",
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
      "id": "obj:hlp1:def-below",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:bf4d9561ae364b5b311dba7839e4b95bd45c84ab2874e07ae2245021a183c009"
    },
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
      "id": "obj:hlp1:holder",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:77d24e6a8eefe0961ebfdbf4c51b22aabfdb7ed3852c7faae52295cb6bf67c56"
    }
  ],
  "exports": [],
  "links": [],
  "lean": []
}
````

# 正锥、可比性与方法单元

## 注释

按阅读与研究主题组织已有声明。成员归属不产生逻辑推导或学习先修。

## 依据与边界

DEF：本次有限组织。不同成员的附加条件和证据状态分别保留。

## 参考

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，第 I 章。
