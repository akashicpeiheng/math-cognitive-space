````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:normalization",
  "title": "归一化幂和估计还原为任意规模",
  "layer": "M",
  "kind": "deduction",
  "from": {
    "id": "obj:hlp1:power-normalized",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:7f33b77b420380694724987220c0ef86db1829939d872747a734040186da1f28"
  },
  "to": {
    "id": "obj:hlp1:power-bound",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:02d9869488737bc1884cec2a5fdeb84889d59f0baac87d9c7cbaebae22e4865c"
  },
  "premises": [
    {
      "id": "obj:hlp1:power-normalized",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:7f33b77b420380694724987220c0ef86db1829939d872747a734040186da1f28"
    }
  ],
  "context": "a_i≥0，0<r<s；标准实数幂律、有限和与保序乘法为固定背景。先处理零列，否则 A=(Σa_i^r)^(1/r)>0，再令 c_i=a_i/A。",
  "witness": {
    "type": "paper-derivation",
    "statement": "非零分支使 Σc_i^r=1，套用归一化估计，再取正次根并乘 A；零分支直接为等式。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "HLP 1934 §1.4 p.4；本包 nodes/04-homogeneity.md。"
  },
  "version": "1",
  "case": "hlp-1934-ch01"
}
````

# 归一化幂和估计还原为任意规模

非零分支使 Σc_i^r=1，套用归一化估计，再取正次根并乘 A；零分支直接为等式。

条件：a_i≥0，0<r<s；标准实数幂律、有限和与保序乘法为固定背景。先处理零列，否则 A=(Σa_i^r)^(1/r)>0，再令 c_i=a_i/A。

证据：PROOF。HLP 1934 §1.4 p.4；本包 nodes/04-homogeneity.md。

候选关系。结构检查不提供数学证明证书；个人备注不进入本记录。
