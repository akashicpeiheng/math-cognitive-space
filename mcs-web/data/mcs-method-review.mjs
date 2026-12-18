// Public D annotations. Line numbers are one-based in trimmed, LF-normalized Markdown.
// Re-read the source before changing a pin. Never refresh hashes automatically.
export const reviewed = [
  {"methods":["bg:misc:counterexample-method","study:counterexample","limit:method-constant-test","study:special-case","rudin:method-epsilon-estimate"],"target":"limit:constant-seq","version":"1","bodyHash":"c23e1a835e0155567c082eb7b08b9d2abf019afa148993c844f64b0ed1c02c8b","line":5,"needle":"取 N=1","role":"用误差恒为零的常值序列，对每个精度取同一个起点，排除收敛时不能取到极限的猜想。"},
  {"methods":["bg:misc:counterexample-method","study:counterexample","study:intuition"],"target":"tensor:non-tensor-gamma","version":"1","bodyHash":"da72279d0d6aa4177f170624d1c707c5cc7261f75c3516a274b1554441627993","line":3,"needle":"反例计算","role":"换坐标后出现非齐次项，与张量变换律冲突。指标的外形不足以判定张量性。"},
  {"methods":["bg:misc:counterexample-method","study:counterexample","group:method-counterexample"],"target":"group:noncomm","version":"1","bodyHash":"1535dfd8cf355f975a190533c178e908625a010f43c5ab312af3b3e559df9d6d","line":3,"needle":"按右侧先作用","role":"固定复合顺序，比较两个置换乘积在同一点的像，反驳所有群都交换。"},
  {"methods":["limit:method-constant-test","study:counterexample"],"target":"limit:no-never-equal","version":"1","bodyHash":"6185fd660460401d44b434270027f879c6b0fcd4f54634bbaae565a06ed28ad1","line":5,"needle":"取常值序列","role":"用第一项就等于极限的收敛序列给出存在见证。"},
  {"methods":["study:intuition"],"target":"limit:no-never-equal","version":"1","bodyHash":"6185fd660460401d44b434270027f879c6b0fcd4f54634bbaae565a06ed28ad1","line":7,"needle":"任意接近","role":"把任意接近和始终不同分开，检查直观图像多加了哪个条件。"},
  {"methods":["study:counterexample","study:intuition","limit:method-constant-test"],"target":"limit:pattern-never-equal","version":"1","bodyHash":"023faae85452c2cce4bfc47b5e2f28ed4b3093c6aadadb615d726ae10d11922e","line":5,"needle":"**反例。","role":"用每项等于极限的序列检验收敛意象。"},
  {"methods":["study:intuition"],"target":"manifold:pattern-one-direction","version":"1","bodyHash":"983db91fe0e7ec4d588a61e359622d648443f3b7736db61e1a62796156e71f80","line":5,"needle":"**修正。","role":"从有序图对的量词发现单向检查漏掉了逆映射。"},
  {"methods":["limit:method-neighborhood-estimate","rudin:method-epsilon-estimate"],"target":"limit:bridge","version":"1","bodyHash":"08c46830312341cc3dabdf82a69d54a97585aa72a0f69627536f344906bb75c2","line":3,"needle":"序列最终落入","role":"先用目标精度确定邻域，再控制整段尾序列的像。"},
  {"methods":["manifold:method-regularity"],"target":"manifold:example-h","version":"1","bodyHash":"af7b69e244998d6b63dc4171dc0b0e8202f867bd09bba3d4e5d843ce93a5b2f8","line":3,"needle":"严格递增","role":"分别验证过渡函数和逆函数的一阶导数连续。"},
  {"methods":["study:counterexample"],"target":"manifold:example-h","version":"1","bodyHash":"af7b69e244998d6b63dc4171dc0b0e8202f867bd09bba3d4e5d843ce93a5b2f8","line":5,"needle":"失败见证","role":"比较原点两侧的二阶导数，分离一阶和二阶正则性。"},
  {"methods":["study:counterexample"],"target":"tensor:pattern-index-array","version":"1","bodyHash":"9c7587d0fae286f7329b8a5bb5a313931fcae946c46d05b397a37eb9d8f94144","line":5,"needle":"最方便的反例","role":"用克氏符的非齐次项检验以指标外形识别张量的规则。"},
  {"methods":["group:method-abstract","study:special-case","study:motivation-tracing"],"target":"group:group-concept","version":"1","bodyHash":"2f1a300a9b41b5b5872abd3941ce5e0905ce66929eb820b098ce5a500aa01fdd","line":5,"needle":"给几何对称","role":"从对称、置换和模运算提取共同的运算公理。"},
  {"methods":["group:method-abstract"],"target":"group:perm","version":"1","bodyHash":"0d573937a44ac3f501ea2a1aeed09339a12f18dc5d68ecff23b31de370bdd1b3","line":3,"needle":"恒等映射是单位","role":"从双射复合中逐项识别结合律、单位和逆。"},
  {"methods":["study:intuition"],"target":"group:units5","version":"1","bodyHash":"1c32561a1d173279b6dc5b13c68e9318bd51648893596ad2fcd3e20d8fad43ee","line":5,"needle":"偶然特征","role":"把特定乘法的交换性和群公理区分开。"},
  {"methods":["dg:method-inverse-check"],"target":"dg:implicit-function-theorem","version":"1","bodyHash":"831a2f689cf213d2590f275e2df3093169d260bc1f592d96c385d22cdf865200","line":157,"needle":"**构造法**","role":"对保留第一分量的辅助映射应用局部反演，再解出另一分量。"},
  {"methods":["liang:method-index-balance"],"target":"liang:ricci-einstein","version":"1","bodyHash":"a655a67d05243446a2f41a50d9509ad398aa5c74cd0a321907f60983e6bbd20a","line":5,"needle":"R_{ac} =","role":"先缩并曲率张量，再用逆度规收缩得到标量曲率。"},
  {"methods":["liang:method-symmetry-conservation","study:invariant"],"target":"liang:schwarzschild-geodesics","version":"1","bodyHash":"3faef35d56f0b58be4da76dd27db35d1b9965bd1822c1c5c95f1326a15b07a07","line":5,"needle":"两个 Killing 场给出","role":"由两个对称方向得到能量和角动量，简化测地线方程。"},
  {"methods":["jiang:method-elimination","jiang:method-reduce-to-normal-form"],"target":"jiang:matrix-rank","version":"1","bodyHash":"2b6ea4d3ef9dcf7064b0fb3fd4e6277425f84acf4a333283df834a0fb44b9156","line":130,"needle":"一边用行变换","role":"用初等行变换消成阶梯形，借主元列同时读出行秩和列秩。"},
  {"methods":["tensor:method-invariant","study:invariant"],"target":"jiang:matrix-rank","version":"1","bodyHash":"2b6ea4d3ef9dcf7064b0fb3fd4e6277425f84acf4a333283df834a0fb44b9156","line":134,"needle":"每步行变换是左乘","role":"可逆左乘保持行空间，把阶梯形上算出的维数带回原矩阵。"},
  {"methods":["bg:misc:counterexample-method","study:counterexample"],"target":"jiang:matrix-rank","version":"1","bodyHash":"2b6ea4d3ef9dcf7064b0fb3fd4e6277425f84acf4a333283df834a0fb44b9156","line":166,"needle":"右乘零矩阵","role":"把单位矩阵乘以零矩阵，检验去掉可逆条件后的结论。"},
  {"methods":["study:motivation-tracing"],"target":"jiang:matrix-rank","version":"1","bodyHash":"2b6ea4d3ef9dcf7064b0fb3fd4e6277425f84acf4a333283df834a0fb44b9156","line":30,"needle":"哪些性质是它自己的","role":"从不同阶梯形里哪些读数可靠的问题引出秩。"},
  {"methods":["jiang:method-elimination"],"target":"jiang:solution-structure","version":"1","bodyHash":"63b123fbfc161df4a94a9741cddf305a9b766b4f8187acaa9af26fc17b8bb058","line":137,"needle":"主元未知量共","role":"化简后逐一给自由变量赋值，回代求齐次解空间的一组基。"},
  {"methods":["jiang:method-elimination"],"target":"jiang:solution-structure","version":"1","bodyHash":"63b123fbfc161df4a94a9741cddf305a9b766b4f8187acaa9af26fc17b8bb058","line":147,"needle":"行变换后主元落在","role":"确定自由变量，再回代得到非齐次方程的参数解。"},
  {"methods":["study:invariant","tensor:method-invariant"],"target":"jiang:method-elimination","version":"2","bodyHash":"22c0e9606b7c4b4ff4070733a94b1950721458cf5a2c71cae2a1465fa5404096","line":35,"needle":"每步保持原解集","role":"用解集不变解释为什么可以在化简后的方程组中回代。"},
  {"methods":["jiang:method-reduce-to-normal-form"],"target":"jiang:positive-definite","version":"1","bodyHash":"078e175dc6e8667b0563a00404ead7a99918248f3d0742ddd6bfd859192d8e15","line":132,"needle":"四条等价的连接","role":"用合同对角化把正定性转为对角项的符号条件。"},
  {"methods":["jiang:method-completing-square","newvault:linear-substitution","jiang:method-reduce-to-normal-form","study:invariant"],"target":"jiang:quadratic-normal-form","version":"1","bodyHash":"2238d3ee8efd36643400de2086263f271291d807da05e4cce80dc5bd5e4f3e8a","line":132,"needle":"用逐步配方","role":"逐次换元配掉交叉项，再用正定子空间的最大维数刻画与换元无关的正惯性指数。"},
  {"methods":["jiang:method-euclidean-algorithm"],"target":"jiang:gcd-polynomial","version":"1","bodyHash":"ada948eb9972390f8d3cacc9ed9c44e411f853a1f944b226678c774c41fce863","line":131,"needle":"辗转相除的余式次数","role":"沿余式链求最大公因式，再回代得到 Bézout 系数。"},
  {"methods":["jiang:method-euclidean-algorithm"],"target":"jiang:chinese-remainder","version":"1","bodyHash":"fe817bb11cff3313f6bf2f0b339ebce63716de433756de9fac685ba6e232d73e","line":113,"needle":"跑一次扩展欧几里得","role":"构造各分量的同余选择元时，调用扩展欧几里得算法求逆。"},
  {"methods":["axler:method-gram-schmidt","newvault:orthogonalization"],"target":"jiang:orthogonalization","version":"1","bodyHash":"f81a2cb94e3ebc253a94518dad8555b19c41da682c300ddc584eb9bf4c45575a","line":48,"needle":"所有**已得正交向量","role":"依次减去已有方向上的投影，保留新方向。"},
  {"methods":["manifold:method-regularity"],"target":"top:example-sphere-charts","version":"1","bodyHash":"c62b4ca11d6bb41d2d86756bab45e74ca39aa6b674fe87d9de5a55726e40e4d8","line":15,"needle":"光滑且自逆","role":"通过反演的自逆性同时检查两个方向的过渡正则性。"},
  {"methods":["manifold:method-cover-by-charts"],"target":"top:example-sphere-charts","version":"1","bodyHash":"c62b4ca11d6bb41d2d86756bab45e74ca39aa6b674fe87d9de5a55726e40e4d8","line":9,"needle":"**覆盖**","role":"用两张去极点的卡覆盖球面，在各自定义域内核验坐标。"},
  {"methods":["top:method-local-to-global"],"target":"gt:riemannian-metric","version":"1","bodyHash":"aaf2222639723021614b36f39897587126eff14087702c93bd527c64f99fb01a","line":177,"needle":"拼成整体度量","role":"用从属单位分解加权局部度量，使它们拼成整体度量。"},
  {"methods":["top:method-cover-check"],"target":"top:claim-compact-paracompact","version":"1","bodyHash":"60fddf4b4dc5658732cbf21f84fbccd8090134a386454cda18cc45025d5c7f27","line":3,"needle":"目标：任意开覆盖","role":"从任意开覆盖选有限子覆盖，用有限性获得局部有限性。"},
  {"methods":["study:counterexample"],"target":"top:claim-a2-a1","version":"1","bodyHash":"9cf7c24dc1effc48dc12a289131dc5a91203c7c07eff6a43dd6e10743e8a25cc","line":10,"needle":"想反推","role":"用 Sorgenfrey 直线分离两个可数公理。"},
  {"methods":["study:invariant"],"target":"jiang:elementary-row-operations","version":"2","bodyHash":"413a6f55abd80465fb66b14827cdaf44a63cc374f4faaf35bd7b178d4e872b36","line":44,"needle":"两次包含给出相等","role":"借逆行变换证明原解集和新解集互相包含。"},
];

