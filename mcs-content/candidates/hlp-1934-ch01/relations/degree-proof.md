````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:degree-proof",
  "version": "1",
  "title": "射线统一界与幂无界性排除不同次数",
  "case": "hlp-1934-ch01",
  "layer": "M",
  "kind": "deduction",
  "from": {
    "id": "obj:hlp1:scaling-ratio",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:c831a0e708f518ca93f205d92b5c70762ee02346f810a38424546acc7b29e3ed"
  },
  "to": {
    "id": "obj:hlp1:degree-obstruction",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:b46ae566599ce91c5ef2037de6b3dd1a710a0b1b4fb7ba726483bea9fbe9caf8"
  },
  "premises": [
    {
      "id": "obj:hlp1:scaling-ratio",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:c831a0e708f518ca93f205d92b5c70762ee02346f810a38424546acc7b29e3ed"
    },
    {
      "id": "obj:hlp1:power-unbounded",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:e485b6d53176df284552336f3009df4d957ccf611c8666ce82257dfc71a8c829"
    }
  ],
  "context": "存在同一个非负向量使F、G严格正，且全域F≤G；用正比值M=G(a)/F(a)和非零次数差反证。",
  "witness": {
    "type": "paper-derivation",
    "statement": "存在同一个非负向量使F、G严格正，且全域F≤G；用正比值M=G(a)/F(a)和非零次数差反证。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "§1.6 pp.5–6；nodes/06-comparability.md"
  }
}
````

# 射线统一界与幂无界性排除不同次数

存在同一个非负向量使F、G严格正，且全域F≤G；用正比值M=G(a)/F(a)和非零次数差反证。

联合前提按AND登记；构造、成员归属与学习先修不代替这些前提。

PROOF：纸笔论证见§1.6 pp.5–6；nodes/06-comparability.md。无新增机器证明证书。
