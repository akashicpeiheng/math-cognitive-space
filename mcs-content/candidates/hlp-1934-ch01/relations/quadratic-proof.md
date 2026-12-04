````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:quadratic-proof",
  "version": "1",
  "title": "平方和与二次展开给出有限Cauchy",
  "case": "hlp-1934-ch01",
  "layer": "M",
  "kind": "deduction",
  "from": {
    "id": "obj:hlp1:proof-square-nonnegative",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:8a4b3e493f4db28ef0eaa102e34e1eaabd544d23f31ff94ec3a8518091e9019a"
  },
  "to": {
    "id": "obj:hlp1:finite-cauchy",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:0cba63b3fe384fb0740af873347501a13a8f97f9f03492b7de6fc95c2c7d8964"
  },
  "premises": [
    {
      "id": "obj:hlp1:proof-square-nonnegative",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:8a4b3e493f4db28ef0eaa102e34e1eaabd544d23f31ff94ec3a8518091e9019a"
    },
    {
      "id": "obj:hlp1:proof-quadratic-identity",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:a16acd453c5e85b61b4159f665d0a790d02f9b5dc7a72191f04560d56e96ab6b"
    },
    {
      "id": "obj:hlp1:proof-zero-square-sum",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:f7ed402515429d67f6c31c340e3789a2d72d5f21625d53b635a40398434dd84c"
    }
  ],
  "context": "B=Σb²先分为0与严格正；正分支选t=C/B；背景为标准实数和有限和。",
  "witness": {
    "type": "paper-derivation",
    "statement": "B=Σb²先分为0与严格正；正分支选t=C/B；背景为标准实数和有限和。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "nodes/01-three-forms.md；S-01"
  }
}
````

# 平方和与二次展开给出有限Cauchy

B=Σb²先分为0与严格正；正分支选t=C/B；背景为标准实数和有限和。

联合前提按AND登记；构造、成员归属与学习先修不代替这些前提。

PROOF：纸笔论证见nodes/01-three-forms.md；S-01。无新增机器证明证书。
