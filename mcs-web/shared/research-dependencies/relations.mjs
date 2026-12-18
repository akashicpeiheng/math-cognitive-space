// Only these explicitly reviewed endpoints may add an exact occurrence to
// the typed replacement graph. Also check the trees, background and binding
// stack at runtime. In particular, writing compactness in a different form
// is not permission to rewrite CompactExhaustion(C) as a proposition.
export const occurrences = {
  'group:e': {'group:injective':'LBLA'},
  'group:mul': {'group:injective':'LBLFF RBBLLBFF RBBLRBFF'},
  atlas:{'smooth-manifold':'RRRL'},
  c1:{'second-first':'R'},
  c2:{'manifold-countability':'RLL RRLR RRRLR RRRRL','smooth-manifold':'RL'},
  continuous:{chart:'RL'},
  'local-euclidean':{'smooth-manifold':'RRL'},
  paracompact:{'compact-para':'R'},
  'sigma-compact':{'compact-sigma':'R','manifold-countability':'RLR RRLL'},
  t1:{'compact-hausdorff-normal':'RR','four-three':'LR RR','para-hausdorff-normal':'RR','three-two':'LR','two-one':'R'},
  t2:{'smooth-manifold':'L','three-two':'R'},
  t3:{'four-three':'R'},
  t4:{'compact-hausdorff-normal':'R','para-hausdorff-normal':'R'},
};

