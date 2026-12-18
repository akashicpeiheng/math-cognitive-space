import {c,s,a,r} from './records.mjs';

// Keep topology as data (the family Open) distinct from each closure law.
// For instance the final union in T₂ ⇒ T₁ needs arbitrary unions. It does
// not need the finite-intersection axiom.
export const spaces = {
  topology:[
    c('open','LF','在同一载体 X 上指定开集族 Open。'),
    c('empty','L','空集是开集。','.open'),
    c('space','RL','全空间是开集。','.open'),
    c('intersect','RRL','任意两个开集的交仍开。迭代可得非空有限交封闭。','.open'),
    c('union','RRR','对任意开集族取并，结果仍开。','.open'),
  ],
  continuous:[
    c('target','$','取目标拓扑的任意开集 V。','topology.open'),
    c('pullback','$','在源拓扑中检查逆像 f⁻¹(V) 为开集。','.target topology.open'),
  ],
  homeomorphism:[
    c('forward','L','对正向映射 f 检查开集的逆像。','continuous.pullback'),
    c('bijective','RL','f 是双射，使逆映射有定义。'),
    c('inverse','RR','交换源空间与目标空间，对 f⁻¹ 再检验连续性。','.bijective continuous.pullback'),
  ],
  connected:[
    c('both','BL','取开闭子集 U，要求 U 及其补集均开。','topology.open'),
    c('nonempty','BRL','排除空集 U = ∅。'),
    c('whole','BRR','每个非空开闭子集 U 等于 X。','.both .nonempty'),
  ],
  c1:[
    c('point','$','对任意点 x 单独选择邻域族 Bₓ。'),
    c('count','BBL','Bₓ 至多可数。','.point'),
    c('open','BBR','Bₓ 的成员是含 x 的开集。','.point topology.open'),
    c('refine','BBR','每个含 x 的开集都包含 Bₓ 中某个成员。','.open'),
  ],
  c2:[
    c('single','$','选一份适用于整个空间的基 B。'),
    c('count','BL','这同一份 B 至多可数。','.single'),
    c('open','BR','B 的成员均为开集。','.single topology.open'),
    c('refine','BR','每个开集都是 B 的某些成员的并。','.open'),
  ],
  t1:[
    c('point','$','任取 y ∈ X，形成单点集 {y}。'),
    c('closed','$','要求每个 {y} 闭，即 X ∖ {y} 开。','.point topology.open'),
  ],
  t2:[
    c('distinct','BBL','任取 x ≠ y。'),
    c('near','BBR','分别取包含 x 和 y 的开邻域 U、V。','.distinct topology.open'),
    c('apart','BBR','要求 U ∩ V = ∅。','.near'),
  ],
  t3:[
    c('point','L','给定闭集 F 和不在 F 中的点 x。','topology.open'),
    c('regular','L','用不交的开集分离 x 与 F。正则性本身不含 T₁。','.point'),
    c('one','R','另要求所有单点集闭。','t1.closed'),
  ],
  t4:[
    c('sets','L','给定两个互不相交的闭集 A、B。','topology.open'),
    c('normal','L','用不交的开集分离 A、B。正规性本身不含 T₁。','.sets'),
    c('one','R','另要求所有单点集闭。','t1.closed'),
  ],
  compact:[
    c('cover','BL','任取一族开集 C，要求它们覆盖 X。','topology.open'),
    c('finite','BR','从原族 C 中只选有限个成员。'),
    c('still','BR','选出的子族仍须覆盖全空间。','.finite'),
  ],
  paracompact:[
    c('cover','BL','取 X 的任意开覆盖 C。','topology.open'),
    c('refine','BR','选取开覆盖 V，每个成员包含在 C 的某个成员中。','topology.open'),
    c('local','BR','每一点都有只遇到 V 中有限多个成员的邻域。','.refine'),
  ],
  'sigma-compact':[
    c('count','BL','取至多可数的子集族。'),
    c('compact','BR','各个子集在子空间拓扑中紧。','compact topology.open'),
    c('cover','BR','这些子集之并等于 X。无须嵌套。'),
  ],
};

