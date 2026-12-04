````mcs-node
{
  "schema": "mcs-node/1",
  "id": "learn:hlp1:three-forms",
  "version": "1",
  "title": "一个比较问题的三种载体：有限和、级数与积分",
  "goals": [
    "区分三种 Cauchy 不等式的定义域与良定义条件",
    "复现有限实数情形的代数证明",
    "解释为什么更换求和载体需要额外条件"
  ],
  "objects": [
    {
      "id": "obj:hlp1:finite-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:50b2d38970ba6ed67e71b4e4cc012f7123138ecdd8a21b508b72ed92d083d3af"
    },
    {
      "id": "obj:hlp1:series-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:c65c868cbf2c17a8871d70874d7bfc469ac13732bb62fe80c7522aa70fd13d05"
    },
    {
      "id": "obj:hlp1:bilateral-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:7a43a608bd3b1969a5a8a0579689394ee6bcc8660dea9f06a32cd034050837ff"
    },
    {
      "id": "obj:hlp1:integral-cauchy",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:62719662d52bd35c2582cf724d70e07796e8065a0bbc04f5d34b7eb013537042"
    },
    {
      "id": "obj:hlp1:proof-square-nonnegative",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:5d0de3fa5ed9762fe7382465d45978296f01e0e3fd5260f22757f64bbd12d20b"
    },
    {
      "id": "obj:hlp1:proof-quadratic-identity",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:607e378d301e87c3b9e2c63ce9846b77d8d0677e0cc3d97aadb32d0466a70561"
    },
    {
      "id": "obj:hlp1:proof-zero-square-sum",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:19a3bcca9185ede100a38df5218c400b160883cc8e1028a4acd485a71cd4c444"
    },
    {
      "id": "obj:hlp1:proof-optimal-t",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:30f3fd9881e7502ae2da9de98def89626b484e15d064baef10d22de1c501cf83"
    },
    {
      "id": "obj:hlp1:proof-residual",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:b28c46f59f1d413b5ae9605546d4a9a6dedcfd86bef240baf6f1c0741a3c6b81"
    },
    {
      "id": "obj:hlp1:cauchy-equality",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:8933931b82c0421095c3d58e79f723bf71fbbd2fe49901b005899de4663b5038"
    },
    {
      "id": "obj:hlp1:nul-b-equality",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:259a8adb55d54c4aa9fffd7a393391ad9c6b47cba2a870b4f0be7ff9932be763"
    },
    {
      "id": "obj:hlp1:product-absolute-bound",
      "version": "1",
      "anchor": "$",
      "formalHash": "sha256:6329be3917c2a709ebde451e2a70894f2fa283455651a98aac7a39e3529532ac"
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

# 一个比较问题的三种载体：有限和、级数与积分

<!-- mcs-section:identity -->
## 对象与任务

把两列数逐项相乘再相加，结果会不会大到失去控制？Cauchy 不等式用两列数各自的平方总量控制这个混合量。第 I 章用它作贯穿样本：外形相似的公式，放在有限和、无穷级数与积分上，究竟哪些结构不变，哪些条件必须重写？

本篇对应 §1.1，书内 pp.1–2。证明与有限值分析条件是明确标记的编辑补充；第 I 章本身主要展示公式。

<!-- mcs-section:context -->
## 背景与约定

必备是实数运算、非负平方与有限求和。级数段另需收敛，积分段另需 Lebesgue 可测性与可积性。后两项作为背景引用，不假装已由有限代数自动建立。

**DEF。** 有限列写成 $a_1,\ldots,a_n$、$b_1,\ldots,b_n$，$n\ge1$。形式记录用 $a,b:\mathbb N\to\mathbb R$ 表示，只有前 $n$ 项进入求和；这是参数表示，不要求尾项为零。机器公式还覆盖空和 $n=0$，该项是补充。

<!-- mcs-section:formal -->
## 精确内容

**PROOF。** 原书 (1.1.1) 与 (1.1.2) 是同一有限不等式的展开式与求和式：

$$
\left(\sum_{i=1}^n a_i b_i\right)^2
\le \left(\sum_{i=1}^n a_i^2\right)
       \left(\sum_{i=1}^n b_i^2\right).
$$

这里 $a_i,b_i$ 可以为负；不是必须先假设非负才成立。

证明概括：先把一个平方和写成关于辅助数 $t$ 的二次式，再选使它最小的 $t$。

记 $A=\sum a_i^2$、$B=\sum b_i^2$、$C=\sum a_i b_i$。若 $B=0$，每个 $b_i=0$，故 $C=0$。若 $B>0$，对任意实数 $t$，

$$
0\le\sum_i(a_i-tb_i)^2=A-2tC+t^2B.
$$

取 $t=C/B$，得到 $0\le A-C^2/B$，即 $C^2\le AB$。此证明同时说明：当 $b$ 非零时，等号当且仅当所有 $a_i=(C/B)b_i$；当 $b=0$ 时任意 $a$ 都取等号。完整等号刻画是本篇补充；非零第二列的声明与零列分支分别登记。

**REF + 条件补全。** 原书 (1.1.5) 的有限值版本为：若 $\sum a_i^2$ 与 $\sum b_i^2$ 有限，则 $\sum a_i b_i$ 绝对收敛，且同一不等式成立。绝对收敛可由

$$
2|a_i b_i|\le a_i^2+b_i^2
$$

逐项求和得到；再对有限不等式取极限。整数索引 $i\in\mathbb Z$ 的版本采用绝对可和族，不将条件收敛的对称主值混作同一个对象。

**REF + 条件补全。** 原书 (1.1.6) 的标准有限值版本为：在有限或无限区间 $I$ 上，若实可测函数 $f,g\in L^2(I)$，则 $fg\in L^1(I)$，并且

$$
\left(\int_I fg\,dx\right)^2
\le\left(\int_I f^2\,dx\right)
     \left(\int_I g^2\,dx\right).
$$

本包的形式声明使用可测域谓词 $D$，并显式列出 $f^2,g^2,fg$ 可积。它准确保留积分式，采用比常见陈述更直接的良定义条件；L² 条件推出这些前提的桥接尚无机器证明。将区间推广为实直线任意可测子集属于补充。

三种载体的联系是“混合量由两个平方量控制”，不是省略收敛与可积条件的许可。积分端点可以无限，不等于被积函数允许不加条件地取无穷值。

<!-- mcs-section:evidence -->
## 依据与边界

- **PROOF：** 上面的有限实数证明为完整纸笔论证；未作 Lean 认证。
- **REF：** 级数与积分形式来自原书导言；本篇只采用明确补全的有限值条件。原书后续对无穷值与异常情形的完整约定未纳入。
- **NOT-CLAIMED：** 三种公式已在活动本体正式入库、完整等号条件已机器核验、一般内积空间版已形式化。

回看：证明中为什么必须先处理 $B=0$？如果只保留“取 $t=C/B$”，漏掉的不是文风细节，而是整个分支。

## 参考文献

- G. H. Hardy, J. E. Littlewood, G. Pólya, *Inequalities*, Cambridge University Press, 1934，§1.1，pp.1–2；式 (1.1.1)–(1.1.6)。本地 PDF pp.15–16。
