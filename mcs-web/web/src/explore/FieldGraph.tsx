import type { CSSProperties } from 'react'
import type { AtlasCamera, AtlasNode, AtlasSize } from '../../../shared/mcs-atlas.mjs'
import type { Explorer } from './useExplore'
import type { Edge, Entry } from './model'
import { fieldTitle, type branchGraph } from './fieldGraphModel'
import type { Connection, Idea, Overview } from './fieldOverviews'

type Point = { x: number, y: number }
type Frame = ReturnType<typeof fieldFrame>
export type MapGraph = ({scope: 'overview'} & Overview)
  | ({scope: 'branch' | 'filtered'} & ReturnType<typeof branchGraph>)
export type GuidePick = Idea | Connection

// The whole drawing moves with the field. Reserve its footprint before placing
// surrounding branch names. Cap distances, not font sizes, during deep zoom.
export function fieldFrame(field: AtlasNode, camera: AtlasCamera, size: AtlasSize, compact: boolean, wings: boolean) {
  const x = (field.x + field.w / 2) * camera.scale + camera.x
  const y = (field.y + field.h / 2) * camera.scale + camera.y
  const short = compact && size.height < 380
  const spread = field.w * camera.scale * (field.depth === 2 ? .4 : .205)
  const rx = wings ? Math.min(size.width * .285, Math.max(288, spread))
    : short ? Math.min(size.width * .235, Math.max(110, size.width / 2 - 198)) : size.width * .235
  const dx = wings ? rx * .5 : rx
  // Leave branch rows between the graph and toolbars without squeezing the
  // centre into the lower edge labels on a short portrait phone.
  const margin = compact && size.height > size.width ? 196 : 115
  const ry = Math.min(size.height * .205, Math.max(size.height > size.width ? 84 : 42, size.height/2 - margin),
    dx * 1.5, Math.max(compact ? 110 : 92, field.h * camera.scale * (field.depth === 2 ? .22 : .099)))
  const label = Math.min(size.width * .44, short ? 138 : 178, dx * 1.92)
  const coreLabel = Math.max(short ? 158 : 96, Math.min(228, dx * 1.12))
  const points = [{x,y}, {x:x-dx,y:y-ry}, {x:x+dx,y:y-ry}, {x:x-dx,y:y+ry},
    {x:x+dx,y:y+ry}, {x:x-rx,y}, {x:x+rx,y}]
  const band = (w:number,h:number) => ({x:x-w, y:y-h, w:2*w, h:2*h})
  // Leave space beside the centre for branch names on portrait screens.
  const row = band(dx + label/2, 38)
  const bounds = wings
    ? [band(dx + label/2, ry+56), band(rx + label/2, 57), band(rx*.9, ry*.8)]
    : [band(dx+(short ? 30 : 44), ry), {...row, y:y-ry-56}, {...row, y:y+ry-20}]
  return {points, label, coreLabel, compact, bounds, ry}
}

function connection(a: Point, b: Point, origin: Point, compact: boolean) {
  // When a ray leaves a point whose label is below it, start nearly
  // horizontally. This keeps the line out of the text, including in English.
  const [p,q] = b.y === origin.y ? [b,a] : [a,b]
  const dx = q.x-p.x, dy = q.y-p.y
  const side = p.y === origin.y && dy !== 0
  const c = side
    ? {x:p.x+dx*.9, y:p.y+Math.sign(dy)*6}
    : {x:p.x+dx*.5 + Math.sign(p.x-origin.x)*Math.abs(dy)*.11,
       y:p.y+dy*.5 + Math.sign(p.y-origin.y)*Math.min(16,Math.abs(dx)*.05)}
  const inset = (point:Point, distance:number) => {
    if (side && point === p) {
      return {x:p.x+Math.sign(dx)*distance, y:p.y+Math.sign(dy)*(p===origin ? 7 : 4)}
    }
    if (side && point === q) {
      return {x:q.x-Math.sign(dx)*5, y:q.y-Math.sign(dy)*distance}
    }
    const t = distance/Math.max(1,Math.hypot(c.x-point.x,c.y-point.y))
    return {x:point.x+(c.x-point.x)*t, y:point.y+(c.y-point.y)*t}
  }
  const start = inset(a, a===origin ? 18 : 10), end = inset(b, b===origin ? 19 : 12)
  const d = `M${start.x},${start.y} Q${c.x},${c.y} ${end.x},${end.y}`
  const angle = Math.atan2(end.y-c.y, end.x-c.x)*180/Math.PI
  // Separate the two labels where a wing and the centre meet the same dot.
  // On phones, keep the lower pair clear of two-line centre titles.
  const along = p !== origin ? .43 : compact && dy > 0 ? .86 : .65
  const t = side ? (a === p ? along : 1-along) : .5
  const at = (key:'x'|'y') => (1-t)**2*start[key] + 2*t*(1-t)*c[key] + t**2*end[key]
  return {d, arrow: `translate(${end.x} ${end.y}) rotate(${angle})`, x:at('x'), y:at('y')}
}

type Props = {
  field: AtlasNode, frame: Frame, graph: MapGraph, explorer: Explorer,
  onOpen: (node: Entry, relationId?: string) => void,
  onGuide: (selection: GuidePick, trigger: HTMLElement | SVGElement) => void, activeGuide: GuidePick | null,
  moved: () => boolean
}

