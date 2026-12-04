````mcs-node
{
  "schema": "mcs-node/1",
  "id": "learn:hlp1:notation",
  "version": "1",
  "title": "省略记号时，哪些信息必须留在背景中",
  "goals": [
    "把原书的省略式还原为带索引和定义域的表达",
    "区分列、集合与函数的角色"
  ],
  "objects": [
    {
      "id": "obj:hlp1:def-dot",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:e79b650a4e7b6346c2f84922dba4ab8e3cd988bcb0a3f84bbe0183ed8e002838"
    },
    {
      "id": "obj:hlp1:example-notation",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:f08e9c7cad257874bfb9717c67cfee8e2778d2fbd7748611db6de6a635d0b8b2"
    },
    {
      "id": "obj:hlp1:def-pair",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:7236779c9b63205eca2023657f0dd03b07825edc2f40007e94d1ea4620d980c4"
    },
    {
      "id": "obj:hlp1:base-sum",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:1a77f58b42e2537b086eb64d897101db31cd343bf8eda30f897f7f1d4c38ce48"
    },
    {
      "id": "obj:hlp1:base-series",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:e98170dfe27938e0887b284e091c33df5657c1503d9927704e02eee104b48cca"
    },
    {
      "id": "obj:hlp1:base-seriesZ",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:ebc596b8458d6765be09b55dcfd57423453bb43732647102dc107c292a4d37a2"
    },
    {
      "id": "obj:hlp1:base-integral",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:e8722777cf1ff70cf1de4ad250c239f825a9bf765048685bf32fa8a51edc6388"
    }
  ],
  "prerequisites": []
}
````

# 省略记号时，哪些信息必须留在背景中

<!-- mcs-section:identity -->
## 对象与任务

同一结构反复出现时，写出所有下标会遮住结构。§1.2 的做法是把它们移到上下文中。读者需要能随时把这些信息取回来。

<!-- mcs-section:context -->
## 背景与约定

**DEF。** 原书的 $(a)$ 是一列变量的简记，不是自动忽略顺序、重数的集合。$(a)$、$(b)$ 是不同组。$\sum ab$ 表示对同一索引逐项乘积求和，不是把两组数任意配对，也不是 $(\sum a)(\sum b)$。

<!-- mcs-section:formal -->
## 精确内容

**DEF。** 原书 (1.2.1)

$$
(\sum ab)^2\le\sum a^2\sum b^2
$$

可以代表有限求和，也可以代表单边或双边级数，具体取决于所在章节的约定。每次阅读至少恢复四项：索引域、变量取值域、求和的意义、使表达有意义的条件。公式字符串相同不使数学对象身份相同。

同样，(1.2.2)

$$
(\int fg\,dx)^2\le\int f^2\,dx\int g^2\,dx
$$

需要恢复积分域、积分理论及函数类别。这里的自变量 $x$ 是实变量，可以取负值；“正不等式”对函数值的要求与自变量的符号无关。

在形式端，本包保留 `sum(n)(a)`、`series(a)`、`seriesZ(a)` 与 `integral(D)(f)` 的区别；有限求和的乘积用 `lam i:N. mul(a(i))(b(i))` 表示。绑定变量的作用域不能靠正文补写。这也解释了为何完整子表达式登记必须保留继承语境：单独拿出 $a(i)b(i)$，必须知道 $a,b,i$ 各自的类型及谁绑定了它们。

**ILLUSTRATION。** $a=(1,2)$、$b=(3,4)$ 时，逐项乘积的和是 $11$，两个和的积是 $21$。这个算例只帮助辨认记号，不证明任何一般不等式。

<!-- mcs-section:evidence -->
## 依据与边界

**DEF / REF：** 记号解释直接对应 §1.2，p.2；有限算例是编辑补充。不同载体的转换关系必须另有条件及论证。三种求和运算分别保留其背景与身份。

回看：如果只看到 $\sum a$，还有哪些信息必须查上下文？把它存成知识节点时，这些信息应该放在哪里？

## 参考文献

- Hardy, Littlewood, Pólya, *Inequalities*, 1934，§1.2，p.2；式 (1.2.1)–(1.2.2)。本地 PDF p.16。
