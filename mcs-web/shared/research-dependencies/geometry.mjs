import {c,s,a,r,u} from './records.mjs';

export const geometry = {
  tangent:[
    c('germ','$','固定 p。输入是在 p 附近定义的光滑函数芽，允许缩小邻域。','smooth-manifold.smooth'),
    c('linear','$','候选 v 是从这些函数芽到 ℝ 的实线性映射。','.germ'),
    c('product','$','对乘积满足 v(fg) = f(p)v(g) + g(p)v(f)。','.germ'),
    u('curve','$','若用曲线 γ 表示速度，就以 (f ∘ γ)′(0) 作用于函数芽。一元导数用于这条曲线解释。','.linear .product derivative.limit'),
  ],
  cotangent:[
    c('point','$','在同一基点 p 固定切空间 TₚM。','tangent.linear tangent.product'),
    c('dual','$','只取 TₚM 到 ℝ 的线性泛函，不要求随 p 变化。','.point'),
  ],
  tensor:[
    c('space','$','V 是一个指定的有限维实向量空间。'),
    c('slots','$','(r,s) 型依次取 r 个协向量和 s 个向量，输出实数。','.space'),
    c('linear','$','固定其他输入时，每个位置上的映射都线性。','.slots'),
  ],
  'tensor-field':[
    c('fiber','$','取 V = TₚM，把每个点上的多线性型放进相应张量纤维。','tangent.linear tangent.product tensor.linear cotangent.dual'),
    c('section','$','给每个 p 指定同一型别的 Tₚ，基点投影返回 p。','.fiber'),
    c('smooth','$','各坐标系数随 p 光滑变化，在重叠图上按张量变换律相容。','.section smooth-manifold.smooth'),
  ],
  'vector-field':[
    c('point','$','对每个基点 p，Xₚ 是 TₚM 的切向量。','tangent.linear tangent.product'),
    c('section','$','投影满足 π ∘ X = id。','.point'),
    c('smooth','$','截面 X 的局部坐标分量光滑。','.section smooth-manifold.smooth'),
  ],
  forms:[
    c('fiber','$','在每个 p 取协变 k 张量，输入 k 个切向量。','cotangent.dual tensor.linear'),
    c('alternating','$','交换两个输入变号，两个输入相同则取零。','.fiber'),
    c('smooth','$','在各坐标图中系数光滑，在重叠处按交替协变张量变换。','.alternating smooth-manifold.smooth'),
    c('zero','$','0 形式按光滑实函数理解。','smooth-manifold.smooth'),
  ],
  exterior:[
    c('local','$','在一张坐标图中写 ω = Σᵢ aᵢ dxᴵ，I 取递增多指标。','forms.alternating forms.smooth smooth-manifold.cover'),
    c('differentiate','$','对每个系数 aᵢ 逐坐标取 ∂ⱼaᵢ。','.local partial.limit'),
    c('wedge','$','把 dxʲ 从左侧楔入 dxᴵ，按交替规则求和，次数增加一。','.differentiate forms.alternating'),
    c('function','$','对零次形式使用 df = Σⱼ ∂ⱼf dxʲ。','forms.zero partial.limit'),
    u('glue','$','局部公式要在不同图的重叠域上一致才能粘合。该相容性需要另证。','.wedge smooth-manifold.smooth'),
  ],
  hodge:[
    c('degree','$','固定同一点的两个 k 形式 α、β。星将 k 次送到 n−k 次。','forms.alternating'),
    c('volume','$','给定定向，以正定度量构造相应体积形式。','metric.symmetric metric.bilinear metric.positive'),
    c('inner','$','把内积诱导到 k 形式，在简单形式上用配对矩阵的行列式计算。','.degree metric.symmetric metric.bilinear metric.positive'),
    c('star','$','用对全部 α 成立的 α ∧ ★β = ⟨α,β⟩g vol_g 确定 ★β。','.inner .volume'),
    c('smooth','$','要得到光滑形式之间的算子，还要求度量和输入形式随点光滑。','.star metric.smooth forms.smooth'),
  ],
  insertion:[
    c('point','$','同一点取 Xₚ 与 ωₚ，正次数时 ωₚ 是交替多线性型。','vector-field.point forms.alternating'),
    c('first','$','k ≥ 1 时将 Xₚ 插入第一个槽位，其余 k−1 个槽位保持次序。','.point'),
    c('smooth','$','输入光滑时，所得系数仍光滑。','.first vector-field.smooth forms.smooth'),
    c('zero','$','规定 ι_X f = 0。','forms.zero'),
  ],
  flow:[
    c('domain','$','局部流 Φ(t,p) 只需在包含各个 (0,p) 的开域上光滑。','vector-field.smooth frechet.remainder'),
    c('initial','$','Φ(0,p) = p。'),
    c('velocity','$','在定义域内有 ∂ₜΦ(t,p) = X(Φ(t,p))。','vector-field.point derivative.limit'),
    c('compose','$','仅在共同定义域内使用 Φₛ ∘ Φₜ = Φₛ₊ₜ。','.domain'),
    u('existence','$','局部存在与唯一性须另用光滑常微分方程定理，不据此假定完备性。','.domain .velocity .initial'),
  ],
  lie:[
    c('curve','$','取 X 的局部流，在同一点附近比较 t 与 0。','flow.domain flow.initial flow.velocity'),
    c('scalar','$','对标量 f，拉回在 p 的值为 f(Φₜ(p))。','.curve'),
    c('tensor','$','对张量场，用 Φₜ 的微分和相应逆微分把各槽送回同一点。','.curve flow.compose tensor-field.smooth'),
    c('rate','$','在 t = 0 对拉回后的标量或张量求导。','.curve derivative.limit'),
    u('vector','$','用于向量场时，逆微分参与拉回，得到 Lie 括号的约定。','.tensor .rate vector-field.smooth'),
  ],
};

