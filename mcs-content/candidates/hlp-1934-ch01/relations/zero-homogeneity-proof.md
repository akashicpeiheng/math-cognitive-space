````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:zero-homogeneity-proof",
  "version": "1",
  "title": "零点齐次方程推出零值",
  "case": "hlp-1934-ch01",
  "layer": "M",
  "kind": "deduction",
  "from": {
    "id": "obj:hlp1:homogeneous-zero-step",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:cba2d1922893dbe516c4ccf7709de1880f8910090510fd75d89626c98f2dc1fc"
  },
  "to": {
    "id": "obj:hlp1:homogeneous-zero",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:fd7e8a64dece6d1f2f5eb97830defc2cc12eb7ac1d753f05366b1f0cb1c5b543"
  },
  "premises": [
    {
      "id": "obj:hlp1:homogeneous-zero-step",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:cba2d1922893dbe516c4ccf7709de1880f8910090510fd75d89626c98f2dc1fc"
    }
  ],
  "context": "d>0使2^d≠1；零向量属于齐次定义域；实数消去律为基础背景。",
  "witness": {
    "type": "paper-derivation",
    "statement": "d>0使2^d≠1；零向量属于齐次定义域；实数消去律为基础背景。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "§1.4 p.3；nodes/04-homogeneity.md"
  }
}
````

# 零点齐次方程推出零值

d>0使2^d≠1；零向量属于齐次定义域；实数消去律为基础背景。

联合前提按AND登记；构造、成员归属与学习先修不代替这些前提。

PROOF：纸笔论证见§1.4 p.3；nodes/04-homogeneity.md。无新增机器证明证书。
