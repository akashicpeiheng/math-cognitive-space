````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:sum-to-mean",
  "title": "Cauchy 的求和平衡允许换成平均",
  "layer": "M",
  "kind": "deduction",
  "from": {
    "id": "obj:hlp1:finite-cauchy",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:0cba63b3fe384fb0740af873347501a13a8f97f9f03492b7de6fc95c2c7d8964"
  },
  "to": {
    "id": "obj:hlp1:mean-cauchy",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:a1097e0ac42a6c62f9c044e84e8e96cabc805b52601c027d785fe118cb8a31f5"
  },
  "premises": [
    {
      "id": "obj:hlp1:finite-cauchy",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:0cba63b3fe384fb0740af873347501a13a8f97f9f03492b7de6fc95c2c7d8964"
    }
  ],
  "context": "n≥1，故 1/n²>0；透明 mean 定义为总和除以 n；普通实数运算为背景。",
  "witness": {
    "type": "paper-derivation",
    "statement": "不等式两边同乘 1/n²，左右恰各含两次求和因子。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "HLP 1934 §1.4 p.4；本包 nodes/04-homogeneity.md。"
  },
  "version": "1",
  "case": "hlp-1934-ch01"
}
````

# Cauchy 的求和平衡允许换成平均

不等式两边同乘 1/n²，左右恰各含两次求和因子。

条件：n≥1，故 1/n²>0；透明 mean 定义为总和除以 n；普通实数运算为背景。

证据：PROOF。HLP 1934 §1.4 p.4；本包 nodes/04-homogeneity.md。

候选关系。结构检查不提供数学证明证书；个人备注不进入本记录。