export const geometryProofs = {
  'tangent-dual':[
    c('point','$','固定 p，V 取同一切空间 TₚM。','tangent.linear tangent.product'),
    s('hom','$','余切向量按定义逐一对应实线性映射 V → ℝ，运算也逐点相同。','.point cotangent.dual'),
    r('identity','$','Tₚ*M = Homℝ(TₚM,ℝ)。','.hom'),
    a('evaluation','$','评价 v ↦ (α ↦ α(v)) 为线性映射。非零 v 可补成基，再取对偶基元素分离它，故单射。','.identity'),
    r('double','$','在有限维下，维数相同使评价映射成为到二次对偶的同构。这里没有自然的一次对偶识别。','.evaluation'),
  ],
  'lie-scalar':[
    c('function','BBL','任取光滑实函数 f 与基点 p。','forms.zero'),
    c('velocity','BBRRA','取同一个向量场在 p 的值 Xₚ。','vector-field.point'),
    s('start','BBRRA','曲线 γ(t) = Φₜ(p) 在 t = 0 经过 p，且 γ′(0) = Xₚ。','.velocity flow.initial flow.velocity'),
    s('pull','BBRL','标量拉回 (Φₜ* f)(p) = f(Φₜ(p))，此处无须张量槽位的逆微分。','.function lie.scalar'),
    a('chain','BBRR','在局部坐标中应用链式法则，(f ∘ γ)′(0) = dfₚ(Xₚ)。光滑性保证只依赖速度。','.start .function directional.limit direction-frechet.result'),
    s('rate','BBRL','按 Lie 导数定义，在共同定义域内把拉回在 t = 0 求导。','.pull lie.rate flow.domain'),
    r('result','BBR','对光滑标量场得到 L_X f(p) = D_{Xₚ} f。','.chain .rate'),
  ],
  'd-squared':[
    c('smooth','L','取整个欧氏 ℝⁿ 上的实值 C² k 形式，逐项处理系数。'),
    s('first','R','第一次求导得到 Σᵢⱼ ∂ⱼaᵢ dxʲ ∧ dxᴵ，零次情形使用函数微分。','.smooth exterior.wedge exterior.function'),
    s('second','R','再求一次，每项成为 ∂ₗ∂ⱼaᵢ dxˡ ∧ dxʲ ∧ dxᴵ。','.first exterior.wedge'),
    s('swap','L','C² 使混合二阶偏导相等。','.smooth partial.limit'),
    s('cancel','R','l = j 的项为零。成对交换 l、j 后，系数相同而楔积变号。','.second .swap forms.alternating'),
    r('result','R','在这里给定的欧氏背景中得到 d(dω) = 0。','.cancel'),
  ],
  cartan:[
    c('domain','$','在局部流的共同定义域取光滑向量场 X 与光滑形式 ω。','forms.smooth vector-field.smooth flow.domain'),
    a('left','$','拉回保持楔积，t = 0 时是恒等映射。对此恒等式求导，得 L_X 是零次导子。','.domain lie.tensor lie.rate flow.initial'),
    a('right','$','d 和 ι_X 分别满足次数 +1 和 −1 的分次 Leibniz 律。展开复合，交叉项相消，故 dι_X + ι_Xd 是零次导子。','.domain exterior.wedge insertion.smooth insertion.zero'),
    s('function','$','作用于函数 f，两边都是 Xf。右边使用 ι_X f = 0 和 ι_X df = df(X)。','lie-scalar.result insertion.zero insertion.first exterior.function'),
    a('exact','$','在 df 上，右边为 d(Xf)，因局部光滑函数有 d(df)=0。左边由拉回与 d 交换并对 t 微分，也为 d(Xf)。','.function .domain lie.tensor exterior.wedge insertion.first'),
    s('generate','$','局部形式由函数和坐标微分通过加法、楔积生成，两零次导子在这些生成元上一致。','.left .right .function .exact exterior.local'),
    r('result','$','于是对所有光滑形式有 L_Xω = d(ι_Xω) + ι_X(dω)。','.generate'),
  ],
};