// Checked against the method library by the exploration tests.
export const learningMethods = [
  {
    "id": "study:introspection",
    "title": "内省",
    "en": "Introspection",
    "links": []
  },
  {
    "id": "study:cognitive-notes",
    "title": "认知发展笔记",
    "en": "The cognitive-development notebook",
    "links": []
  },
  {
    "id": "study:counterexample",
    "title": "构造反例",
    "en": "Constructing counterexamples",
    "links": [
      "tensor:non-tensor-gamma",
      "limit:pattern-never-equal"
    ]
  },
  {
    "id": "study:special-case",
    "title": "从特例切入",
    "en": "Enter from a special case",
    "links": []
  },
  {
    "id": "study:invariant",
    "title": "找不变量",
    "en": "Find the invariants",
    "links": [
      "tensor:method-invariant"
    ]
  },
  {
    "id": "study:reverse-analysis",
    "title": "逆向分析",
    "en": "Working backwards",
    "links": [
      "limit:proof-eval-constant"
    ]
  },
  {
    "id": "study:intuition",
    "title": "直觉的建立与失效",
    "en": "How intuition is built, and how it fails",
    "links": [
      "limit:pattern-never-equal",
      "manifold:pattern-one-direction"
    ]
  },
  {
    "id": "study:not-obvious",
    "title": "不轻易诉诸「显然」",
    "en": "Do not appeal to “obvious” too readily",
    "links": []
  },
  {
    "id": "study:motivation-tracing",
    "title": "独立的动机溯源练习",
    "en": "An independent motivation-tracing exercise",
    "links": []
  },
  {
    "id": "study:stage-connections",
    "title": "次阶段的应用 ≠ 本阶段的特定联系",
    "en": "An application at the next stage ≠ the specific link at this stage",
    "links": [
      "tensor:non-tensor-gamma",
      "tensor:method-invariant"
    ]
  }
];
