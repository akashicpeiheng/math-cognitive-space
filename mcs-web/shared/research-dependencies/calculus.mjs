import {c,s,a,r,u} from './records.mjs';

export const calculus = {
  derivative:[
    c('line','$','固定 f:ℝ→ℝ 和基点 x，在 x 附近取实增量 h。'),
    c('quotient','$','h ≠ 0 时形成 (f(x+h) − f(x))/h。','.line'),
    c('limit','$','h 从两侧趋于 0 时，差商趋于同一个有限实数 a。','.quotient'),
  ],
  partial:[
    c('axis','$','固定坐标 j 和 x，沿 t ↦ x + t eⱼ 限制函数，其余坐标不动。'),
    c('quotient','$','对限制后的一元函数作差商 (f(x+t eⱼ) − f(x))/t。','.axis derivative.quotient'),
    c('limit','$','要求该差商在 t → 0 时有极限。','.quotient derivative.limit'),
  ],
  directional:[
    c('line','$','给定 v，限制到通过 x 的直线 t ↦ x + tv。'),
    c('quotient','$','当 t ≠ 0 时，计算 (f(x+tv) − f(x))/t。','.line derivative.quotient'),
    c('limit','$','要求 t → 0 时差商收敛。','.quotient derivative.limit'),
    c('zero','$','允许 v = 0，此时分子恒为零，极限为零。','.limit'),
  ],
  frechet:[
    c('domain','$','固定欧氏开集上的 f:U ⊆ ℝⁿ → ℝᵐ 和基点 x。'),
    c('linear','$','找同一个连续线性映射 A 作为所有增量的一阶近似。','.domain'),
    c('remainder','$','对任意非零 h 趋于 0，要求 ‖f(x+h) − f(x) − Ah‖/‖h‖ → 0。','.linear'),
    u('scalar','$','当 n = m = 1 且 A(h) = ah 时，余项商就是普通差商与 a 的差的绝对值。此比较只在一维使用。','.remainder derivative.limit'),
  ],
  'direction-frechet':[
    c('differentiable','L','在 x 处有 Fréchet 展开 f(x+h) = f(x) + Ah + r(h)。','frechet.remainder'),
    c('line','RL','在固定方向 v 上计算一元差商。','directional.quotient'),
    c('value','RR','目标右边是同一线性近似作用于 v 的值 Av。','frechet.linear'),
    s('substitute','RL','v ≠ 0 时令 h = tv，t ≠ 0。利用线性得差商等于 Av + r(tv)/t。','.differentiable .line .value'),
    s('estimate','RL','‖r(tv)/t‖ = ‖v‖ · ‖r(tv)‖/‖tv‖ → 0，故极限存在且等于 Av。','.substitute directional.limit'),
    s('zero','R','若 v = 0，差商恒为零，且 A0 = 0。这里不除以 ‖tv‖。','directional.zero .value'),
    r('result','R','两种情形合并，Dᵥf(x) = Dfₓ(v)。','.estimate .zero'),
  ],
  jacobian:[
    c('domain','$','在 U ⊆ ℝⁿ 开、x ∈ U、f:U → ℝᵐ 的标准坐标中工作。'),
    c('partial','$','要求每个分量 fᵢ 沿每个坐标方向 eⱼ 的偏导存在。','.domain partial.limit'),
    c('entry','$','按行放输出分量、按列放输入方向，Jᵢⱼ = ∂ⱼ fᵢ(x)。','.partial'),
    c('approx','$','要把矩阵解释为微分，还要假定 f 在 x 处 Fréchet 可微。','frechet.remainder'),
    s('column','$','把 h = teⱼ 代入余项。除以 t 后余项趋于零，取第 i 分量得到 (Dfₓ eⱼ)ᵢ = ∂ⱼ fᵢ。','.approx .entry'),
    r('matrix','$','可微时，J 是 Dfₓ 在标准基下的矩阵。仅有偏导存在时不作此断言。','.column frechet.linear'),
    s('line','$','把增量换成 tv，逐分量用方向导数定义取极限。','.approx directional.limit direction-frechet.result'),
    r('vector','$','可微时有 Dᵥf(x) = Jv。','.line .matrix'),
  ],
  metric:[
    c('smooth','$','光滑性。双线性型 gₚ 随基点 p 光滑变化。'),
    c('symmetric','$','对称性。对所有 u、v 有 gₚ(u,v) = gₚ(v,u)。'),
    c('bilinear','$','双线性。固定任一输入，另一个输入到 ℝ 的映射为线性。'),
    c('positive','$','正定性。对非零 v 有 gₚ(v,v) > 0。'),
  ],
  gradient:[
    c('differential','L','标量函数在指定点可微，微分 df 是线性泛函。','frechet.remainder'),
    c('represent','R','要求对所有 v 满足 B(w,v) = df(v)，用双线性型把向量送到协向量。','.differential metric.bilinear'),
    c('euclidean','R','这里用标准欧氏内积。交换两个输入时使用对称性。','metric.symmetric metric.bilinear'),
    a('subtract','R','若 w₁、w₂ 都满足表示式，按第一变量相减得到 B(w₁−w₂,v) = 0。','.represent metric.bilinear'),
    a('test','R','令 v = w₁−w₂ 得 B(v,v) = 0。由正定性推出 v = 0，此处若只有非退化性可从上一步另证。','.subtract metric.positive'),
    r('unique','R','表示至多有一个解。','.test'),
    a('onto','R','在有限维实空间中，w ↦ B(w,·) 是到同维对偶空间的单射线性映射，故满射。','.unique metric.bilinear'),
    r('exists','R','每个微分都能由一个向量表示。','.onto .differential'),
    a('axis','R','令 v = eᵢ。标准内积给出第 i 坐标，df(eᵢ) 是沿坐标轴的偏导。','.represent .euclidean partial.limit direction-frechet.result'),
    r('coordinates','R','标准正交坐标下，候选表示向量的坐标是各个偏导数。','.axis'),
  ],
  curl:[
    c('domain','$','在标准定向的欧氏三维开集上取 C¹ 向量场 F。'),
    c('first','$','第一分量取 ∂₂F₃ − ∂₃F₂。','.domain partial.limit'),
    c('second','$','第二分量取 ∂₃F₁ − ∂₁F₃。','.domain partial.limit'),
    c('third','$','第三分量取 ∂₁F₂ − ∂₂F₁。','.domain partial.limit'),
  ],
  divergence:[
    c('domain','$','在标准欧氏 ℝⁿ 的开集上取 C¹ 向量场 F。'),
    c('diagonal','$','对每个 i，取第 i 分量关于第 i 个坐标的偏导。','.domain partial.limit'),
    c('sum','$','对对角项求和得到 div F = Σᵢ ∂ᵢFᵢ。','.diagonal'),
  ],
};

