````mcs-relation
{
  "schema": "mcs-relation/1",
  "id": "rel:hlp1:finite-to-series",
  "version": "1",
  "title": "有限Cauchy经绝对收敛与极限进入级数",
  "case": "hlp-1934-ch01",
  "layer": "M",
  "kind": "application",
  "from": {
    "id": "obj:hlp1:finite-cauchy",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:0cba63b3fe384fb0740af873347501a13a8f97f9f03492b7de6fc95c2c7d8964"
  },
  "to": {
    "id": "obj:hlp1:series-cauchy",
    "version": "1",
    "anchor": "statement",
    "formalHash": "sha256:192f00534281e67c19e50bfa925b68ef7668c88551de285c007bb3ffeffb2738"
  },
  "premises": [
    {
      "id": "obj:hlp1:finite-cauchy",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:0cba63b3fe384fb0740af873347501a13a8f97f9f03492b7de6fc95c2c7d8964"
    },
    {
      "id": "obj:hlp1:product-absolute-bound",
      "version": "1",
      "anchor": "statement",
      "formalHash": "sha256:388abc4e593a6399a207352a4e71cc742bfb8697437c53f90796c5bc7a10e166"
    }
  ],
  "context": "平方可和；乘积由2|ab|≤a²+b²保证绝对可和；对部分和取极限。完整等号刻画不由这一步自动得到。",
  "witness": {
    "type": "limit-with-domain-checks",
    "statement": "有限初段不等式在三个收敛实数序列上取极限，保留非严格序。"
  },
  "evidence": {
    "status": "PROOF",
    "source": "§1.1 pp.1–2；S-02，nodes/01-three-forms.md"
  }
}
````

# 有限Cauchy经绝对收敛与极限进入级数

平方可和与绝对可和、极限保弱序分别作为明确背景。这个应用不认证级数等号情形。