// These are uses of a relation, not additional proofs of its target. Both
// endpoints and all joint premises remain pinned even when a use is narrower.
const invariant = {
  c1:'取含 x 的局部基成员的像。逆向拉回任意邻域验证加细，双射保持点和可数性。',
  c2:'把可数基送到像空间。像开且每个开集的逆像都是基成员的并。',
  compact:'把目标开覆盖拉回。选有限子覆盖后，由满射性推回同一批指标。',
  connected:'若像有非空真开闭子集，逆像也非空、真且开闭。',
  paracompact:'先拉回开覆盖，取局部有限开加细。把加细和见证邻域都送回，双射保持相交关系。',
  'sigma-compact':'把每一紧块送到像。逆像开覆盖给出像的紧性，满射给出覆盖，指标仍可数。',
  t1:'单点在双射下仍是单点。利用逆映射连续将闭单点送成闭集。',
  t2:'把异点拉回，再把分离它们的不交开邻域送到像。',
  t3:'把点和闭集拉回，分离后推送开集，并传递闭单点条件。',
  t4:'把两不交闭集拉回，分离后推送不交开集，并传递闭单点条件。',
};
const exterior = {
  gradient:['gradient.coordinates gradient.exists gradient.unique exterior.function forms.zero metric.bilinear metric.symmetric metric.positive',
    '用同一内积升降指标。将 df 的各偏导系数与标准梯度的各坐标配对。'],
  curl:['curl exterior.wedge forms.alternating metric.bilinear metric.symmetric metric.positive hodge.star',
    '在定向欧氏三维中先降指标，取一形式的外微分，再用 ★₂₁ 和升指标还原旋度。'],
  divergence:['divergence exterior.wedge forms.alternating metric.bilinear metric.symmetric metric.positive hodge.star',
    '对 F♭ 取星得到通量形式。取外微分后用最高次的星读取 Σ∂ᵢFᵢ。'],
};
export const relationUses = {
  ...Object.fromEntries(Object.entries(invariant).map(([target,text])=>['invariant-'+target,['homeomorphism '+target,text]])),
  ...Object.fromEntries(Object.entries(exterior).flatMap(([name,info])=>[['apply-exterior-'+name,info],['realize-'+name,info]])),
  ...Object.fromEntries(['c1','connected','paracompact','sigma-compact','t1','top-manifold'].map(name=>
    ['scale-'+name+'-topology',[name+' topology','忘去附加性质，复核保留的载体和开集族仍满足目标拓扑公理。']])),
  'apply-atlas-smooth-atlas':['atlas smooth-atlas.smooth','保持覆盖图族，逐对检查重叠域上的两个过渡方向。'],
  'apply-atlas-smooth-manifold':['atlas top-manifold smooth-manifold.cover smooth-manifold.smooth','先核对拓扑流形的三项条件，再对覆盖图册检查相容性并取极大化。'],
  'apply-chart-partial':['chart partial','先把函数与逆图复合，再在欧氏开像内沿坐标轴作差商。'],
  'apply-directional-gradient':['directional.limit gradient.represent gradient.unique gradient.exists direction-frechet.result','在可微假设下沿各方向读取同一个 df，用内积找唯一代表。'],
  'apply-exterior-cartan':['exterior.wedge cartan.result','把 d 与内乘按两种顺序复合相加，对照流拉回导数。'],
  'apply-exterior-curl-grad':['exterior.function exterior.wedge curl-grad.zero hodge.star','另一路径把梯度降指标得到 df，对局部 C² 函数用混合偏导交换得 d(df) = 0，再取星。'],
  'apply-exterior-div-curl':['exterior.wedge div-curl.zero hodge.star','另一路径在定向欧氏三维用 ★★ = 1，再以局部 C² 场的 d(dF♭) = 0 消去通量微分。'],
  'apply-gradient-divergence':['gradient.coordinates divergence.sum formal-adjoint.identity','在紧支撑条件下把对 f 的各坐标微分移到场分量，积分时产生负号。'],
  'apply-homeomorphism-top-manifold':['homeomorphism top-manifold','传递分离性与可数基，再将局部同胚和给定同胚的逆映射复合。'],
  'apply-lie-tensor-field':['lie.tensor lie.rate tensor-field.smooth','在流的共同定义域将张量场拉回到固定点后求导。'],
  'apply-paracompact-smooth-manifold':['paracompact smooth-manifold.separate smooth-manifold.smooth','借助从属光滑单位分解定理粘合局部构造，仿紧性用于取局部有限加细。'],
  'apply-partial-curl':['partial.limit curl','按三对交叉偏导及约定的符号组装分量。'],
  'apply-partial-divergence':['partial.limit divergence.sum','只取导数矩阵的对角项求和。'],
  'linear-dual':['tangent.linear tangent.product cotangent.dual tangent-dual.identity','在同一点对切向量取实线性泛函。'],
  'scalar-lie-restriction':['directional.limit lie.scalar lie.rate vector-field.point flow.initial flow.velocity lie-scalar.result','限制到标量拉回，沿过 p 的流曲线求导，用初速度读出方向微分。'],
  'scale-c2-c1':['c2 c1 second-first.result','从一份全局基取出含给定点的成员。'],
  'scale-chart-homeomorphism':['chart homeomorphism','保留图的开域和像上的同胚，无须假定整个空间同胚欧氏开集。'],
  'scale-compact-paracompact':['compact paracompact compact-para.result','有限子覆盖本身是局部有限的开加细。'],
  'scale-compact-sigma-compact':['compact sigma-compact compact-sigma.result','整个空间作为唯一的紧块。'],
  'scale-forms-tensor-field':['forms tensor-field','在同一基点忘去交替限制，保留协变型别与截面光滑性。'],
  'scale-partial-directional':['partial.limit directional.limit','把方向取成坐标向量 eᵢ，在相同存在性假设下对照两个差商。'],
  'scale-smooth-manifold-top-manifold':['smooth-manifold top-manifold','忘掉光滑图册，保留分离性、可数基与局部欧氏结构。'],
  'scale-t2-t1':['t2 t1 two-one.result','对避开指定点的开集取并。'],
  'scale-t3-t2':['t3 t2 three-two.result','以闭单点作为正则性中的闭集。'],
  'scale-t4-t3':['t4 t3 four-three.regular four-three.keep','把一个闭集取为闭单点，同时保留 T₁。'],
  'scale-top-manifold-c1':['top-manifold.count top-manifold.base c1 second-first.result','仅用底空间的可数基得到逐点的可数邻域基。'],
  'scale-top-manifold-c2':['top-manifold.count top-manifold.base c2','直接取定义中的第二可数条件。'],
  'scale-top-manifold-paracompact':['top-manifold paracompact manifold-countability.paraFromSecond','用局部紧性与第二可数性构造局部有限开加细。'],
  'scale-top-manifold-sigma-compact':['top-manifold sigma-compact manifold-countability.sigma','用至多可数个相对紧坐标球覆盖后取紧块。'],
  'scale-top-manifold-t2':['top-manifold.separate t2','直接取定义中的 Hausdorff 条件。'],
  'scale-top-manifold-t4':['top-manifold t4 manifold-countability.paraFromSecond para-hausdorff-normal.normal para-hausdorff-normal.one','先取得仿紧性，再合用 Hausdorff 条件得到正规及闭单点。'],
};
