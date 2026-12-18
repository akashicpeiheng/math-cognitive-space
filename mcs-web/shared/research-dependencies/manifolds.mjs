import {c,s,a,r} from './records.mjs';

export const manifolds = {
  chart:[
    c('domain','L','U 是源空间的开集。','topology.open'),
    c('image','L','像 V 是指定维数欧氏空间的开集。','topology.open'),
    c('forward','RL','用子空间拓扑检查 φ 在 U 上连续。','homeomorphism.forward'),
    c('bijective','RRL','φ 从 U 双射到 V。','homeomorphism.bijective'),
    c('inverse','RRR','逆坐标图从 V 到 U 连续。','homeomorphism.inverse'),
  ],
  atlas:[
    c('charts','$','族中每个成员都是同维数的局部坐标图。','chart'),
    c('cover','$','各图的定义域之并是整个空间。','chart.domain'),
  ],
  'local-euclidean':[
    c('dimension','$','固定同一个维数 n ≥ 0。','chart.image'),
    c('around','$','每个点都位于某个图的开定义域内。','chart.domain'),
    c('model','$','每个这样的邻域同胚于 ℝⁿ 的开集。','.dimension .around chart.forward chart.bijective chart.inverse'),
  ],
  'top-manifold':[
    c('separate','L','任意两个不同点有不交开邻域。','t2.apart'),
    c('count','RLBL','全空间有同一份至多可数的基。','c2.count'),
    c('base','RLBR','这族开集生成指定拓扑。','c2.refine'),
    c('euclidean','RR','每点有固定维数的局部欧氏模型。','local-euclidean.model'),
  ],
  'smooth-atlas':[
    c('charts','L','在同一空间上取坐标图族。','atlas.charts'),
    c('cover','L','图族覆盖整个空间。','atlas.cover'),
    c('overlap','R','在 Uᵢ ∩ Uⱼ 的坐标像上定义 φⱼ ∘ φᵢ⁻¹。两个坐标像都是开集。','.charts topology.intersect'),
    c('smooth','R','每一对重叠图的两个方向的过渡映射均为 C∞，在欧氏开集上迭代求全导数。','.overlap frechet.linear frechet.remainder'),
  ],
  'smooth-manifold':[
    c('separate','L','底空间满足 Hausdorff 分离条件。','top-manifold.separate'),
    c('count','RLBL','底空间的全局基至多可数。','top-manifold.count'),
    c('base','RLBR','底空间的基生成拓扑。','top-manifold.base'),
    c('euclidean','RRL','底空间局部欧氏。','top-manifold.euclidean'),
    c('cover','RRRL','取与底空间相容的覆盖图册。','smooth-atlas.charts smooth-atlas.cover'),
    c('smooth','RRRR','图间过渡双向光滑，取该相容图册生成的极大图册。','.cover smooth-atlas.smooth'),
  ],
  'manifold-countability':[
    c('model','LL','在固定维数的欧氏坐标邻域中工作。','local-euclidean.model'),
    c('separate','LR','另有 Hausdorff 条件，紧集因而闭。','t2.apart'),

    c('second','RLL','第一向假定全空间第二可数。','c2'),
    a('balls','RLR','在每个点的图内取欧氏开球，闭球仍在图像中。逆像闭球紧且在全空间闭，包含原球的闭包。','.model .separate compact'),
    a('thin','RLR','每个包含于上述某球的基成员，选一颗包含它的球。可数基保证只需至多可数颗，它们仍覆盖全空间。','.second .balls'),
    r('sigma','RL','取这些球对应的紧块得到 σ 紧。','.thin sigma-compact'),

    c('blocks','RRLL','反向给定可数紧覆盖。','sigma-compact'),
    s('finite','RRLR','每个紧块用有限多张图覆盖。所有这些图仍是至多可数的。','.blocks .model'),
    a('basis','RRLR','各图取欧氏可数基的逆像。图域开，所以合并这些局部基得到全空间的可数基。','.finite c2'),
    r('secondFromBlocks','RRL','σ 紧推出第二可数。','.basis'),

    c('para','RRRLLL','第三向给定仿紧性。','paracompact'),
    c('components','RRRLLR','另要求连通分支至多可数。','connected.whole'),
    a('refine','RRRLR','对上述相对紧坐标球覆盖作局部有限的开加细。每个非空成员在一张图中，闭包紧。','.para .balls'),
    a('graph','RRRLR','一个成员的紧闭包只遇到有限多个加细成员，故按相交连边的图局部有限。每个图连通块从一个顶点出发逐层可数。','.refine'),
    a('clopen','RRRLR','每个图连通块的并与其补集都是开集，故每个空间连通分支只能落在一个图连通块中。由分支至多可数得图连通块至多可数。','.graph .components topology.union'),
    a('collect','RRRLR','全体加细成员至多可数。合并各成员从坐标图取得的可数基。','.graph .clopen .model'),
    r('secondFromPara','RRRL','仿紧并且分支至多可数推出第二可数。','.collect c2'),

    c('basisAgain','RRRRL','最后一向重新假定全空间有可数基。','c2'),
    a('pieces','RRRRRR','局部欧氏给出连通的坐标球基，故每个连通分支开。不同分支各含一个不同的基成员，分支至多可数。','.basisAgain .model connected.whole'),
    a('nested','RRRRRL','从可数相对紧球覆盖构造紧穷竭 Kⱼ。逐次用有限多球覆盖上一紧块，再添第 j 个球，取这些闭球之并。于是 Kⱼ ⊆ int Kⱼ₊₁。','.basisAgain .balls .thin'),
    a('annuli','RRRRRL','给任意开覆盖。对每个紧层 Kⱼ ∖ int Kⱼ₋₁，用原开集与 int Kⱼ₊₁ ∖ Kⱼ₋₂ 的交取有限覆盖，非正下标取空集。任一点在某个 int Kₘ 中，邻域只遇有限层。','.nested .separate topology.intersect paracompact.cover'),
    r('paraFromSecond','RRRRRL','合并各层得到局部有限开加细，因而仿紧。','.annuli paracompact.local'),
    r('few','RRRRRR','第二可数还保证分支至多可数。','.pieces'),
  ],
};