export const separationProofs = {
  'second-first':[
    c('count','LBL','固定同一份至多可数的 B。','c2.count'),
    c('base','LBR','B 是全空间的开集基。','c2.refine'),
    s('filter','RBBR','任取 x，令 Bₓ = {U ∈ B | x ∈ U}，保留的都是 x 的开邻域。','.base'),
    s('countable','RBBL','Bₓ 是可数族的子族，所以仍至多可数。','.count .filter'),
    s('inside','RBBR','给定含 x 的开集 W。从组成 W 的基成员里取一个含 x 的 U，便有 U ∈ Bₓ 且 U ⊆ W。','.base .filter'),
    r('result','R','每个点有一份至多可数的开邻域基。','.countable .inside c1'),
  ],
  'two-one':[
    c('distinct','LBBL','固定 y，对每个 x ≠ y 考察点对 (x,y)。','t2.distinct'),
    c('apart','LBBR','点对有互不相交的开邻域。','t2.apart'),
    s('avoid','LBBR','由 U ∩ V = ∅ 且 y ∈ V，得到 x ∈ U ⊆ X ∖ {y}。','.distinct .apart'),
    s('union','R','取所有不含 y 的开集之并。上一步保证它正好是 X ∖ {y}。任意并公理保证该并开。','.avoid topology.union'),
    r('result','R','每个单点集闭，即满足 T₁。','.union t1.closed'),
  ],
  'three-two':[
    c('point','LR','每个单点集都闭。','t3.one'),
    c('regular','LL','点与不含它的闭集可由开集分离。','t3.regular'),
    s('closed','RBBL','取不同点 x、y。置 F = {y}，由 T₁ 得 F 闭且 x ∉ F。','.point t2.distinct'),
    s('apart','RBBR','正则性给出两个不交开集，一个含 x，一个含 F，从而含 y。','.regular .closed'),
    r('result','R','任意两不同点有不交开邻域。','.apart t2.apart'),
  ],
  'four-three':[
    c('normal','LL','可以分离不交闭集。','t4.normal'),
    c('one','LR','要求 T₁，以便把点当作闭集。','t4.one'),
    s('closed','RL','取闭集 F 及 x ∉ F。由 T₁ 得到与 F 不交的闭集 {x}。','.one t3.point'),
    s('separate','RL','将正规性用于 {x} 和 F，得到不交开邻域。','.normal .closed'),
    r('regular','RL','得到 T₃ 的正则性部分。','.separate t3.regular'),
    r('keep','RR','T₁ 部分原样保留，不用正规性。','.one t3.one'),
  ],
  'continuous-connected':[
    c('source','LL','源空间的非空开闭集只有全空间。','connected.whole'),
    c('map','LR','f 连续，在像上使用子空间拓扑。','continuous.pullback'),
    s('assume','R','若像中有真非空开闭子集 W，则 W 与补集给出两个相对开集。','connected.both connected.nonempty'),
    s('pull','R','相对开集是像与目标开集的交。两者逆像均开，互不相交且覆盖 X。','.assume .map'),
    s('nonempty','R','f 到它的像满射，因此两个逆像都非空。这与源空间连通矛盾。','.pull .source'),
    r('result','R','像在子空间拓扑中连通。','.nonempty connected.whole'),
  ],
};

