````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:complex-extension",
  "title": "非负大小估计与三角不等式共同推出复数两步放缩",
  "layer": "M",
  "kind": "deduction",
  "from": {
    "id": "obj:hlp1:finite-cauchy",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:0cba63b3fe384fb0740af873347501a13a8f97f9f03492b7de6fc95c2c7d8964"
  },
  "to": {
    "id": "obj:hlp1:complex-cauchy",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:9d058a3787203218ec2218a34b63e5d4996bad7f95741d6f1b65f85c4ed97c41"
  },
  "premises": [
    {
      "id": "obj:hlp1:finite-cauchy",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:0cba63b3fe384fb0740af873347501a13a8f97f9f03492b7de6fc95c2c7d8964"
    },
    {
      "id": "obj:hlp1:complex-triangle",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:cdb38c9cba46c6bac48bb3fa203818856e5952a1703a044d005f6b67e985c1d4"
    }
  ],
  "context": "标准复数与实数背景；有限 n；模非负且 |ab|=|a||b|；对两边非负的比较平方保持序。",
  "witness": {
    "type": "paper-derivation",
    "statement": "先将 triangle 代入 u_i=a_i b_i，再把 finite-cauchy 代入非负列 |a_i| 与 |b_i|；两个前提是 AND。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "HLP 1934 §1.3 p.3 (1.3.2)；本包 nodes/03-positive.md。"
  },
  "version": "1",
  "case": "hlp-1934-ch01"
}
````

# 非负大小估计与三角不等式共同推出复数两步放缩

先将 triangle 代入 u_i=a_i b_i，再把 finite-cauchy 代入非负列 |a_i| 与 |b_i|；两个前提是 AND。

条件：标准复数与实数背景；有限 n；模非负且 |ab|=|a||b|；对两边非负的比较平方保持序。

证据：PROOF。HLP 1934 §1.3 p.3 (1.3.2)；本包 nodes/03-positive.md。

候选关系。结构检查不提供数学证明证书；个人备注不进入本记录。
