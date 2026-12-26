import type { Pair } from './model'

// D 层导览。这里回答各分支共同遇到的问题，不能从收录量或某条先修链推断。
// 节点用学科内的局部键，相关条目只作例子，不能把二者当作同一个 M/L 对象。
export type Idea = { key: string, title: Pair, note: Pair, examples: string[] }
export type Connection = { from: string, to: string, verb: Pair, note: Pair }
export type Overview = { nodes: Idea[], edges: Connection[], sources?: string[] }

function idea(key: string, zh: string, en: string, note: string, english: string, ...examples: string[]): Idea {
  return { key, title: { zh, en }, note: { zh: note, en: english }, examples }
}

function link(from: string, to: string, zh: string, en: string, note: string, english: string): Connection {
  return { from, to, verb: { zh, en }, note: { zh: note, en: english } }
}

// 中心、左上、右上、左下、右下是各尺寸共有的骨架。最后两项有空间再显示。
const overviews: Record<string, Overview> = {
  'atlas:geometry': {
    nodes: [
      idea('space', '几何空间', 'Geometric space',
        '三角形的内角和总是 180° 吗？在球面上，取北极和赤道上经度相差 90° 的两点，用较短的大圆弧连接，三个角都是直角。先选空间，再说什么算直、怎样量角。',
        'Must the angles of a triangle add up to 180°? On a sphere, join the North Pole and two points 90° apart on the equator by short great-circle arcs. All three angles are right angles.',
        'rudin:euclidean-space', 'dg:metric-space'),
      idea('figure', '图形', 'Figures',
        '点、直线、圆和多面体都可以作为研究对象。同一个圆，既能看成到圆心等距的点集，也能用方程描述。',
        'Points, lines, circles and polyhedra are all geometric objects. A circle can be described by distances from a center or by an equation.',
        'cross:algebraic-geometry', 'cross:discrete-geometry'),
      idea('structure', '几何结构', 'Geometric structure',
        '知道哪些点在哪些直线上，就能讨论两条直线是否相交。要比较线段的长短，还需要规定怎样量距离。',
        'Incidence tells us which points lie on a line. Comparing lengths calls for more structure, such as a distance.',
        'dg:metric-space', 'gt:inner-product', 'atlas:differential-geometry'),
      idea('transformation', '几何变换', 'Transformations',
        '对同一个正方形，分别试着旋转和沿一条边的方向拉伸。旋转保持边长，拉伸可以改变边长。比较图形前，先约定允许哪些变换。',
        'Compare rotating a square with stretching it in one direction. Rotation preserves lengths, while stretching can change them. Which transformations are allowed?',
        'jiang:isometry', 'group:triangle-sym'),
      idea('invariant', '不变量', 'Invariants',
        '旋转正方形，边长和角度都不变。沿一边方向拉伸后，四个直角还在，但邻边不再等长。要谈不变量，先说允许哪一类变换。',
        'Rotate a square and all lengths and angles stay the same. Stretch it parallel to one side and its corners stay right angles, but adjacent sides are no longer equal. Invariants depend on which transformations are allowed.',
        'tensor:method-invariant', 'group:triangle-sym'),
      idea('coordinates', '坐标', 'Coordinates',
        '选定坐标系后，可以用数来标记点。换一个原点，同一点的坐标会变，点本身仍在原处。',
        'Coordinates assign numbers to points. Moving the origin changes the coordinates of a fixed point without moving it.',
        'rudin:euclidean-space', 'cross:algebraic-geometry'),
      idea('metric', '度量', 'Metric',
        '怎样把两点间的远近变成一个数？在平面上，可以量直线距离，也可以只沿横竖方向走。两种度量下的单位圆形状不同。',
        'Compare straight-line distance with distance along a street grid. The sets of points one unit from the origin have different shapes.',
        'dg:metric-space', 'limit:distance'),
    ],
    edges: [
      link('figure', 'space', '位于', 'lie in', '同样是两条直线，问它们是否相交，要先说是在欧氏平面还是射影平面。', 'Whether two distinct lines must meet depends on whether the plane is Euclidean or projective.'),
      link('space', 'structure', '带有', 'carries', '同一批点可以配上不同的结构。仿射结构能谈平行，欧氏结构还能比较长度和角度。', 'An affine structure lets us discuss parallelism. A Euclidean structure also lets us compare lengths and angles.'),
      link('transformation', 'space', '作用于', 'act on', '例如平移给平面上的每个点一个新位置。把这条规则应用于图形的所有点，就得到它的像。', 'A translation sends each point of the plane to a new position. Apply it to every point of a figure to obtain its image.'),
      link('invariant', 'space', '可区分', 'distinguish', '比较两个度量空间时，若直径不同，就不可能等距。同一直径却不能保证两个空间等距。', 'Different diameters rule out an isometry between two metric spaces. Equal diameters alone do not establish one.'),
      link('transformation', 'invariant', '保持', 'preserve', '不变量总是相对于一类变换而言。刚体运动保持圆的半径，放大两倍就不再保持它。', 'An invariant is relative to a class of transformations. Rigid motions preserve the radius of a circle, but dilation by two does not.'),
      link('coordinates', 'figure', '描述', 'describe', '在平面直角坐标系里，原点为圆心的单位圆可以写成 x² + y² = 1。', 'In Cartesian coordinates the unit circle centered at the origin has equation x² + y² = 1.'),
      link('coordinates', 'transformation', '表示', 'represent', '在标准平面直角坐标系里，绕原点逆时针转直角可写成 (x, y) ↦ (−y, x)。', 'In standard Cartesian coordinates a quarter-turn counterclockwise about the origin is (x, y) ↦ (−y, x).'),
      link('metric', 'structure', '是一种', 'is a', '度量给每对点指定距离。只研究点和直线的关联时，可以不指定距离。', 'A metric assigns distances to pairs of points. Incidence questions can be studied without choosing distances.'),
    ],
    sources: ['https://encyclopediaofmath.org/wiki/Geometry', 'https://encyclopediaofmath.org/wiki/Erlangen_program'],
  },
  'atlas:analysis': {
    nodes: [
      idea('limit', '极限', 'Limit', '有限次近似能告诉我们无限过程的结果吗？关键是控制误差，说明它可以任意小。', 'Can finite approximations determine the outcome of an infinite process? The key is controlling the error.', 'limit:limit-ed', 'limit:seq-conv'),
      idea('continuity', '连续性', 'Continuity', '输入靠近给定点，输出能否稳定地靠近该点的函数值？', 'As inputs approach a point, do the outputs approach the value there?', 'limit:continuous'),
      idea('convergence', '收敛', 'Convergence', '从数列到函数列，先说清怎样衡量接近，再问整个尾部能否任意接近目标。', 'For numbers or functions, specify what closeness means and ask whether an entire tail gets arbitrarily close.', 'limit:seq-conv', 'rudin:uniform-convergence'),
      idea('derivative', '导数', 'Derivatives', '能否用线性变化刻画函数在一点附近的变化？一元情形可以从割线斜率出发。', 'Can a linear change capture local behavior? In one variable, start with the slopes of secants.', 'rudin:derivative'),
      idea('integral', '积分', 'Integrals', '已知每一小段的贡献，怎样得到整体的累积量？', 'How can local contributions be assembled into a total?', 'rudin:integral-properties', 'rudin:riemann-stieltjes'),
      idea('function-space', '函数空间', 'Function spaces', '把整个函数看成一个点，就能讨论两个函数之间的距离、收敛和逼近。', 'Treat each function as a point to study distance, convergence and approximation.', 'rudin:uniform-convergence'),
      idea('series', '级数', 'Series', '把前 n 项相加后，部分和能否趋于一个确定的值？', 'Do the sums of the first n terms approach a definite value?', 'rudin:series-convergence'),
    ],
    edges: [
      link('limit', 'continuity', '刻画', 'describes', '在定义域的聚点处，函数连续要求函数极限存在并等于该点的函数值。', 'At an accumulation point belonging to the domain, continuity means the limit exists and equals the value.'),
      link('convergence', 'limit', '意味着有', 'implies', '说数列收敛，就在断言它有极限。函数列则须区分逐点收敛与一致收敛。', 'A convergent real sequence has a limit. For functions, distinguish pointwise and uniform convergence.'),
      link('limit', 'derivative', '定义', 'defines', '一元函数在内点的导数是差商在增量趋于零时的有限极限。', 'At an interior point the derivative is the finite limit of the difference quotient.'),
      link('limit', 'integral', '构造', 'builds', '以黎曼积分为例，当分割的最大区间长度趋于零，所有取样方式得到的和须趋向同一个值。', 'For Riemann integration, tagged sums must approach the same value as the mesh tends to zero.'),
      link('derivative', 'integral', '基本定理', 'FTC', '对闭区间上的连续函数，变上限积分在内点的导数等于被积函数在该点的值。', 'For a continuous function on a closed interval, differentiating its integral with variable upper limit recovers the integrand in the interior.'),
      link('function-space', 'continuity', '可要求', 'may require', '例如闭区间上的全体实值连续函数，配上一致范数，构成一个函数空间。', 'Continuous real functions on a compact interval form a function space with the uniform norm.'),
      link('series', 'convergence', '看部分和', 'via sums', '级数的收敛性由部分和数列决定。仅有通项趋于零还不够。', 'Series convergence is convergence of the partial sums. Terms tending to zero alone do not suffice.'),
    ],
  },
  'atlas:algebra': {
    nodes: [
      idea('structure', '代数结构', 'Algebraic structure', '把运算和它满足的规律放在一起看。整数加法与图形对称的复合为何能用相同的语言描述？', 'Study operations together with their laws. What can integer addition and composition of symmetries have in common?', 'group:method-abstract', 'jiang:field-axioms'),
      idea('operations', '运算与公理', 'Operations and laws', '先规定可以做什么运算，再说明结合律、分配律等哪些规律成立。', 'Specify the operations and then the laws they satisfy, such as associativity or distributivity.', 'bg:group:binary', 'jiang:field-axioms'),
      idea('homomorphism', '同态', 'Homomorphisms', '先运算再映射，和先映射再运算，结果能否一致？这给出比较同类结构的一种方式。', 'Does operating before mapping give the same result as mapping before operating? This gives a way to compare structures.', 'group:homomorphism'),
      idea('group', '群', 'Group', '一类能复合又能撤销的操作，例如保持正三角形不变的刚性对称。', 'Think of operations that can be composed and undone, such as the rigid symmetries of an equilateral triangle.', 'group:group-concept', 'atlas:group-theory'),
      idea('ring', '环', 'Ring', '整数有加法和乘法，乘法对加法分配。把这些规律抽出，可以同时研究整数和多项式。', 'Addition, multiplication and distributivity offer a common language for integers and polynomials.', 'jiang:polynomial-ring', 'atlas:rings-fields'),
      idea('vector-space', '向量空间', 'Vector space', '向量能相加，也能用标量伸缩。固定标量域，线性映射就保持这两种运算。', 'Vectors can be added and scaled. Over a fixed field, linear maps preserve both operations.', 'linear:vector-space', 'atlas:linear-algebra'),
      idea('field', '域', 'Field', '在有理数中可以除以任何非零数，在整数中通常做不到。', 'Every nonzero rational number has a multiplicative inverse among the rationals. Most integers have no integer inverse.', 'field:field'),
    ],
    edges: [
      link('operations', 'structure', '刻画', 'specify', '同一个集合换一种运算，得到的结构可能完全不同。例如整数在加法下成群，在乘法下不成群。', 'The integers form a group under addition but not under multiplication. The operation matters.'),
      link('homomorphism', 'structure', '保持', 'preserve', '群同态保持群运算。环同态需要同时保持加法和乘法。', 'Group homomorphisms respect the group operation. Ring homomorphisms respect addition and multiplication.'),
      link('group', 'structure', '是一种', 'is a', '群的运算满足结合律，有单位元，且每个元素都有逆元。', 'A group has an associative operation, an identity and inverses.'),
      link('ring', 'structure', '是一种', 'is a', '环把加法和乘法组织在一起，分配律联系两种运算。', 'A ring combines addition and multiplication through the distributive laws.'),
      link('ring', 'group', '取加法', 'addition', '只看环的加法，就得到一个交换群。', 'Every ring is an abelian group under addition.'),
      link('vector-space', 'structure', '是一种', 'is a', '固定标量域后，可以用向量加法和数乘及其规律刻画向量空间。', 'Over a fixed field, vector spaces are specified by vector addition, scalar multiplication and their laws.'),
      link('field', 'ring', '是特例', 'is a', '域是有单位元且非零的交换环，其中每个非零元都可逆。', 'A field is a nonzero commutative ring with identity in which every nonzero element is invertible.'),
    ],
  },
  'atlas:topology': {
    nodes: [
      idea('space', '拓扑空间', 'Topological space', '只规定怎样的集合算开集，已经能讨论连续性、连通性和紧致性。', 'Specifying the open sets lets us study continuity, connectedness and compactness.', 'top:space', 'atlas:point-set-topology'),
      idea('open', '开集', 'Open sets', '怎样谈一个点的附近而不依赖长度单位？可以指定包含这个点的开集。', 'To describe a neighborhood without a unit of length, start with an open set containing the point.', 'top:space'),
      idea('continuous', '连续映射', 'Continuous maps', '把目标空间的开集拉回去，得到的原像在出发空间中仍是开集吗？', 'Does the preimage of each open set in the target remain open in the source?', 'top:continuous-map'),
      idea('invariant', '拓扑不变量', 'Topological invariants', '要排除两个空间同胚，可以找一个同胚保持、而在这两个空间上取值不同的量。', 'To rule out a homeomorphism, find a property it would preserve that distinguishes the spaces.', 'top:compactness', 'cross:algebraic-topology'),
      idea('homeomorphism', '同胚', 'Homeomorphism', '有连续的双射还不够，还要能连续地映回去。', 'A continuous bijection is a homeomorphism only if its inverse is also continuous.', 'top:homeomorphism'),
      idea('connected', '连通性', 'Connectedness', '整个空间能否拆成两个不相交的非空开集？', 'Can the whole space be separated into two disjoint nonempty open sets?', 'top:connectedness'),
      idea('homotopy', '同伦', 'Homotopy', '固定出发和目标空间，一个连续映射能否连续变形成另一个？', 'With source and target fixed, can one continuous map be continuously deformed into another?', 'cross:algebraic-topology'),
    ],
    edges: [
      link('open', 'space', '确定拓扑', 'define', '集合上的开集族包含空集和全集，对任意并与有限交封闭。', 'The open sets include the empty set and the whole space and are closed under arbitrary unions and finite intersections.'),
      link('continuous', 'space', '联系', 'connect', '连续映射的定义只用到两端的拓扑，无须先选度量。', 'Continuity between spaces only uses their topologies. No choice of metric is needed.'),
      link('invariant', 'space', '可区分', 'distinguish', '例如圆周去掉一点仍连通，实直线去掉一点就断开，所以圆周与实直线不同胚。', 'Deleting one point leaves a circle connected but disconnects the real line, so these spaces are not homeomorphic.'),
      link('homeomorphism', 'space', '给出等价', 'equates', '两个空间之间存在同胚时，可以把一边的开集逐一对应到另一边的开集。', 'A homeomorphism gives a bijective correspondence between the open sets of two spaces.'),
      link('homeomorphism', 'invariant', '保持', 'preserves', '同胚保持紧致性和连通性。仅核对这两项相同，不能断定同胚。', 'A homeomorphism preserves compactness and connectedness. These properties alone do not classify spaces.'),
      link('connected', 'invariant', '是一种', 'is an', '一个空间连通而另一个不连通，就不可能同胚。', 'A connected space cannot be homeomorphic to a disconnected one.'),
      link('homotopy', 'continuous', '比较', 'compares', '同伦给出一族随参数连续变化的映射，两端是要比较的映射。', 'A homotopy joins the maps being compared by a continuously varying family of maps.'),
    ],
  },
  'atlas:foundations-computation': {
    nodes: [
      idea('system', '形式系统', 'Formal system', '把符号、公式和推演规则写清，才能分别问哪些话有意义、哪些话能证明、哪些问题可以机械地判定。', 'Specify the symbols, syntax and rules to distinguish what can be stated, proved or decided mechanically.', 'logic:first-order-formula', 'logic:formal-proof'),
      idea('axiom', '公理', 'Axioms', '一个理论里，哪些公式可以直接作为推演的出发点？', 'Which formulas may serve as starting points for a derivation in a theory?', 'logic:formal-proof'),
      idea('proof', '证明', 'Proofs', '从前提走到结论，每一步依据什么规则？', 'What justifies each step from assumptions to conclusion?', 'logic:formal-proof'),
      idea('model', '模型', 'Models', '给符号赋予解释，并检验一个结构是否满足所讨论的理论。', 'Interpret the symbols and ask whether a structure satisfies the given theory.', 'logic:structure'),
      idea('algorithm', '算法', 'Algorithms', '能不能把求解步骤写成可重复执行的有限指令？还要追问它对哪些输入会停机。', 'Can the method be described by finite, repeatable instructions? For which inputs does it halt?', 'cross:computational-algebra'),
      idea('set', '集合', 'Sets', '把对象收在一起，便能进一步讨论它们之间的关系、函数和大小。', 'Collecting objects lets us study relations, functions and cardinality.', 'set:set', 'atlas:set-theory'),
      idea('decision', '可判定性', 'Decidability', '能否对每个合法输入都在有限步内给出正确的是或否？', 'Is there a procedure that halts with the right yes or no answer on every valid input?', 'cross:computational-number-theory'),
    ],
    edges: [
      link('system', 'axiom', '可指定', 'can specify', '在公理化系统里，选定的公理可以直接用于推导。', 'An axiomatic system specifies formulas that can be used directly in derivations.'),
      link('system', 'proof', '规定规则', 'governs', '一行是否能从前面几行推出，要按所选系统的推理规则核对。', 'Check each inference against the rules of the chosen system.'),
      link('model', 'axiom', '满足', 'satisfy', '一个结构是给定公理系的模型，意味着其中每条公理在这个结构里都成立。', 'A model of a theory satisfies all of its axioms.'),
      link('model', 'system', '解释', 'interpret', '在一阶理论中，模型给出论域以及常量、函数和关系符号的解释。', 'In first-order logic, a model supplies a domain and interpretations of constants, functions and relations.'),
      link('algorithm', 'system', '可检查', 'can check', '若公理和规则可有效核验，算法就能检查一份给定的有限推导。判断是否存在证明是另一个问题。', 'With effectively checkable axioms and rules, an algorithm can verify a given finite derivation. Deciding whether a proof exists is a different problem.'),
      link('set', 'model', '提供论域', 'underlie', '通常的一阶结构以非空集合作为论域。', 'An ordinary first-order structure has a nonempty set as its domain.'),
      link('decision', 'algorithm', '要求', 'requires', '判定算法要在每个合法输入上停机并正确作答。', 'A decision algorithm must halt and answer correctly on every valid input.'),
    ],
  },
  'atlas:number-theory': {
    nodes: [
      idea('integers', '整数', 'Integers', '整数可以相加、相乘。反过来追问，一个整数怎样分解，哪些整数满足同一个方程？', 'Integers can be added and multiplied. How do they factor, and which integers solve a given equation?', 'cross:algebraic-number-theory'),
      idea('divisibility', '整除', 'Divisibility', '能否把一个整数写成另一个整数的整数倍？', 'Can one integer be written as an integer multiple of another?', 'cross:algebraic-number-theory'),
      idea('congruence', '同余', 'Congruence', '固定正整数模数，把除以它余数相同的整数看作一类。', 'For a fixed positive modulus, group integers by their remainders.', 'cross:additive-combinatorics'),
      idea('prime', '素数', 'Primes', '大于 1 的整数中，哪些只有 1 和自身两个正因数？', 'Which integers greater than one have only one and themselves as positive divisors?', 'cross:analytic-number-theory'),
      idea('equation', '整数方程', 'Integer equations', '方程在实数里有解，在整数里也有解吗？', 'If an equation has a real solution, must it also have an integer solution?', 'cross:arithmetic-geometry'),
    ],
    edges: [
      link('divisibility', 'integers', '联系', 'relates', '若 b = ak 且 k 是整数，就说 a 整除 b。', 'The integer a divides b if b = ak for an integer k.'),
      link('congruence', 'integers', '分类', 'partitions', '模 3 时，整数分成余数为 0、1、2 的三类。', 'Modulo three, the remainder classes are zero, one and two.'),
      link('divisibility', 'congruence', '刻画', 'defines', '模 m 同余，等价于 m 整除这两个整数的差。这里 m 为正整数。', 'Two integers are congruent modulo a positive integer m precisely when m divides their difference.'),
      link('prime', 'integers', '用于分解', 'factor', '每个大于 1 的整数都能分解为素数之积，忽略次序后分解唯一。', 'Every integer greater than one is a product of primes, uniquely up to order.'),
      link('equation', 'integers', '在其中求解', 'seek', '整数方程 x² = 2 没有整数解，尽管它有实数解。', 'The equation x² = 2 has real solutions but no integer solution.'),
    ],
  },
  'atlas:discrete': {
    nodes: [
      idea('structures', '离散结构', 'Discrete structures', '安排座位、连接城市、选择一组互不冲突的任务，都要先弄清有哪些对象和约束。', 'Seating plans, city networks and task selection start with objects and constraints.', 'cross:discrete-geometry'),
      idea('counting', '计数', 'Counting', '给定约束，一共有多少种不同的安排？', 'How many arrangements meet the constraints?', 'cross:analytic-combinatorics'),
      idea('graph', '图', 'Graphs', '用顶点表示对象，用边表示它们之间的联系。', 'Vertices represent objects and edges encode connections.', 'cross:probabilistic-combinatorics'),
      idea('optimization', '最优化', 'Optimization', '所有可行方案中，哪一个的代价最小或收益最大？', 'Which feasible solution has the smallest cost or greatest reward?', 'cross:graph-algorithms'),
      idea('algorithm', '算法', 'Algorithms', '把求解过程写成可执行的步骤，还可以追问需要多少时间和空间。', 'Describe executable steps, then ask how much time and space they need.', 'cross:graph-algorithms'),
    ],
    edges: [
      link('counting', 'structures', '统计个数', 'counts', '例如，n 个不同对象的排列共有 n! 种。', 'For example, n distinct items have n! orderings.'),
      link('graph', 'structures', '是一种', 'are', '图用一组顶点及其间的边记录离散关系。', 'A graph records discrete relationships using vertices and edges.'),
      link('optimization', 'structures', '选优', 'optimizes', '给每条候选路线一个代价，就能比较可行路线并寻找最优解。', 'Assigning costs to feasible routes lets us compare them and look for an optimum.'),
      link('algorithm', 'structures', '处理', 'process', '遍历一张有限图时，可以逐步记录已到达的顶点。', 'A finite graph traversal can track which vertices have been reached.'),
      link('algorithm', 'optimization', '求解', 'solve', '例如在有限连通无权图上，广度优先搜索能求出从起点到各点的最少边数。', 'In a finite connected unweighted graph, breadth-first search finds the minimum number of edges from the source to every vertex.'),
    ],
  },
  'atlas:probability-statistics': {
    nodes: [
      idea('distribution', '概率分布', 'Distribution', '知道可能出现哪些结果后，还要说明各类结果出现的概率。反过来，也能从观测数据推断分布。', 'Which outcomes are possible, and how likely are they? Conversely, what can observations tell us about the distribution?', 'cross:monte-carlo'),
      idea('variable', '随机变量', 'Random variables', '给每个随机结果记一个数。例如掷两枚硬币，记录正面出现的次数。', 'Assign a number to each outcome, such as the number of heads in two coin tosses.', 'cross:probabilistic-combinatorics'),
      idea('sample', '样本', 'Samples', '从所研究的总体取得一组数据。抽样方式会影响可以作出的推断。', 'A sample provides observations from a population. The sampling scheme affects what we can infer.', 'cross:monte-carlo'),
      idea('expectation', '期望', 'Expectation', '在有限情形下，用各结果出现的概率加权平均随机变量的取值。', 'For finitely many possible values, average them with their probabilities as weights.', 'cross:random-walks-groups'),
      idea('inference', '统计推断', 'Inference', '从有限样本估计未知参数、检验假设，还要说明结论的不确定性。', 'Use a finite sample to estimate parameters or test hypotheses, and quantify uncertainty.', 'cross:monte-carlo'),
      idea('process', '随机过程', 'Stochastic processes', '把不同时间的随机变量放在一起，研究它们怎样共同变化。', 'Study how a family of random variables indexed by time evolves jointly.', 'cross:stochastic-analysis', 'cross:random-walks-groups'),
    ],
    edges: [
      link('variable', 'distribution', '具有', 'have', '两枚独立公平硬币的正面数取 0、1、2 的概率依次为 1/4、1/2、1/4。', 'For two independent fair coins the head count is zero, one or two with probabilities 1/4, 1/2 and 1/4.'),
      link('distribution', 'sample', '可抽取', 'generates', '例如从同一个分布独立抽取 n 次，就得到一组独立同分布的样本。', 'Drawing independently n times from one distribution gives an independent, identically distributed sample.'),
      link('distribution', 'expectation', '决定', 'determines', '若期望存在，实值随机变量的分布就能确定它的期望。', 'When it exists, the expectation of a real random variable is determined by its distribution.'),
      link('inference', 'distribution', '估计', 'estimates', '可以用样本中落在某个区间的比例，估计总体落在该区间的概率。', 'The sample fraction in an interval can estimate its probability in the population.'),
      link('sample', 'inference', '提供数据', 'inform', '样本是推断的依据。样本怎样取得，决定了估计能否推广到目标总体。', 'How the sample was drawn matters when extending an estimate to a population.'),
      link('process', 'variable', '按时刻给出', 'index', '固定一个时刻观察，随机过程就给出该时刻的随机变量。', 'At each fixed time a stochastic process gives a random variable.'),
    ],
  },
}

// A positive filter limits linked examples, never the concepts that define
// the field. The caller handles an empty result before requesting an overview.
export function fieldOverview(id: string, compact: boolean, allowed?: ReadonlySet<string>): Overview | undefined {
  const guide = overviews[id]
  if (!guide) return undefined
  const selected = compact ? guide.nodes.slice(0, 5) : guide.nodes
  const nodes = allowed ? selected.map(n => ({...n, examples:n.examples.filter(example => allowed.has(example))})) : selected
  const visible = new Set(nodes.map(n => n.key))
  return {...guide, nodes, edges:guide.edges.filter(e => visible.has(e.from) && visible.has(e.to))}
}
