````mcs-object
{
  "schema": "mcs-object/1",
  "id": "obj:hlp1:unit-forms",
  "version": "1",
  "title": "有限、级数与积分比较单元",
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
      "id": "obj:hlp1:finite-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:50b2d38970ba6ed67e71b4e4cc012f7123138ecdd8a21b508b72ed92d083d3af"
    },
    {
      "id": "obj:hlp1:series-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:c65c868cbf2c17a8871d70874d7bfc469ac13732bb62fe80c7522aa70fd13d05"
    },
    {
      "id": "obj:hlp1:bilateral-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:7a43a608bd3b1969a5a8a0579689394ee6bcc8660dea9f06a32cd034050837ff"
    },
    {
      "id": "obj:hlp1:integral-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:62719662d52bd35c2582cf724d70e07796e8065a0bbc04f5d34b7eb013537042"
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
    }
  ],
  "exports": [],
  "links": [],
  "lean": []
}
````

# 有限、级数与积分比较单元

## 注释

按阅读与研究主题组织已有声明。成员归属不产生逻辑推导或学习先修。

## 依据与边界

DEF：本次有限组织。不同成员的附加条件和证据状态分别保留。

## 参考

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，第 I 章。
