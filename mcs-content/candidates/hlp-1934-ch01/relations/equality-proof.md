````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:equality-proof",
  "version": "1",
  "title": "同一平方和精确追踪等号",
  "case": "hlp-1934-ch01",
  "layer": "M",
  "kind": "deduction",
  "from": {
    "id": "obj:hlp1:proof-quadratic-identity",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:a16acd453c5e85b61b4159f665d0a790d02f9b5dc7a72191f04560d56e96ab6b"
  },
  "to": {
    "id": "obj:hlp1:cauchy-equality",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:d9f4ee86d4064a3b4b8a10f5b38ca9e25d860a3acac6c56280f15eb696cf9c8f"
  },
  "premises": [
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
  "context": "第二列平方和B>0；t=C/B；等号等价于每项残差为0；零分支另行保留。",
  "witness": {
    "type": "paper-derivation",
    "statement": "第二列平方和B>0；t=C/B；等号等价于每项残差为0；零分支另行保留。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "nodes/01-three-forms.md；S-01"
  }
}
````

# 同一平方和精确追踪等号

第二列平方和B>0；t=C/B；等号等价于每项残差为0；零分支另行保留。

联合前提按AND登记；构造、成员归属与学习先修不代替这些前提。

PROOF：纸笔论证见nodes/01-three-forms.md；S-01。无新增机器证明证书。