const differences = ['∂₂∂₃f − ∂₃∂₂f','∂₃∂₁f − ∂₁∂₃f','∂₁∂₂f − ∂₂∂₁f'];
const pairs = ['∂₂∂₃F₁ − ∂₃∂₂F₁','∂₃∂₁F₂ − ∂₁∂₃F₂','∂₁∂₂F₃ − ∂₂∂₁F₃'];
const axes = ['first','second','third'];
export const calculusProofs = {
  'curl-grad':[
    c('regular','L','在标准定向欧氏三维开集上，标量函数 f 属于 C²。'),
    s('gradient','R','grad f 的三个坐标是 ∂₁f、∂₂f、∂₃f。C² 使该向量场为 C¹。','.regular gradient.coordinates gradient.exists gradient.unique'),
    a('swap','L','由 C² 及混合偏导交换定理，两种求导顺序给出同一值。','.regular partial.limit'),
    ...axes.map((name,i)=>s(name,'R','旋度第 '+(i+1)+' 分量为 '+differences[i]+' = 0。','.gradient .swap curl.'+name)),
    r('zero','R','三个分量全为零，即 curl grad f = 0。','.first .second .third'),
  ],
  'div-curl':[
    c('regular','L','在标准定向欧氏三维开集上，向量场 F 属于 C²。'),
    ...axes.map((name,i)=>a(name,'R','对旋度的第 '+(i+1)+' 分量沿该坐标求偏导，得到两项二阶偏导。','.regular divergence.diagonal curl.'+name)),
    s('sum','R','求和，按 F 的分量把正负两项配对。','.first .second .third divergence.sum'),
    a('swap','L','各分量为 C²，故其混合偏导可以交换次序。','.regular partial.limit'),
    ...pairs.map((v,i)=>a('pair'+i,'R','第 '+(i+1)+' 组为 '+v+' = 0。','.sum .swap')),
    r('zero','R','六项全部相消，得到 div curl F = 0。','.pair0 .pair1 .pair2'),
  ],
  'formal-adjoint':[
    c('domain','$','在同一个欧氏开集上取光滑标量函数 f 与光滑向量场 F。'),
    c('support','$','f 与 F 紧支撑，乘积的支撑远离区域边界。'),
    s('pair','$','在标准正交坐标写 ⟨grad f,F⟩ = Σᵢ (∂ᵢf) Fᵢ。','.domain gradient.coordinates gradient.exists gradient.unique'),
    s('product','$','逐项用乘积法则，(∂ᵢf) Fᵢ = ∂ᵢ(f Fᵢ) − f ∂ᵢ Fᵢ。','.pair partial.limit'),
    a('boundary','$','紧支撑允许把 f Fᵢ 延零后沿第 i 个坐标积分，端点项为零。','.support .domain partial.limit'),
    s('sum','$','剩余项之和为 −f div F。','.product divergence.sum'),
    r('identity','$','积分得到 ∫⟨grad f,F⟩ = −∫f div F。未消去的边界项需另计。','.boundary .sum'),
  ],
};
