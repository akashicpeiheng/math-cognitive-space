import type { Edge, Entry, Pair } from './model'

// D 层的选读顺序。第一项居中，接着是左上、右上、左下、右下和两翼。
// 只给出已有 ID，连线、类型和方向一律回查本次公共索引。
const branchAnchors: Record<string, string[]> = {
  'atlas:differential-geometry': [
    'learn:tdg:smooth-manifold', 'learn:tdg:top-manifold', 'learn:tdg:tangent',
    'learn:tdg:smooth-atlas', 'learn:tdg:forms', 'learn:tdg:local-euclidean', 'learn:tdg:cotangent',
  ],
  'atlas:group-theory': [
    'group:group-concept', 'group:subgroup', 'group:perm', 'group:homomorphism',
    'group:action', 'group:normal-subgroup', 'group:cayley',
  ],
  'atlas:point-set-topology': [
    'top:space', 'top:compactness', 'top:continuous-map', 'top:connectedness',
    'top:homeomorphism', 'dg:metric-space', 'gt:separation-axioms',
  ],
}

// 这里只缩短图上的名称，阅读栏仍按原 ID 打开完整条目。
const shortTitles: Record<string, Pair> = {
  'learn:tdg:smooth-manifold': { zh: '光滑流形', en: 'Smooth manifold' },
  'learn:tdg:top-manifold': { zh: '拓扑流形', en: 'Topological manifold' },
  'learn:tdg:smooth-atlas': { zh: '光滑图册', en: 'Smooth atlas' },
  'learn:tdg:tangent': { zh: '切空间', en: 'Tangent space' },
  'learn:tdg:cotangent': { zh: '点态余切空间', en: 'Cotangent space' },
  'learn:tdg:forms': { zh: '微分形式', en: 'Differential forms' },
  'learn:tdg:local-euclidean': { zh: '局部欧氏性', en: 'Locally Euclidean' },
}

export function fieldTitle(entry: Entry, locale: string) {
  const title = shortTitles[entry.id]
  return locale === 'en' ? title?.en ?? entry.en ?? entry.title : title?.zh ?? entry.zh
}

function selectNodes(preferred: string[], pool: Map<string, Entry>, links: Edge[], limit: number) {
  const nodes = preferred.flatMap(id => pool.get(id) ?? []).slice(0, limit)
  if (nodes.length === limit || nodes.length === pool.size) return nodes
  // 索引不全或启用「仅看匹配」时，优先补入有正文且相邻的条目。
  // 身份始终取 ID，同名条目不合并。
  const neighbors = new Map<string, Set<string>>()
  for (const { from, to } of links) {
    if (!neighbors.has(from)) neighbors.set(from, new Set())
    if (!neighbors.has(to)) neighbors.set(to, new Set())
    neighbors.get(from)!.add(to)
    neighbors.get(to)!.add(from)
  }
  const used = new Set(nodes.map(n => n.id))
  const ranked = [...pool.values()].sort((a, b) =>
    Number(neighbors.has(b.id)) - Number(neighbors.has(a.id))
    || Number(b.body) - Number(a.body)
    || (neighbors.get(b.id)?.size ?? 0) - (neighbors.get(a.id)?.size ?? 0)
    || a.id.localeCompare(b.id, 'en'))
  while (nodes.length < limit && used.size < pool.size) {
    const next = ranked.find(n => !used.has(n.id) && nodes.some(other => neighbors.get(n.id)?.has(other.id)))
      ?? ranked.find(n => !used.has(n.id))!
    nodes.push(next)
    used.add(next.id)
  }
  return nodes
}

// 同一对端点在主图只画一种关系，优先级限定在展示层。
const kinds = ['deduction', 'application', 'duality', 'scaling', 'bridge', 'hardPrereq', 'softPrereq', 'analogy', 'crossDomain']

// 学科层只能使用 fieldOverviews 的导览。分支入口必须按 branch 精确匹配，
// 不能把“当前只有这一个分支有内容”当作学科与分支同一的证据。
export function hasBranchGraph(id: string) {
  return Object.hasOwn(branchAnchors, id)
}

export function branchGraph(branch: string, entries: Entry[], relations: Edge[], limit: 5 | 7) {
  if (!hasBranchGraph(branch)) return {nodes: [], edges: []}
  const pool = new Map(entries.filter(n => n.branch === branch).map(n => [n.id, n]))
  // 排除讲解引用和成员归属。联合前提不能被画成单个前提的推导。
  const links = relations.filter(e => e.from !== e.to && pool.has(e.from) && pool.has(e.to)
    && kinds.includes(e.kind) && !e.premises?.some(id => id !== e.from))
  const nodes = selectNodes(branchAnchors[branch], pool, links, limit)
  // 只画经过中心或沿外圈相邻的边，穿过标题的长连线留给关系页签。
  const ring = nodes.length > 5 ? [1, 2, 6, 4, 3, 5] : [1, 2, 4, 3]
  const visible = new Map(nodes.map((n, i) => [n.id, i]))
  const candidates = links.filter(e => visible.has(e.from) && visible.has(e.to))
  candidates.sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || a.id.localeCompare(b.id, 'en'))
  const edges: Edge[] = []
  for (const e of candidates) {
    const i = visible.get(e.from)!, j = visible.get(e.to)!
    const distance = Math.abs(ring.indexOf(i) - ring.indexOf(j))
    if (i && j && distance !== 1 && distance !== ring.length - 1) continue
    if (edges.some(k => k.from === e.from && k.to === e.to || k.to === e.from && k.from === e.to)) continue
    edges.push(e)
  }
  return { nodes, edges }
}
