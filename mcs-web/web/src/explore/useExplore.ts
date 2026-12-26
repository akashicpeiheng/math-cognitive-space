import {useEffect,useMemo,useRef,useState} from 'react'
import {useI18n} from '../i18n'
import {useApi} from '../api'
import {BREAKPOINT,mediaMax} from '../breakpoints'
import {MCS_RELATIONS,MCS_SCALES} from '../mcs-ui'
import {defaults,evaluate,labels,prepare,toggle,type Entry,type Index,type Snapshot,type Filters} from './model'
import { readNetworkDraft } from '../network-draft'
import './explore.css'

export function readJSON(key:string,session=false){
  try{return JSON.parse((session?sessionStorage:localStorage).getItem(key)??'null')}catch{return null}
}
function restore(raw:Partial<Snapshot>|null):Snapshot{
  if(!raw||typeof raw!=='object')return defaults
  const filters:Filters={}
  for(const [k,v] of Object.entries(raw.filters??{}))if(Array.isArray(v)&&/^[a-z]+$/.test(k))filters[k]=v.filter(x=>typeof x==='string').slice(0,600)
  return {...defaults,filters,selected:Array.isArray(raw.selected)?raw.selected.filter(v=>typeof v==='string').slice(0,600):[],
    reader:typeof raw.reader==='string'?raw.reader:'',document:typeof raw.document==='string'?raw.document:'',
    anchor:typeof raw.anchor==='string'?raw.anchor:'',query:typeof raw.query==='string'?raw.query:'',
    panel:['filters','tree','results','search','views','selection'].includes(raw.panel??'')?raw.panel!:'',
    tab:['body','relations','methods','formal'].includes(raw.tab??'')?raw.tab!:'body',
    mode:raw.mode==='only'||raw.mode==='heat'?raw.mode:'highlight',sheet:raw.sheet==='full'||raw.sheet==='small'?raw.sheet:'half',
    study:raw.study===true,scroll:Number.isFinite(raw.scroll)?raw.scroll!:0,width:Math.max(310,Math.min(980,Number(raw.width)||478))}
}

