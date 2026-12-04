````mcs-object
{
  "schema": "mcs-object/2",
  "id": "obj:hlp1:expr:9e447d55a669fbbd37dbd5d92e53cd18af910dddbfcd24870fffba4c2a5ce4bd",
  "version": "1",
  "title": "语境表达 9e447d55a669 · lam",
  "language": "mcs-formal/1",
  "grammar": "mcs-object-grammar/2",
  "scale": "molecule",
  "context": {
    "signature": "signature:hlp-1934-ch01/2",
    "bases": [
      "o",
      "N",
      "Z",
      "R",
      "C",
      "K"
    ],
    "constants": [
      {
        "name": "zero",
        "type": "R",
        "background": "标准实数 0。"
      },
      {
        "name": "one",
        "type": "R",
        "background": "标准实数 1。"
      },
      {
        "name": "add",
        "type": "R -> R -> R",
        "background": "标准实数加法。"
      },
      {
        "name": "mul",
        "type": "R -> R -> R",
        "background": "标准实数乘法。"
      },
      {
        "name": "neg",
        "type": "R -> R",
        "background": "标准实数加法逆元。"
      },
      {
        "name": "inv",
        "type": "R -> R",
        "background": "实数逆元；inv(0)=0 为总化约定，除法结论另有非零条件。"
      },
      {
        "name": "le",
        "type": "R -> R -> o",
        "background": "标准实数非严格序。"
      },
      {
        "name": "lt",
        "type": "R -> R -> o",
        "background": "标准实数严格序。"
      },
      {
        "name": "pow",
        "type": "R -> R -> R",
        "background": "x>0 时为 exp(r log x)；x=0,r>0 时为 0；其余情形总化为 0。正文只在声明的合法域使用。"
      },
      {
        "name": "zeroN",
        "type": "N",
        "background": "自然数 0。"
      },
      {
        "name": "oneN",
        "type": "N",
        "background": "自然数 1。"
      },
      {
        "name": "leN",
        "type": "N -> N -> o",
        "background": "自然数非严格序。"
      },
      {
        "name": "realN",
        "type": "N -> R",
        "background": "自然数到实数的标准嵌入。"
      },
      {
        "name": "sum",
        "type": "N -> (N -> R) -> R",
        "background": "sum(n,a)=a(1)+...+a(n)，n=0 时为 0。有限递归求和作为预登记基础背景；不是不等式或其证明的缩写。"
      },
      {
        "name": "absC",
        "type": "C -> R",
        "background": "复数的标准模。"
      },
      {
        "name": "mulC",
        "type": "C -> C -> C",
        "background": "复数乘法。"
      },
      {
        "name": "sumC",
        "type": "N -> (N -> C) -> C",
        "background": "从 1 到 n 的有限复数和；空和为 0。"
      },
      {
        "name": "summable",
        "type": "(N -> R) -> o",
        "background": "实序列从 1 开始的级数绝对收敛。"
      },
      {
        "name": "series",
        "type": "(N -> R) -> R",
        "background": "绝对收敛时为从 1 开始的级数之和；其他序列总化为 0。涉及其数学结论时显式给收敛条件。"
      },
      {
        "name": "summableZ",
        "type": "(Z -> R) -> o",
        "background": "整数索引族的绝对可和性。"
      },
      {
        "name": "seriesZ",
        "type": "(Z -> R) -> R",
        "background": "绝对可和时为整数索引族之和，其他输入总化为 0；不采用条件收敛的对称求和。"
      },
      {
        "name": "measurable",
        "type": "(R -> o) -> o",
        "background": "实直线上的 Lebesgue 可测集合，以谓词表示。"
      },
      {
        "name": "integrable",
        "type": "(R -> o) -> (R -> R) -> o",
        "background": "实函数在所给可测域上的 Lebesgue 绝对可积性，包含可测性。"
      },
      {
        "name": "integral",
        "type": "(R -> o) -> (R -> R) -> R",
        "background": "绝对可积时为域上的 Lebesgue 积分，否则总化为 0。有限及无限区间均可用域谓词给出。"
      },
      {
        "name": "integrableC",
        "type": "(R -> o) -> (R -> C) -> o",
        "background": "复函数在所给域上的 Lebesgue 绝对可积性。"
      },
      {
        "name": "measurableC",
        "type": "(R -> o) -> (R -> C) -> o",
        "background": "复函数在所给可测域上的 Lebesgue 可测性。"
      },
      {
        "name": "integralC",
        "type": "(R -> o) -> (R -> C) -> C",
        "background": "绝对可积时的复 Lebesgue 积分，否则总化为 0。"
      },
      {
        "name": "zeroK",
        "type": "K",
        "background": "任意交换域 K 的零元；不默认有序。"
      },
      {
        "name": "addK",
        "type": "K -> K -> K",
        "background": "任意交换域 K 的加法。"
      },
      {
        "name": "mulK",
        "type": "K -> K -> K",
        "background": "任意交换域 K 的乘法。"
      },
      {
        "name": "negK",
        "type": "K -> K",
        "background": "任意交换域 K 的加法逆元。"
      },
      {
        "name": "positiveK",
        "type": "K -> o",
        "background": "K 上待满足正锥公理的谓词；名称不附带公理。"
      },
      {
        "name": "succ",
        "type": "N -> N",
        "background": "自然数后继；用于精确表示两项例子。"
      },
      {
        "name": "ifR",
        "type": "o -> R -> R -> R",
        "background": "经典逻辑条件选取：条件真取第一实数，否则取第二实数。"
      },
      {
        "name": "exp",
        "type": "R -> R",
        "background": "标准实指数函数；本章明确讨论的分析基础。"
      },
      {
        "name": "log",
        "type": "R -> R",
        "background": "正实数上的自然对数；非正输入总化为 0，涉及对数的数学断言显式要求正底数。"
      },
      {
        "name": "prod",
        "type": "N -> (N -> R) -> R",
        "background": "有限实数积，索引1..n，空积为1；标准有限递归背景。"
      },
      {
        "name": "sumK",
        "type": "N -> (N -> K) -> K",
        "background": "任意固定交换域 K 中的有限和，索引1..n，空和为zeroK。"
      },
      {
        "name": "oneK",
        "type": "K",
        "background": "交换域 K 的乘法单位元。"
      },
      {
        "name": "zeroC",
        "type": "C",
        "background": "复数零元。"
      },
      {
        "name": "oneC",
        "type": "C",
        "background": "复数乘法单位元。"
      },
      {
        "name": "imagC",
        "type": "C",
        "background": "标准虚数单位 i，i²=-1。"
      },
      {
        "name": "addC",
        "type": "C -> C -> C",
        "background": "标准复数加法。"
      },
      {
        "name": "negC",
        "type": "C -> C",
        "background": "标准复数加法逆元。"
      }
    ],
    "bound": [
      "(N -> R) -> R",
      "N"
    ]
  },
  "definitions": [
    {
      "name": "sq",
      "type": "R -> R",
      "source": "lam x:R. mul(x)(x)"
    },
    {
      "name": "vscale",
      "type": "R -> (N -> R) -> N -> R",
      "source": "lam t:R a:(N -> R) i:N. mul(t)(a(i))"
    },
    {
      "name": "nn",
      "type": "N -> (N -> R) -> o",
      "source": "lam n:N a:(N -> R). all(lam i:N. imp(and(leN(oneN)(i))(leN(i)(n)))(le(zero)(a(i))))"
    },
    {
      "name": "nul",
      "type": "N -> (N -> R) -> o",
      "source": "lam n:N a:(N -> R). all(lam i:N. imp(and(leN(oneN)(i))(leN(i)(n)))(eq(a(i))(zero)))"
    },
    {
      "name": "dot",
      "type": "N -> (N -> R) -> (N -> R) -> R",
      "source": "lam n:N a:(N -> R) b:(N -> R). sum(n)(lam i:N. mul(a(i))(b(i)))"
    },
    {
      "name": "powerSum",
      "type": "N -> (N -> R) -> R -> R",
      "source": "lam n:N a:(N -> R) r:R. sum(n)(lam i:N. pow(a(i))(r))"
    },
    {
      "name": "pnorm",
      "type": "N -> (N -> R) -> R -> R",
      "source": "lam n:N a:(N -> R) r:R. pow(powerSum(n)(a)(r))(inv(r))"
    },
    {
      "name": "mean",
      "type": "N -> (N -> R) -> R",
      "source": "lam n:N a:(N -> R). mul(inv(realN(n)))(sum(n)(a))"
    },
    {
      "name": "homogeneous",
      "type": "N -> ((N -> R) -> R) -> R -> o",
      "source": "lam n:N F:((N -> R) -> R) d:R. all(lam a:(N -> R). imp(nn(n)(a))(all(lam t:R. imp(lt(zero)(t))(eq(F(vscale(t)(a)))(mul(pow(t)(d))(F(a)))))))"
    },
    {
      "name": "either",
      "type": "o -> o -> o",
      "source": "lam P:o Q:o. imp(imp(P)(false))(Q)"
    },
    {
      "name": "below",
      "type": "N -> ((N -> R) -> R) -> ((N -> R) -> R) -> o",
      "source": "lam n:N F:((N -> R) -> R) G:((N -> R) -> R). all(lam a:(N -> R). imp(nn(n)(a))(le(F(a))(G(a))))"
    },
    {
      "name": "comparable",
      "type": "N -> ((N -> R) -> R) -> ((N -> R) -> R) -> o",
      "source": "lam n:N F:((N -> R) -> R) G:((N -> R) -> R). either(below(n)(F)(G))(below(n)(G)(F))"
    },
    {
      "name": "lessK",
      "type": "K -> K -> o",
      "source": "lam a:K b:K. positiveK(addK(b)(negK(a)))"
    },
    {
      "name": "two",
      "type": "R",
      "source": "add(one)(one)"
    },
    {
      "name": "four",
      "type": "R",
      "source": "mul(two)(two)"
    },
    {
      "name": "half",
      "type": "R",
      "source": "inv(two)"
    },
    {
      "name": "quarter",
      "type": "R",
      "source": "inv(four)"
    },
    {
      "name": "twoN",
      "type": "N",
      "source": "succ(oneN)"
    },
    {
      "name": "absR",
      "type": "R -> R",
      "source": "lam x:R. ifR(le(zero)(x))(x)(neg(x))"
    },
    {
      "name": "range",
      "type": "N -> N -> o",
      "source": "lam n:N i:N. and(leN(oneN)(i))(leN(i)(n))"
    },
    {
      "name": "pair",
      "type": "R -> R -> N -> R",
      "source": "lam x:R y:R i:N. ifR(eq(i)(oneN))(x)(y)"
    },
    {
      "name": "vadd",
      "type": "(N -> R) -> (N -> R) -> N -> R",
      "source": "lam a:(N -> R) b:(N -> R) i:N. add(a(i))(b(i))"
    },
    {
      "name": "vprod",
      "type": "(N -> R) -> (N -> R) -> N -> R",
      "source": "lam a:(N -> R) b:(N -> R) i:N. mul(a(i))(b(i))"
    },
    {
      "name": "weightedAverage",
      "type": "N -> (N -> R) -> (N -> R) -> R",
      "source": "lam n:N p:(N -> R) a:(N -> R). mul(sum(n)(lam i:N. mul(p(i))(a(i))))(inv(sum(n)(p)))"
    },
    {
      "name": "weightedMean",
      "type": "N -> (N -> R) -> (N -> R) -> R -> R",
      "source": "lam n:N p:(N -> R) a:(N -> R) r:R. ifR(and(lt(r)(zero))(ex(lam i:N. and(range(n)(i))(eq(a(i))(zero)))))(zero)(pow(weightedAverage(n)(p)(lam i:N. pow(a(i))(r)))(inv(r)))"
    },
    {
      "name": "geometric",
      "type": "N -> (N -> R) -> R",
      "source": "lam n:N a:(N -> R). pow(prod(n)(a))(inv(realN(n)))"
    },
    {
      "name": "quasiMean",
      "type": "N -> (N -> R) -> (R -> R) -> (R -> R) -> (N -> R) -> R",
      "source": "lam n:N q:(N -> R) psi:(R -> R) psiInverse:(R -> R) a:(N -> R). psiInverse(sum(n)(lam i:N. mul(q(i))(psi(a(i)))))"
    },
    {
      "name": "interval",
      "type": "R -> R -> R -> o",
      "source": "lam l:R u:R x:R. and(le(l)(x))(le(x)(u))"
    },
    {
      "name": "tends",
      "type": "(N -> R) -> R -> o",
      "source": "lam f:(N -> R) l:R. all(lam epsilon:R. imp(lt(zero)(epsilon))(ex(lam m:N. all(lam j:N. imp(leN(m)(j))(lt(absR(add(f(j))(neg(l))))(epsilon))))))"
    },
    {
      "name": "nonnegativeK",
      "type": "K -> o",
      "source": "lam x:K. either(eq(x)(zeroK))(positiveK(x))"
    },
    {
      "name": "leK",
      "type": "K -> K -> o",
      "source": "lam x:K y:K. nonnegativeK(addK(y)(negK(x)))"
    },
    {
      "name": "dotK",
      "type": "N -> (N -> K) -> (N -> K) -> K",
      "source": "lam n:N a:(N -> K) b:(N -> K). sumK(n)(lam i:N. mulK(a(i))(b(i)))"
    }
  ],
  "assumptions": [],
  "declarations": [
    {
      "id": "expression",
      "kind": "term",
      "type": "((N -> R) -> R) -> o",
      "expression": [
        "lam",
        [
          "->",
          [
            "->",
            "N",
            "R"
          ],
          "R"
        ],
        [
          "app",
          [
            "logic",
            "all",
            "R"
          ],
          [
            "lam",
            "R",
            [
              "app",
              [
                "logic",
                "all",
                "R"
              ],
              [
                "lam",
                "R",
                [
                  "app",
                  [
                    "logic",
                    "all",
                    [
                      "->",
                      "N",
                      "R"
                    ]
                  ],
                  [
                    "lam",
                    [
                      "->",
                      "N",
                      "R"
                    ],
                    [
                      "app",
                      [
                        "logic",
                        "all",
                        "R"
                      ],
                      [
                        "lam",
                        "R",
                        [
                          "app",
                          [
                            "app",
                            [
                              "logic",
                              "imp"
                            ],
                            [
                              "app",
                              [
                                "app",
                                [
                                  "logic",
                                  "and"
                                ],
                                [
                                  "app",
                                  [
                                    "app",
                                    [
                                      "logic",
                                      "eq",
                                      "o"
                                    ],
                                    [
                                      "app",
                                      [
                                        "app",
                                        [
                                          "app",
                                          [
                                            "lam",
                                            "N",
                                            [
                                              "lam",
                                              [
                                                "->",
                                                [
                                                  "->",
                                                  "N",
                                                  "R"
                                                ],
                                                "R"
                                              ],
                                              [
                                                "lam",
                                                "R",
                                                [
                                                  "app",
                                                  [
                                                    "logic",
                                                    "all",
                                                    [
                                                      "->",
                                                      "N",
                                                      "R"
                                                    ]
                                                  ],
                                                  [
                                                    "lam",
                                                    [
                                                      "->",
                                                      "N",
                                                      "R"
                                                    ],
                                                    [
                                                      "app",
                                                      [
                                                        "app",
                                                        [
                                                          "logic",
                                                          "imp"
                                                        ],
                                                        [
                                                          "app",
                                                          [
                                                            "app",
                                                            [
                                                              "lam",
                                                              "N",
                                                              [
                                                                "lam",
                                                                [
                                                                  "->",
                                                                  "N",
                                                                  "R"
                                                                ],
                                                                [
                                                                  "app",
                                                                  [
                                                                    "logic",
                                                                    "all",
                                                                    "N"
                                                                  ],
                                                                  [
                                                                    "lam",
                                                                    "N",
                                                                    [
                                                                      "app",
                                                                      [
                                                                        "app",
                                                                        [
                                                                          "logic",
                                                                          "imp"
                                                                        ],
                                                                        [
                                                                          "app",
                                                                          [
                                                                            "app",
                                                                            [
                                                                              "logic",
                                                                              "and"
                                                                            ],
                                                                            [
                                                                              "app",
                                                                              [
                                                                                "app",
                                                                                [
                                                                                  "c",
                                                                                  "leN"
                                                                                ],
                                                                                [
                                                                                  "c",
                                                                                  "oneN"
                                                                                ]
                                                                              ],
                                                                              [
                                                                                "b",
                                                                                0,
                                                                                "N"
                                                                              ]
                                                                            ]
                                                                          ],
                                                                          [
                                                                            "app",
                                                                            [
                                                                              "app",
                                                                              [
                                                                                "c",
                                                                                "leN"
                                                                              ],
                                                                              [
                                                                                "b",
                                                                                0,
                                                                                "N"
                                                                              ]
                                                                            ],
                                                                            [
                                                                              "b",
                                                                              2,
                                                                              "N"
                                                                            ]
                                                                          ]
                                                                        ]
                                                                      ],
                                                                      [
                                                                        "app",
                                                                        [
                                                                          "app",
                                                                          [
                                                                            "c",
                                                                            "le"
                                                                          ],
                                                                          [
                                                                            "c",
                                                                            "zero"
                                                                          ]
                                                                        ],
                                                                        [
                                                                          "app",
                                                                          [
                                                                            "b",
                                                                            1,
                                                                            [
                                                                              "->",
                                                                              "N",
                                                                              "R"
                                                                            ]
                                                                          ],
                                                                          [
                                                                            "b",
                                                                            0,
                                                                            "N"
                                                                          ]
                                                                        ]
                                                                      ]
                                                                    ]
                                                                  ]
                                                                ]
                                                              ]
                                                            ],
                                                            [
                                                              "b",
                                                              3,
                                                              "N"
                                                            ]
                                                          ],
                                                          [
                                                            "b",
                                                            0,
                                                            [
                                                              "->",
                                                              "N",
                                                              "R"
                                                            ]
                                                          ]
                                                        ]
                                                      ],
                                                      [
                                                        "app",
                                                        [
                                                          "logic",
                                                          "all",
                                                          "R"
                                                        ],
                                                        [
                                                          "lam",
                                                          "R",
                                                          [
                                                            "app",
                                                            [
                                                              "app",
                                                              [
                                                                "logic",
                                                                "imp"
                                                              ],
                                                              [
                                                                "app",
                                                                [
                                                                  "app",
                                                                  [
                                                                    "c",
                                                                    "lt"
                                                                  ],
                                                                  [
                                                                    "c",
                                                                    "zero"
                                                                  ]
                                                                ],
                                                                [
                                                                  "b",
                                                                  0,
                                                                  "R"
                                                                ]
                                                              ]
                                                            ],
                                                            [
                                                              "app",
                                                              [
                                                                "app",
                                                                [
                                                                  "logic",
                                                                  "eq",
                                                                  "R"
                                                                ],
                                                                [
                                                                  "app",
                                                                  [
                                                                    "b",
                                                                    3,
                                                                    [
                                                                      "->",
                                                                      [
                                                                        "->",
                                                                        "N",
                                                                        "R"
                                                                      ],
                                                                      "R"
                                                                    ]
                                                                  ],
                                                                  [
                                                                    "app",
                                                                    [
                                                                      "app",
                                                                      [
                                                                        "lam",
                                                                        "R",
                                                                        [
                                                                          "lam",
                                                                          [
                                                                            "->",
                                                                            "N",
                                                                            "R"
                                                                          ],
                                                                          [
                                                                            "lam",
                                                                            "N",
                                                                            [
                                                                              "app",
                                                                              [
                                                                                "app",
                                                                                [
                                                                                  "c",
                                                                                  "mul"
                                                                                ],
                                                                                [
                                                                                  "b",
                                                                                  2,
                                                                                  "R"
                                                                                ]
                                                                              ],
                                                                              [
                                                                                "app",
                                                                                [
                                                                                  "b",
                                                                                  1,
                                                                                  [
                                                                                    "->",
                                                                                    "N",
                                                                                    "R"
                                                                                  ]
                                                                                ],
                                                                                [
                                                                                  "b",
                                                                                  0,
                                                                                  "N"
                                                                                ]
                                                                              ]
                                                                            ]
                                                                          ]
                                                                        ]
                                                                      ],
                                                                      [
                                                                        "b",
                                                                        0,
                                                                        "R"
                                                                      ]
                                                                    ],
                                                                    [
                                                                      "b",
                                                                      1,
                                                                      [
                                                                        "->",
                                                                        "N",
                                                                        "R"
                                                                      ]
                                                                    ]
                                                                  ]
                                                                ]
                                                              ],
                                                              [
                                                                "app",
                                                                [
                                                                  "app",
                                                                  [
                                                                    "c",
                                                                    "mul"
                                                                  ],
                                                                  [
                                                                    "app",
                                                                    [
                                                                      "app",
                                                                      [
                                                                        "c",
                                                                        "pow"
                                                                      ],
                                                                      [
                                                                        "b",
                                                                        0,
                                                                        "R"
                                                                      ]
                                                                    ],
                                                                    [
                                                                      "b",
                                                                      2,
                                                                      "R"
                                                                    ]
                                                                  ]
                                                                ],
                                                                [
                                                                  "app",
                                                                  [
                                                                    "b",
                                                                    3,
                                                                    [
                                                                      "->",
                                                                      [
                                                                        "->",
                                                                        "N",
                                                                        "R"
                                                                      ],
                                                                      "R"
                                                                    ]
                                                                  ],
                                                                  [
                                                                    "b",
                                                                    1,
                                                                    [
                                                                      "->",
                                                                      "N",
                                                                      "R"
                                                                    ]
                                                                  ]
                                                                ]
                                                              ]
                                                            ]
                                                          ]
                                                        ]
                                                      ]
                                                    ]
                                                  ]
                                                ]
                                              ]
                                            ]
                                          ],
                                          [
                                            "b",
                                            6,
                                            "N"
                                          ]
                                        ],
                                        [
                                          "b",
                                          5,
                                          [
                                            "->",
                                            [
                                              "->",
                                              "N",
                                              "R"
                                            ],
                                            "R"
                                          ]
                                        ]
                                      ],
                                      [
                                        "b",
                                        3,
                                        "R"
                                      ]
                                    ]
                                  ],
                                  [
                                    "logic",
                                    "true"
                                  ]
                                ]
                              ],
                              [
                                "app",
                                [
                                  "app",
                                  [
                                    "logic",
                                    "and"
                                  ],
                                  [
                                    "app",
                                    [
                                      "app",
                                      [
                                        "logic",
                                        "eq",
                                        "o"
                                      ],
                                      [
                                        "app",
                                        [
                                          "app",
                                          [
                                            "app",
                                            [
                                              "lam",
                                              "N",
                                              [
                                                "lam",
                                                [
                                                  "->",
                                                  [
                                                    "->",
                                                    "N",
                                                    "R"
                                                  ],
                                                  "R"
                                                ],
                                                [
                                                  "lam",
                                                  "R",
                                                  [
                                                    "app",
                                                    [
                                                      "logic",
                                                      "all",
                                                      [
                                                        "->",
                                                        "N",
                                                        "R"
                                                      ]
                                                    ],
                                                    [
                                                      "lam",
                                                      [
                                                        "->",
                                                        "N",
                                                        "R"
                                                      ],
                                                      [
                                                        "app",
                                                        [
                                                          "app",
                                                          [
                                                            "logic",
                                                            "imp"
                                                          ],
                                                          [
                                                            "app",
                                                            [
                                                              "app",
                                                              [
                                                                "lam",
                                                                "N",
                                                                [
                                                                  "lam",
                                                                  [
                                                                    "->",
                                                                    "N",
                                                                    "R"
                                                                  ],
                                                                  [
                                                                    "app",
                                                                    [
                                                                      "logic",
                                                                      "all",
                                                                      "N"
                                                                    ],
                                                                    [
                                                                      "lam",
                                                                      "N",
                                                                      [
                                                                        "app",
                                                                        [
                                                                          "app",
                                                                          [
                                                                            "logic",
                                                                            "imp"
                                                                          ],
                                                                          [
                                                                            "app",
                                                                            [
                                                                              "app",
                                                                              [
                                                                                "logic",
                                                                                "and"
                                                                              ],
                                                                              [
                                                                                "app",
                                                                                [
                                                                                  "app",
                                                                                  [
                                                                                    "c",
                                                                                    "leN"
                                                                                  ],
                                                                                  [
                                                                                    "c",
                                                                                    "oneN"
                                                                                  ]
                                                                                ],
                                                                                [
                                                                                  "b",
                                                                                  0,
                                                                                  "N"
                                                                                ]
                                                                              ]
                                                                            ],
                                                                            [
                                                                              "app",
                                                                              [
                                                                                "app",
                                                                                [
                                                                                  "c",
                                                                                  "leN"
                                                                                ],
                                                                                [
                                                                                  "b",
                                                                                  0,
                                                                                  "N"
                                                                                ]
                                                                              ],
                                                                              [
                                                                                "b",
                                                                                2,
                                                                                "N"
                                                                              ]
                                                                            ]
                                                                          ]
                                                                        ],
                                                                        [
                                                                          "app",
                                                                          [
                                                                            "app",
                                                                            [
                                                                              "c",
                                                                              "le"
                                                                            ],
                                                                            [
                                                                              "c",
                                                                              "zero"
                                                                            ]
                                                                          ],
                                                                          [
                                                                            "app",
                                                                            [
                                                                              "b",
                                                                              1,
                                                                              [
                                                                                "->",
                                                                                "N",
                                                                                "R"
                                                                              ]
                                                                            ],
                                                                            [
                                                                              "b",
                                                                              0,
                                                                              "N"
                                                                            ]
                                                                          ]
                                                                        ]
                                                                      ]
                                                                    ]
                                                                  ]
                                                                ]
                                                              ],
                                                              [
                                                                "b",
                                                                3,
                                                                "N"
                                                              ]
                                                            ],
                                                            [
                                                              "b",
                                                              0,
                                                              [
                                                                "->",
                                                                "N",
                                                                "R"
                                                              ]
                                                            ]
                                                          ]
                                                        ],
                                                        [
                                                          "app",
                                                          [
                                                            "logic",
                                                            "all",
                                                            "R"
                                                          ],
                                                          [
                                                            "lam",
                                                            "R",
                                                            [
                                                              "app",
                                                              [
                                                                "app",
                                                                [
                                                                  "logic",
                                                                  "imp"
                                                                ],
                                                                [
                                                                  "app",
                                                                  [
                                                                    "app",
                                                                    [
                                                                      "c",
                                                                      "lt"
                                                                    ],
                                                                    [
                                                                      "c",
                                                                      "zero"
                                                                    ]
                                                                  ],
                                                                  [
                                                                    "b",
                                                                    0,
                                                                    "R"
                                                                  ]
                                                                ]
                                                              ],
                                                              [
                                                                "app",
                                                                [
                                                                  "app",
                                                                  [
                                                                    "logic",
                                                                    "eq",
                                                                    "R"
                                                                  ],
                                                                  [
                                                                    "app",
                                                                    [
                                                                      "b",
                                                                      3,
                                                                      [
                                                                        "->",
                                                                        [
                                                                          "->",
                                                                          "N",
                                                                          "R"
                                                                        ],
                                                                        "R"
                                                                      ]
                                                                    ],
                                                                    [
                                                                      "app",
                                                                      [
                                                                        "app",
                                                                        [
                                                                          "lam",
                                                                          "R",
                                                                          [
                                                                            "lam",
                                                                            [
                                                                              "->",
                                                                              "N",
                                                                              "R"
                                                                            ],
                                                                            [
                                                                              "lam",
                                                                              "N",
                                                                              [
                                                                                "app",
                                                                                [
                                                                                  "app",
                                                                                  [
                                                                                    "c",
                                                                                    "mul"
                                                                                  ],
                                                                                  [
                                                                                    "b",
                                                                                    2,
                                                                                    "R"
                                                                                  ]
                                                                                ],
                                                                                [
                                                                                  "app",
                                                                                  [
                                                                                    "b",
                                                                                    1,
                                                                                    [
                                                                                      "->",
                                                                                      "N",
                                                                                      "R"
                                                                                    ]
                                                                                  ],
                                                                                  [
                                                                                    "b",
                                                                                    0,
                                                                                    "N"
                                                                                  ]
                                                                                ]
                                                                              ]
                                                                            ]
                                                                          ]
                                                                        ],
                                                                        [
                                                                          "b",
                                                                          0,
                                                                          "R"
                                                                        ]
                                                                      ],
                                                                      [
                                                                        "b",
                                                                        1,
                                                                        [
                                                                          "->",
                                                                          "N",
                                                                          "R"
                                                                        ]
                                                                      ]
                                                                    ]
                                                                  ]
                                                                ],
                                                                [
                                                                  "app",
                                                                  [
                                                                    "app",
                                                                    [
                                                                      "c",
                                                                      "mul"
                                                                    ],
                                                                    [
                                                                      "app",
                                                                      [
                                                                        "app",
                                                                        [
                                                                          "c",
                                                                          "pow"
                                                                        ],
                                                                        [
                                                                          "b",
                                                                          0,
                                                                          "R"
                                                                        ]
                                                                      ],
                                                                      [
                                                                        "b",
                                                                        2,
                                                                        "R"
                                                                      ]
                                                                    ]
                                                                  ],
                                                                  [
                                                                    "app",
                                                                    [
                                                                      "b",
                                                                      3,
                                                                      [
                                                                        "->",
                                                                        [
                                                                          "->",
                                                                          "N",
                                                                          "R"
                                                                        ],
                                                                        "R"
                                                                      ]
                                                                    ],
                                                                    [
                                                                      "b",
                                                                      1,
                                                                      [
                                                                        "->",
                                                                        "N",
                                                                        "R"
                                                                      ]
                                                                    ]
                                                                  ]
                                                                ]
                                                              ]
                                                            ]
                                                          ]
                                                        ]
                                                      ]
                                                    ]
                                                  ]
                                                ]
                                              ]
                                            ],
                                            [
                                              "b",
                                              6,
                                              "N"
                                            ]
                                          ],
                                          [
                                            "b",
                                            4,
                                            [
                                              "->",
                                              [
                                                "->",
                                                "N",
                                                "R"
                                              ],
                                              "R"
                                            ]
                                          ]
                                        ],
                                        [
                                          "b",
                                          2,
                                          "R"
                                        ]
                                      ]
                                    ],
                                    [
                                      "logic",
                                      "true"
                                    ]
                                  ]
                                ],
                                [
                                  "app",
                                  [
                                    "app",
                                    [
                                      "logic",
                                      "and"
                                    ],
                                    [
                                      "app",
                                      [
                                        "app",
                                        [
                                          "logic",
                                          "eq",
                                          "o"
                                        ],
                                        [
                                          "app",
                                          [
                                            "app",
                                            [
                                              "app",
                                              [
                                                "lam",
                                                "N",
                                                [
                                                  "lam",
                                                  [
                                                    "->",
                                                    [
                                                      "->",
                                                      "N",
                                                      "R"
                                                    ],
                                                    "R"
                                                  ],
                                                  [
                                                    "lam",
                                                    [
                                                      "->",
                                                      [
                                                        "->",
                                                        "N",
                                                        "R"
                                                      ],
                                                      "R"
                                                    ],
                                                    [
                                                      "app",
                                                      [
                                                        "logic",
                                                        "all",
                                                        [
                                                          "->",
                                                          "N",
                                                          "R"
                                                        ]
                                                      ],
                                                      [
                                                        "lam",
                                                        [
                                                          "->",
                                                          "N",
                                                          "R"
                                                        ],
                                                        [
                                                          "app",
                                                          [
                                                            "app",
                                                            [
                                                              "logic",
                                                              "imp"
                                                            ],
                                                            [
                                                              "app",
                                                              [
                                                                "app",
                                                                [
                                                                  "lam",
                                                                  "N",
                                                                  [
                                                                    "lam",
                                                                    [
                                                                      "->",
                                                                      "N",
                                                                      "R"
                                                                    ],
                                                                    [
                                                                      "app",
                                                                      [
                                                                        "logic",
                                                                        "all",
                                                                        "N"
                                                                      ],
                                                                      [
                                                                        "lam",
                                                                        "N",
                                                                        [
                                                                          "app",
                                                                          [
                                                                            "app",
                                                                            [
                                                                              "logic",
                                                                              "imp"
                                                                            ],
                                                                            [
                                                                              "app",
                                                                              [
                                                                                "app",
                                                                                [
                                                                                  "logic",
                                                                                  "and"
                                                                                ],
                                                                                [
                                                                                  "app",
                                                                                  [
                                                                                    "app",
                                                                                    [
                                                                                      "c",
                                                                                      "leN"
                                                                                    ],
                                                                                    [
                                                                                      "c",
                                                                                      "oneN"
                                                                                    ]
                                                                                  ],
                                                                                  [
                                                                                    "b",
                                                                                    0,
                                                                                    "N"
                                                                                  ]
                                                                                ]
                                                                              ],
                                                                              [
                                                                                "app",
                                                                                [
                                                                                  "app",
                                                                                  [
                                                                                    "c",
                                                                                    "leN"
                                                                                  ],
                                                                                  [
                                                                                    "b",
                                                                                    0,
                                                                                    "N"
                                                                                  ]
                                                                                ],
                                                                                [
                                                                                  "b",
                                                                                  2,
                                                                                  "N"
                                                                                ]
                                                                              ]
                                                                            ]
                                                                          ],
                                                                          [
                                                                            "app",
                                                                            [
                                                                              "app",
                                                                              [
                                                                                "c",
                                                                                "le"
                                                                              ],
                                                                              [
                                                                                "c",
                                                                                "zero"
                                                                              ]
                                                                            ],
                                                                            [
                                                                              "app",
                                                                              [
                                                                                "b",
                                                                                1,
                                                                                [
                                                                                  "->",
                                                                                  "N",
                                                                                  "R"
                                                                                ]
                                                                              ],
                                                                              [
                                                                                "b",
                                                                                0,
                                                                                "N"
                                                                              ]
                                                                            ]
                                                                          ]
                                                                        ]
                                                                      ]
                                                                    ]
                                                                  ]
                                                                ],
                                                                [
                                                                  "b",
                                                                  3,
                                                                  "N"
                                                                ]
                                                              ],
                                                              [
                                                                "b",
                                                                0,
                                                                [
                                                                  "->",
                                                                  "N",
                                                                  "R"
                                                                ]
                                                              ]
                                                            ]
                                                          ],
                                                          [
                                                            "app",
                                                            [
                                                              "app",
                                                              [
                                                                "c",
                                                                "le"
                                                              ],
                                                              [
                                                                "app",
                                                                [
                                                                  "b",
                                                                  2,
                                                                  [
                                                                    "->",
                                                                    [
                                                                      "->",
                                                                      "N",
                                                                      "R"
                                                                    ],
                                                                    "R"
                                                                  ]
                                                                ],
                                                                [
                                                                  "b",
                                                                  0,
                                                                  [
                                                                    "->",
                                                                    "N",
                                                                    "R"
                                                                  ]
                                                                ]
                                                              ]
                                                            ],
                                                            [
                                                              "app",
                                                              [
                                                                "b",
                                                                1,
                                                                [
                                                                  "->",
                                                                  [
                                                                    "->",
                                                                    "N",
                                                                    "R"
                                                                  ],
                                                                  "R"
                                                                ]
                                                              ],
                                                              [
                                                                "b",
                                                                0,
                                                                [
                                                                  "->",
                                                                  "N",
                                                                  "R"
                                                                ]
                                                              ]
                                                            ]
                                                          ]
                                                        ]
                                                      ]
                                                    ]
                                                  ]
                                                ]
                                              ],
                                              [
                                                "b",
                                                6,
                                                "N"
                                              ]
                                            ],
                                            [
                                              "b",
                                              5,
                                              [
                                                "->",
                                                [
                                                  "->",
                                                  "N",
                                                  "R"
                                                ],
                                                "R"
                                              ]
                                            ]
                                          ],
                                          [
                                            "b",
                                            4,
                                            [
                                              "->",
                                              [
                                                "->",
                                                "N",
                                                "R"
                                              ],
                                              "R"
                                            ]
                                          ]
                                        ]
                                      ],
                                      [
                                        "logic",
                                        "true"
                                      ]
                                    ]
                                  ],
                                  [
                                    "app",
                                    [
                                      "app",
                                      [
                                        "logic",
                                        "and"
                                      ],
                                      [
                                        "app",
                                        [
                                          "app",
                                          [
                                            "logic",
                                            "eq",
                                            "o"
                                          ],
                                          [
                                            "app",
                                            [
                                              "app",
                                              [
                                                "lam",
                                                "N",
                                                [
                                                  "lam",
                                                  [
                                                    "->",
                                                    "N",
                                                    "R"
                                                  ],
                                                  [
                                                    "app",
                                                    [
                                                      "logic",
                                                      "all",
                                                      "N"
                                                    ],
                                                    [
                                                      "lam",
                                                      "N",
                                                      [
                                                        "app",
                                                        [
                                                          "app",
                                                          [
                                                            "logic",
                                                            "imp"
                                                          ],
                                                          [
                                                            "app",
                                                            [
                                                              "app",
                                                              [
                                                                "logic",
                                                                "and"
                                                              ],
                                                              [
                                                                "app",
                                                                [
                                                                  "app",
                                                                  [
                                                                    "c",
                                                                    "leN"
                                                                  ],
                                                                  [
                                                                    "c",
                                                                    "oneN"
                                                                  ]
                                                                ],
                                                                [
                                                                  "b",
                                                                  0,
                                                                  "N"
                                                                ]
                                                              ]
                                                            ],
                                                            [
                                                              "app",
                                                              [
                                                                "app",
                                                                [
                                                                  "c",
                                                                  "leN"
                                                                ],
                                                                [
                                                                  "b",
                                                                  0,
                                                                  "N"
                                                                ]
                                                              ],
                                                              [
                                                                "b",
                                                                2,
                                                                "N"
                                                              ]
                                                            ]
                                                          ]
                                                        ],
                                                        [
                                                          "app",
                                                          [
                                                            "app",
                                                            [
                                                              "c",
                                                              "le"
                                                            ],
                                                            [
                                                              "c",
                                                              "zero"
                                                            ]
                                                          ],
                                                          [
                                                            "app",
                                                            [
                                                              "b",
                                                              1,
                                                              [
                                                                "->",
                                                                "N",
                                                                "R"
                                                              ]
                                                            ],
                                                            [
                                                              "b",
                                                              0,
                                                              "N"
                                                            ]
                                                          ]
                                                        ]
                                                      ]
                                                    ]
                                                  ]
                                                ]
                                              ],
                                              [
                                                "b",
                                                6,
                                                "N"
                                              ]
                                            ],
                                            [
                                              "b",
                                              1,
                                              [
                                                "->",
                                                "N",
                                                "R"
                                              ]
                                            ]
                                          ]
                                        ],
                                        [
                                          "logic",
                                          "true"
                                        ]
                                      ]
                                    ],
                                    [
                                      "app",
                                      [
                                        "app",
                                        [
                                          "logic",
                                          "and"
                                        ],
                                        [
                                          "app",
                                          [
                                            "app",
                                            [
                                              "logic",
                                              "eq",
                                              "o"
                                            ],
                                            [
                                              "app",
                                              [
                                                "app",
                                                [
                                                  "c",
                                                  "lt"
                                                ],
                                                [
                                                  "c",
                                                  "zero"
                                                ]
                                              ],
                                              [
                                                "app",
                                                [
                                                  "b",
                                                  5,
                                                  [
                                                    "->",
                                                    [
                                                      "->",
                                                      "N",
                                                      "R"
                                                    ],
                                                    "R"
                                                  ]
                                                ],
                                                [
                                                  "b",
                                                  1,
                                                  [
                                                    "->",
                                                    "N",
                                                    "R"
                                                  ]
                                                ]
                                              ]
                                            ]
                                          ],
                                          [
                                            "logic",
                                            "true"
                                          ]
                                        ]
                                      ],
                                      [
                                        "app",
                                        [
                                          "app",
                                          [
                                            "logic",
                                            "and"
                                          ],
                                          [
                                            "app",
                                            [
                                              "app",
                                              [
                                                "logic",
                                                "eq",
                                                "o"
                                              ],
                                              [
                                                "app",
                                                [
                                                  "app",
                                                  [
                                                    "c",
                                                    "lt"
                                                  ],
                                                  [
                                                    "c",
                                                    "zero"
                                                  ]
                                                ],
                                                [
                                                  "app",
                                                  [
                                                    "b",
                                                    4,
                                                    [
                                                      "->",
                                                      [
                                                        "->",
                                                        "N",
                                                        "R"
                                                      ],
                                                      "R"
                                                    ]
                                                  ],
                                                  [
                                                    "b",
                                                    1,
                                                    [
                                                      "->",
                                                      "N",
                                                      "R"
                                                    ]
                                                  ]
                                                ]
                                              ]
                                            ],
                                            [
                                              "logic",
                                              "true"
                                            ]
                                          ]
                                        ],
                                        [
                                          "app",
                                          [
                                            "app",
                                            [
                                              "logic",
                                              "eq",
                                              "o"
                                            ],
                                            [
                                              "app",
                                              [
                                                "app",
                                                [
                                                  "c",
                                                  "lt"
                                                ],
                                                [
                                                  "c",
                                                  "zero"
                                                ]
                                              ],
                                              [
                                                "b",
                                                0,
                                                "R"
                                              ]
                                            ]
                                          ],
                                          [
                                            "logic",
                                            "true"
                                          ]
                                        ]
                                      ]
                                    ]
                                  ]
                                ]
                              ]
                            ]
                          ],
                          [
                            "app",
                            [
                              "app",
                              [
                                "logic",
                                "eq",
                                "o"
                              ],
                              [
                                "app",
                                [
                                  "app",
                                  [
                                    "c",
                                    "le"
                                  ],
                                  [
                                    "app",
                                    [
                                      "app",
                                      [
                                        "c",
                                        "pow"
                                      ],
                                      [
                                        "b",
                                        0,
                                        "R"
                                      ]
                                    ],
                                    [
                                      "app",
                                      [
                                        "app",
                                        [
                                          "c",
                                          "add"
                                        ],
                                        [
                                          "b",
                                          3,
                                          "R"
                                        ]
                                      ],
                                      [
                                        "app",
                                        [
                                          "c",
                                          "neg"
                                        ],
                                        [
                                          "b",
                                          2,
                                          "R"
                                        ]
                                      ]
                                    ]
                                  ]
                                ],
                                [
                                  "app",
                                  [
                                    "app",
                                    [
                                      "c",
                                      "mul"
                                    ],
                                    [
                                      "app",
                                      [
                                        "b",
                                        4,
                                        [
                                          "->",
                                          [
                                            "->",
                                            "N",
                                            "R"
                                          ],
                                          "R"
                                        ]
                                      ],
                                      [
                                        "b",
                                        1,
                                        [
                                          "->",
                                          "N",
                                          "R"
                                        ]
                                      ]
                                    ]
                                  ],
                                  [
                                    "app",
                                    [
                                      "c",
                                      "inv"
                                    ],
                                    [
                                      "app",
                                      [
                                        "b",
                                        5,
                                        [
                                          "->",
                                          [
                                            "->",
                                            "N",
                                            "R"
                                          ],
                                          "R"
                                        ]
                                      ],
                                      [
                                        "b",
                                        1,
                                        [
                                          "->",
                                          "N",
                                          "R"
                                        ]
                                      ]
                                    ]
                                  ]
                                ]
                              ]
                            ],
                            [
                              "logic",
                              "true"
                            ]
                          ]
                        ]
                      ]
                    ]
                  ]
                ]
              ]
            ]
          ]
        ]
      ],
      "status": "DEF"
    }
  ],
  "references": [],
  "imports": [],
  "members": [],
  "exports": [],
  "links": [],
  "lean": [],
  "construction": {
    "kind": "lam",
    "inputs": [
      {
        "position": "body",
        "ref": {
          "id": "obj:hlp1:expr:f9136e3809bda6ede0f85e07bc4a9c2c50992412576213f064e4190de76534eb",
          "version": "1",
          "anchor": "expression",
          "formalHash": "sha256:f720320cde915f320804c8138641044938ed499f4c04df39408625eae1646b18"
        }
      }
    ]
  }
}
````

# 语境表达 9e447d55a669 · lam

## 注释

固定环境中的带语境表达。继承绑定栈按最近绑定者在前；不同出现位置见 construction-registry.json。DEF 只登记表达，不宣称 o 型子项为真。

## 依据与边界

由原文或明确补充表达作透明展开及 α 规范化得到；不作 βη 约简。构造输入的次序、语境、类型、规范项及准确引用由共享编译器核对。原始位置经本包构造账本的 root、anchor、path 回溯。

## 参考

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，第 I 章；本包 source-items.json、coverage.json 与 construction-registry.json。