const flat = 'metric.bilinear metric.symmetric metric.positive';
export const vectorAnalysis = {
  'vector-realization':[
    c('gradient','BBLLA','光滑实函数的标准梯度由各偏导组成。','gradient.coordinates gradient.unique gradient.exists'),
    c('lowerGrad','BBLLF','在标准正交基中用内积降指标。',flat),
    c('d0','BBLR','外微分作用于零次形式 f。','exterior.function'),
    s('coefficient','BBL','(grad f)♭ 与 df 的 dxⁱ 系数同为 ∂ᵢf。','.gradient .lowerGrad .d0'),
    r('grad','BBL','(grad f)♭ = df。此式不使用 Hodge 星。','.coefficient'),

    c('curl','BBRLLA','在同一标准定向中取旋度的三个坐标差。','curl'),
    c('lowerCurl','BBRLLF','给旋度向量降指标。',flat),
    c('lowerOne','BBRLRAA','先把向量场 F 降指标为一形式 F♭。',flat),
    c('d1','BBRLRAF','取一形式的外微分。','exterior.wedge'),
    s('twoForm','BBRLRA','d(F♭) 在 dy∧dz、dz∧dx、dx∧dy 上的系数分别为 ∂ᵧFz−∂zFy、∂zFx−∂ₓFz、∂ₓFy−∂ᵧFx。','.lowerOne .d1'),
    s('star21','BBRLRF','★₂₁ 把上述有序二形式基送到 dx、dy、dz。使用标准度量及定向。','hodge.star'),
    r('curlEq','BBRL','逐项比较，(curl F)♭ = ★d(F♭)。','.curl .lowerCurl .twoForm .star21'),

    c('div','BBRRL','散度是三项对角偏导之和。','divergence.sum'),
    c('lowerTwo','BBRRRAAA','在通量公式中把 F 降指标。',flat),
    s('star12','BBRRRAAF','★₁₂ 把 F♭ 送到 Fx dy∧dz + Fy dz∧dx + Fz dx∧dy。','.lowerTwo hodge.star'),
    s('d2','BBRRRAF','按楔积次序求外微分，体积形式前的系数为 ∂ₓFx + ∂ᵧFy + ∂zFz。','.star12 exterior.wedge'),
    s('star30','BBRRRF','★₃₀ 把同一定向的标准体积形式送到 1，留下该系数。','.d2 hodge.star'),
    r('divEq','BBRR','得到 div F = ★d★(F♭)。','.div .star30'),
  ],
};