export function useExplore(mode:'atlas'|'objects'|'build'){
  const {pick,locale,hrefFor}=useI18n()
  const t=(zh:string,en:string)=>locale==='zh'?zh:en
  const response=useApi<Index>('/ontology/mcs-explore')
  const db=useMemo(()=>prepare(response.data),[response.data])
  const key='mcs-explore/1/'+mode
  const [s,set]=useState<Snapshot>(()=>{
    const state=window.history.state
    if(state?.usr?.explore)return restore(state.usr.explore)
    if(location.hash.startsWith('#atlas='))try{return restore(JSON.parse(decodeURIComponent(location.hash.slice(7))).explore)}catch{return defaults}
    if(location.hash||location.search&&!state?.key)return defaults
    return restore(state?.explore??readJSON(key,true))
  })
  const [immersive,setImmersive]=useState(false)
  const [note,notify]=useState('')
  const [link,setLink]=useState('')
  const [preview,stage]=useState<string[]>([])
  const [hover,hint]=useState<{id:string,x:number,y:number}|null>(null)
  const [menu,popup]=useState<typeof hover>(null)
  const [line,mark]=useState(0)
  const [relationFocus,focusRelation]=useState('')
  const [past,history]=useState<Snapshot[]>([])
  const scroll=useRef(s.scroll)
  const patch=(change:Partial<Snapshot>)=>set(prev=>({...prev,...change}))
  const snapshot=()=>({...s,scroll:scroll.current})
  const label=(name:string)=>pick(db.names[name]??labels[name]??MCS_RELATIONS[name]??(MCS_SCALES as Record<string,{zh:string,en:string}>)[name]??{zh:name,en:name})
  const name=(n:Entry)=>locale==='en'?n.en||n.title:n.zh
  const active=s.reader||s.selected.at(-1)||''
  const result=useMemo(()=>evaluate(db,s.filters,s.anchor||active),[db,s.filters,s.anchor,active])
  const selected=new Set(s.selected)
  const reader=db.byId.get(s.reader)
  const close=()=>{patch({reader:'',document:'',sheet:'half'});mark(0);focusRelation('');scroll.current=0}
  function open(id:string,tab='body',focus=0,options:{preserveSelection?:boolean,relationId?:string}={}){
    const n=db.byId.get(id)
    if(!n){notify(t('引用已失效','Missing reference'));return}
    if(s.reader&&s.reader!==id)history(a=>[...a.slice(-39),snapshot()])
    const document=n.scale?n.readings.find(k=>k.from===id)?.to??id:id
    scroll.current=0;mark(focus);focusRelation(options.relationId??'');hint(null);popup(null)
    patch({reader:id,document,tab,...(options.preserveSelection?{}:{selected:[id]}),panel:'',query:'',sheet:s.sheet==='full'?'full':'half',scroll:0})
  }
  function back(){
    const prev=past.at(-1)
    if(prev){history(a=>a.slice(0,-1));scroll.current=prev.scroll;mark(0);focusRelation('');set(prev)}
  }
  function multi(id:string){hint(null);focusRelation('');patch({selected:toggle(s.selected,id),panel:'selection',reader:'',query:''})}
  function filter(key:string,value:string){
    const values=toggle(s.filters[key]??[],value)
    patch({filters:{...s.filters,[key]:values},...(key==='prereq'?{anchor:values.length?s.anchor||active:''}:{})})
  }
  function distribute(id:string){
    patch({filters:{method:[id]},study:!!db.methods.find(m=>m.id===id)?.study,panel:'results',reader:'',query:''})
  }
  const timer=useRef<number>(0),suppress=useRef(0)
  function events(id:string){
    const cancel=()=>window.clearTimeout(timer.current)
    return {
      onPointerEnter:(e:React.PointerEvent)=>{if(e.pointerType!=='touch'&&!e.buttons)hint({id,x:e.clientX,y:e.clientY})},
      onPointerLeave:()=>{cancel();hint(null)},
      onPointerDown:(e:React.PointerEvent)=>{
        cancel();hint(null)
        if(e.pointerType==='touch'&&e.isPrimary)timer.current=window.setTimeout(()=>{popup({id,x:e.clientX,y:e.clientY});suppress.current=Date.now()+800},540)
      },onPointerUp:cancel,onPointerCancel:cancel,
      onPointerMove:(e:React.PointerEvent)=>{if(e.buttons&&(Math.abs(e.movementX)+Math.abs(e.movementY)>2))cancel()},
      onContextMenu:(e:React.MouseEvent)=>{e.preventDefault();hint(null);if(e.ctrlKey){multi(id);suppress.current=Date.now()+400;return}popup({id,x:e.clientX,y:e.clientY})},
      onDoubleClick:()=>patch({sheet:'full'})
    }
  }
  const currentBuild=()=>window.history.state?.usr?.mcsOtherView?.state?.mcsBuild?.graph??readNetworkDraft()
  const persist=useRef(snapshot)
  persist.current=snapshot
  useEffect(()=>{
    const save=()=>{try{sessionStorage.setItem(key,JSON.stringify(persist.current()))}catch{}}
    window.addEventListener('pagehide',save)
    return ()=>{save();window.removeEventListener('pagehide',save);clearTimeout(timer.current)}
  },[key])
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!/INPUT|TEXTAREA|SELECT/.test((e.target as Element)?.tagName)){
        e.preventDefault();patch({panel:'search'});requestAnimationFrame(()=>document.querySelector<HTMLInputElement>(matchMedia(mediaMax(BREAKPOINT.phone)).matches?'.x-phone-search input':'.x-search input')?.focus())
      }
      if(e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open], [data-field-guide], .mcs-workspace:not(.mcs-atlas-workspace) .mcs-notice'))return
      if(document.querySelector('.mcs-workspace:not(.mcs-atlas-workspace) .mcs-inspector') && !document.querySelector('.x-reader, .x-panel'))return
      if(menu)popup(null)
      else if(preview.length)stage([])
      else if(link)setLink('')
      else if(s.panel)patch({panel:'',query:''})
      else if(s.reader&&s.sheet==='full')patch({sheet:'half'})
      else if(s.reader)close()
      else if(s.selected.length)patch({selected:[]})
      else if(immersive)setImmersive(false)
      else return
      e.preventDefault();e.stopPropagation()
    }
    window.addEventListener('keydown',onKey,true)
    return ()=>window.removeEventListener('keydown',onKey,true)
  })
  useEffect(()=>{if(note){const id=setTimeout(()=>notify(''),5000);return()=>clearTimeout(id)}},[note])
  useEffect(()=>{
    if(!response.data)return
    if(s.reader&&!db.byId.has(s.reader)||s.selected.some(id=>!db.byId.has(id))){
      notify(t('内容已变化，部分引用不可用','Some references are no longer available'))
      patch({reader:reader?.id??'',selected:s.selected.filter(id=>db.byId.has(id))})
    }
  },[response.data])
  return {s,set,restore:(value:Snapshot)=>{const next=restore(value);scroll.current=next.scroll;focusRelation('');set(next)},patch,close,reader,open,active,selected,filter,distribute,db,response,result,t,pick,locale,label,name,hrefFor,
    multi,stage,preview,events,menu,popup,hover,hint,suppress,line,mark,relationFocus,immersive,setImmersive,note,notify,link,setLink,scroll,snapshot,back,past,currentBuild,mode}
}
export type Explorer=ReturnType<typeof useExplore>
