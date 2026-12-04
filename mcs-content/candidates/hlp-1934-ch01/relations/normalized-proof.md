````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:normalized-proof",
  "version": "1",
  "title": "逐项幂比较经有限求和得到归一化估计",
  "case": "hlp-1934-ch01",
  "layer": "M",
  "kind": "deduction",
  "from": {
    "id": "obj:hlp1:normalized-exponent",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:4c5e56b7ba6acd5ac5189f0feac79d8cc075334e5e2693cbcc384afe8a73f45d"
  },
  "to": {
    "id": "obj:hlp1:power-normalized",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:7f33b77b420380694724987220c0ef86db1829939d872747a734040186da1f28"
  },
  "premises": [
    {
      "id": "obj:hlp1:normalized-each-term",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:13648ee8e6b3b6b4a233b27ee2d9ad2996ff9f29089eeb2e5f7a6604d2f2ccc9"
    },
    {
      "id": "obj:hlp1:normalized-exponent",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:4c5e56b7ba6acd5ac5189f0feac79d8cc075334e5e2693cbcc384afe8a73f45d"
    }
  ],
  "context": "a_i≥0，0<r<s，Σa_i^r=1；用有限和保序与Σa_i^r=1。",
  "witness": {
    "type": "paper-derivation",
    "statement": "a_i≥0，0<r<s，Σa_i^r=1；用有限和保序与Σa_i^r=1。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "§1.4 p.4；nodes/04-homogeneity.md"
  }
}
````

# 逐项幂比较经有限求和得到归一化估计

a_i≥0，0<r<s，Σa_i^r=1；用有限和保序与Σa_i^r=1。

联合前提按AND登记；构造、成员归属与学习先修不代替这些前提。

PROOF：纸笔论证见§1.4 p.4；nodes/04-homogeneity.md。无新增机器证明证书。