export const coverProofs = {
  'compact-para':[
    c('cover','LBL','紧性可用于任意开覆盖。','compact.cover'),
    c('sub','LBR','所得有限子族仍是覆盖。','compact.still'),
    s('input','RBL','任取仿紧性要处理的开覆盖 C，检查它落在紧性的量词范围内。','.cover paracompact.cover'),
    s('choose','LBR','由紧性抽取有限子覆盖 U₁，…，Uₙ。','.input .sub'),
    s('refine','RBR','每个 Uᵢ 都在原族中，用自身见证加细。选出的开集仍覆盖 X。','.choose paracompact.refine'),
    s('local','RBR','全空间是每一点的开邻域，至多遇到 n 个成员，故此加细局部有限。','.choose topology.space paracompact.local'),
    r('result','R','任意开覆盖都有局部有限的开加细。','.refine .local'),
  ],
  'compact-sigma':[
    c('compact','L','假定 X 的任意开覆盖有有限子覆盖。','compact'),
    s('choose','RBR','令紧块 K = X。它的子空间拓扑就是原拓扑，因此 K 紧。','.compact sigma-compact.compact'),
    s('count','RBL','单元素族 {X} 至多可数。','sigma-compact.count'),
    s('union','RBR','唯一一块的并为 X。X 为空时仍然如此。','.choose sigma-compact.cover'),
    r('result','R','得到一个可数的紧覆盖。','.count .union'),
  ],
  'compact-hausdorff-normal':[
    c('cover','LLBL','紧性适用于所有开覆盖。','compact.cover'),
    c('finite','LLBR','紧性允许抽取有限子覆盖。','compact.still'),
    c('apart','LR','异点有不交开邻域。','t2.apart'),
    s('singleton','RR','固定 y，把所有不含 y 的开邻域取并，得到开集 X ∖ {y}。','.apart topology.union'),
    r('one','RR','满足 T₁。这一部分没有用紧性。','.singleton t4.one'),
    a('closed','RL','给闭集的相对开覆盖选取环境开集并添上闭集的补集。抽出有限子覆盖再限制回去，故闭子集紧。','.cover .finite topology.open'),
    s('point','RL','取不交闭集 A、B。固定 a ∈ A，对每个 b ∈ B 取分离 a、b 的不交开邻域。','.apart t4.sets'),
    a('first','RL','用 B 的紧性保留有限多对。取 a 一侧的有限交与 B 一侧的并，得到分离 a 与 B 的开集 Uₐ、Vₐ。空交取 X。','.closed .point topology.intersect topology.union topology.space'),
    a('second','RL','再用 A 的紧性挑有限个 Uₐ 覆盖 A。所选 Uₐ 的并与对应 Vₐ 的交不交，且分别包含 A、B。','.closed .first topology.intersect topology.union topology.space'),
    r('normal','RL','得到 T₄ 的正规性部分。','.second t4.normal'),
  ],
  'para-hausdorff-normal':[
    c('open','LLBL','可以从任意开覆盖出发。','paracompact.cover'),
    c('refine','LLBR','允许取局部有限的开加细，仍须覆盖全空间。','paracompact.local'),
    c('apart','LR','不同点可用开集分离。','t2.apart'),
    a('singleton','RR','固定 y，将所有避开 y 的开集取并得到 X ∖ {y}，它是开集。','.apart topology.union'),
    r('one','RR','每个单点闭，此处无须仿紧性。','.singleton t4.one'),
    a('closure','LLBR','局部有限开族的闭包族仍局部有限。对闭包并外的任一点，先取只遇到有限多成员的开邻域，再去掉相应有限多个闭包，所得开邻域避开整个并。','.refine topology.intersect'),
    a('cover','RL','给 x 和不含它的闭集 F。对每个 y ∈ F 取开邻域 Vᵧ，其闭包不含 x，因 x 另有与 Vᵧ 不交的开邻域。添 X ∖ F 成开覆盖。','.apart .open topology.union'),
    a('regular','RL','作局部有限开加细。只取遇到 F 的成员，它们的闭包都避开 x，且闭包并闭。其开并与闭包并的补集分别包含 F、x。','.cover .closure .refine topology.union'),
    a('shrink','RL','给不交闭集 A、B。由刚得的正则性，对每个 a ∈ A 取闭包不遇 B 的开邻域。添 X ∖ A 得开覆盖，再作局部有限开加细。','.regular .open .refine t4.sets'),
    a('separate','RL','取加细中遇到 A 的成员的并。它包含 A，且这些成员的闭包并是避开 B 的闭集，取其补集即得 B 的开邻域。','.shrink .closure topology.union'),
    r('normal','RL','得到 T₄ 的正规性部分。','.separate t4.normal'),
  ],
};
