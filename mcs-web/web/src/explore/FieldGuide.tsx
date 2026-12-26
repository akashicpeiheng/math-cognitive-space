import { useEffect, useRef } from 'react'
import type { AtlasNode } from '../../../shared/mcs-atlas.mjs'
import { MCS_CROSS_FIELDS } from '../../../shared/mcs-crossfields.mjs'
import type { Explorer } from './useExplore'
import type { Connection, Idea, Overview } from './fieldOverviews'

type Props = {
  field: AtlasNode, overview: Overview, selection: Idea | Connection, explorer: Explorer,
  byId: Record<string, AtlasNode>, onSelect: (idea: Idea) => void,
  onExample: (id: string) => void, onClose: () => void,
}

// A guide has no M/L identity. Only the explicitly linked examples may open
// the reader, a sourced crossing, or a branch of the atlas.
export function FieldGuide({field, overview, selection, explorer:x, byId, onSelect, onExample, onClose}: Props) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    panel.current?.focus({preventScroll:true})
    panel.current?.scrollTo(0,0)
  }, [selection])
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [onClose])
  const node = (key:string) => overview.nodes.find(n=>n.key===key)!
  const endpoints = 'verb' in selection ? [node(selection.from),node(selection.to)] : []
  const title = 'verb' in selection
    ? [x.pick(endpoints[0].title),x.pick(selection.verb),x.pick(endpoints[1].title)].join(' ')
    : x.pick(selection.title)
  const examples = 'examples' in selection ? selection.examples.flatMap(id => {
    const entry = x.db.byId.get(id)
    if (entry) {
      const branch = x.pick(entry.branchName)
      const type = entry.body || entry.scale ? branch : branch+' · '+x.label('empty')
      return [{id, name:x.name(entry), type}]
    }
    const branch = byId[id]
    if (branch) return [{id, name:x.pick(branch.title), type:x.t('分支','Branch')}]
    const cross = MCS_CROSS_FIELDS.find(item => item.id===id)
    return cross ? [{id, name:x.pick(cross.title), type:x.t('交叉方向','Intersection')}] : []
  }) : []
  // Keep the selected point or relation visible when opening its explanation.
  const keys = 'verb' in selection ? [selection.from, selection.to] : [selection.key]
  const onRight = [2,4,6].some(i => keys.includes(overview.nodes[i]?.key))
  const below = keys.some(key => overview.nodes[3]?.key === key || overview.nodes[4]?.key === key)
  return <aside ref={panel} tabIndex={-1} className="mcs-atlas-detail mcs-atlas-cross-detail field-guide-detail"
    aria-label={x.t('学科导览','Field overview')} data-field-guide={field.id}
    data-left={onRight} data-top={below}>
    <small>{x.pick(field.title)} · {x.t('学科导览','Field overview')}</small>
    <strong>{title}</strong>
    <p>{x.pick(selection.note)}</p>
    {endpoints.length>0 && <div className="mcs-atlas-related">
      <span>{x.t('相关概念','Related concepts')}</span>
      {endpoints.map(idea=><button type="button" key={idea.key} onClick={()=>onSelect(idea)}>{x.pick(idea.title)} →</button>)}
    </div>}
    {examples.length>0 && <div className="mcs-atlas-related">
      <span>{x.t('延伸阅读与分支','Explore further')}</span>
      {examples.map(({id,name,type})=><button type="button" key={id} data-guide-example={id}
        onClick={()=>onExample(id)}>{name} <small>{type}</small> →</button>)}
    </div>}
    {overview.sources && <details>
      <summary>{x.t('参考来源','Sources')}</summary>
      {overview.sources.map(url=><a key={url} href={url} target="_blank" rel="noreferrer">
        {url.split('/').at(-1)?.replaceAll('_',' ')} · Encyclopedia of Mathematics ↗
      </a>)}
    </details>}
    <button type="button" className="mcs-icon-button" aria-label={x.t('关闭学科导览','Close field overview')} onClick={onClose}>×</button>
  </aside>
}
