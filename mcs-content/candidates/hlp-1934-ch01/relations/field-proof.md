````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:field-proof",
  "version": "1",
  "title": "正锥三公理作为有序域Cauchy的联合前提",
  "case": "hlp-1934-ch01",
  "layer": "M",
  "kind": "deduction",
  "from": {
    "id": "obj:hlp1:positive-trichotomy",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:636c8c8ec3a39e4e310e65211542a24aef1d66d68e90392ac223ee588d074ceb"
  },
  "to": {
    "id": "obj:hlp1:ordered-field-cauchy",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:509c01de467e8eb4447a95460f32807d918190b058f29fc68bc9fe4d8c0194d5"
  },
  "premises": [
    {
      "id": "obj:hlp1:positive-trichotomy",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:636c8c8ec3a39e4e310e65211542a24aef1d66d68e90392ac223ee588d074ceb"
    },
    {
      "id": "obj:hlp1:positive-add",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:2eec47d0a7ec632b16c79af7a91a1b8fa1a42d39c9ba5068eec3d4dde531df46"
    },
    {
      "id": "obj:hlp1:positive-mul",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:6f4e882b2da3164239e14d85628f21d9b5615283ccf4a04652882cb28c937c8e"
    }
  ],
  "context": "K是固定交换域；有限和为标准递归背景；平方和代数证明不依赖完备性。目标本身也显式保存三条开放假设。",
  "witness": {
    "type": "paper-derivation",
    "statement": "K是固定交换域；有限和为标准递归背景；平方和代数证明不依赖完备性。目标本身也显式保存三条开放假设。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "§1.5 p.5；nodes/05-order.md"
  }
}
````

# 正锥三公理作为有序域Cauchy的联合前提

K是固定交换域；有限和为标准递归背景；平方和代数证明不依赖完备性。目标本身也显式保存三条开放假设。

联合前提按AND登记；构造、成员归属与学习先修不代替这些前提。

PROOF：纸笔论证见§1.5 p.5；nodes/05-order.md。无新增机器证明证书。