export function FieldGraph({field, frame, graph, explorer:x, onOpen, onGuide, activeGuide, moved}: Props) {
  const {points, label, compact} = frame
  const nodes = graph.scope === 'overview'
    ? graph.nodes.map(idea => ({id:idea.key, name:x.pick(idea.title), idea, entry:undefined}))
    : graph.nodes.map(entry => ({id:entry.id, name:fieldTitle(entry, x.locale), entry, idea:undefined}))
  const active = graph.scope === 'overview'
    ? activeGuide && 'key' in activeGuide ? activeGuide.key : null
    : x.hover?.id ?? x.active
  const size = (index:number) => {
    const p = points[index], above = index === 1 || index === 2
    const width = index ? (index > 4 ? Math.min(frame.coreLabel * .92, label) : label) : frame.coreLabel
    const height = index ? 68 : !nodes.length ? 100 : compact ? 74 : 94
    return { x: p.x-width/2, y: p.y-(above ? height-11 : index ? 11 : 16), width, height }
  }
  function link(e: Edge | Connection) {
    const i = nodes.findIndex(n=>n.id===e.from), j = nodes.findIndex(n=>n.id===e.to)
    const curve = connection(points[i], points[j], points[0], compact)
    const related = active===e.from || active===e.to || activeGuide===e
    const guide = 'verb' in e
    const id = guide ? e.from+'-'+e.to : e.id
    const kind = guide ? 'guide' : e.kind
    const verb = guide ? x.pick(e.verb) : x.label(e.kind)
    const title = guide ? [nodes[i].name, verb, nodes[j].name].join(' ')
      : nodes[i].name+' → '+nodes[j].name+' · '+verb
    function open(trigger: SVGGElement) {
      if (guide) onGuide(e, trigger)
      else if (nodes[j].entry) onOpen(nodes[j].entry, e.id)
    }
    return <g key={id} data-field-edge={guide ? undefined : id} data-idea-link={guide ? id : undefined}
      data-from={e.from} data-to={e.to} data-kind={kind}
      className={'field-edge is-'+kind} data-active={related} role="button" tabIndex={0}
      aria-label={title} onClick={event=>{if (!event.detail || !moved()) open(event.currentTarget)}}
      onKeyDown={event=>{if (event.key==='Enter' || event.key===' ') {event.preventDefault();open(event.currentTarget)}}}>
      <title>{title}</title>
      <path d={curve.d} className="field-edge-hit"/>
      <path d={curve.d} className="field-edge-line"/>
      <path d="M0,0 -10,-4 -8,0 -10,4 Z" transform={curve.arrow} className="field-edge-tip"/>
      {kind !== 'hardPrereq' && <text x={curve.x} y={curve.y+4} textAnchor="middle">{verb}</text>}
    </g>
  }
  const hasPrereq = graph.scope !== 'overview' && graph.edges.some(e => e.kind === 'hardPrereq')
  const title = graph.scope === 'overview' ? x.t('学科导览','Field overview')
    : graph.scope === 'filtered' ? x.t('筛选结果','Filter results') : x.t('分支核心节点与关系','Branch concepts and relations')
  return <g className="field-graph" data-field-graph={field.id} data-scope={graph.scope} data-compact={compact}
    role="group" aria-label={x.pick(field.title)+' · '+title}
    style={{'--field-color':field.color} as CSSProperties}>
    {hasPrereq && <g className="field-key" transform={'translate('+(points[0].x + (x.locale === 'en' ? compact ? 6 : 18 : 0))+' '+(points[0].y-frame.ry*.67)+')'} aria-hidden="true">
      <text x="-19" y="4" textAnchor="end">{x.t('先修', compact ? 'Prereq.' : 'Prerequisite')}</text>
      <path d="M-12,0 H12 M7,-3 L12,0 7,3"/>
      <text x="19" y="4">{x.t('后续','Next')}</text>
    </g>}
    {graph.edges.map(link)}
    {nodes.map(({id,name,idea,entry},i) => <foreignObject key={id} {...size(i)}>
      <button type="button" className="field-point" data-field-idea={idea?.key} data-field-entry={entry?.id}
        data-source={entry?.ref.source} data-core={i===0} data-above={i===1||i===2}
        data-match={entry && x.result.active ? x.result.ids.has(id) : undefined}
        aria-pressed={idea ? activeGuide===idea : x.selected.has(id)} aria-label={name}
        {...(entry ? x.events(id) : {})}
        onClick={e=>{
          if ((e.detail && moved()) || x.suppress.current>Date.now()) return
          if (idea) onGuide(idea, e.currentTarget)
          else if (e.ctrlKey||e.metaKey) x.multi(id)
          else onOpen(entry)
        }}>
        <i aria-hidden="true"/><strong>{name}</strong>
        {i===0 && graph.scope==='filtered' && <small>{title}</small>}
      </button>
    </foreignObject>)}
    {!nodes.length && <foreignObject {...size(0)}>
      <div className="field-point" data-core="true">
        <i aria-hidden="true"/><strong>{x.pick(field.title)}</strong>
        <small>{x.t('没有匹配的节点','No matching nodes')}</small>
      </div>
    </foreignObject>}
  </g>
}
