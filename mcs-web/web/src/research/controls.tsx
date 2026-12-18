import { useId,useLayoutEffect,useRef,type ReactNode } from 'react';
import { useI18n } from '../i18n';
import type { Lang } from './branch';
import { Markdown } from '../components/Markdown';

export function useWords(){
  const {locale}=useI18n();
  return (zh:string,en:string)=>locale==='en'?en:zh;
}
const icons={
  add:'M12 5v14M5 12h14',
  chevron:'M6 9l6 6 6-6',
  back:'M9 5l-7 7 7 7M2 12h13a5 5 0 0 1 0 10',
  package:'M3 7l9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10m-4.5-17.5 9 5',
  book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  graph:'M12 6a2.5 2.5 0 1 0-.1 0M5 21a2.5 2.5 0 1 0-.1 0m14 0a2.5 2.5 0 1 0-.1 0M11 6 6 16m7-10 5 10M8 18.5h8',
  folder:'M2 19V5a1 1 0 0 1 1-1h6l2 3h10a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z',
  save:'M5 10V7a7 7 0 0 1 14 0v3M4 10h16v11H4zM12 14v3',
  pen:'m15 5 4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15l-1 5Z',
  play:'M6 4v16l13-8L6 4Z',
  pause:'M7 5v14m10-14v14',
  stop:'M5 5h14v14H5z',
  history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
  close:'m5 5 14 14M19 5 5 19',
  branch:'M7 8V3M7 21V8m0 9h3a7 7 0 0 0 7-7V4m-4 4 4-4 4 4',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6',
  check:'m4 12 5 5 11-11',
  scale:'M12 3v17m-5 1h10M5 7h14M5 7 1 15h8L5 7Zm14 0-4 8h8l-4-8Z',
  download:'M12 3v12m-5-5 5 5 5-5M3 16v4h18v-4',
  grid:'M3 4h18v16H3zM9 4v16M15 4v16M3 12h18',
  arrow:'M3 12h17m-6-6 6 6-6 6',
  settings:'M4 6h4m4 0h8M4 18h9m4 0h3M10 8a2 2 0 1 0-.1 0M15 20a2 2 0 1 0-.1 0',
};
export function Icon({name,size=16}:{name:keyof typeof icons;size?:number}){
  return <svg className="rr-icon" aria-hidden="true" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d={icons[name]}/></svg>;
}
export function Switch<T extends string>({items,value,change,label}:{items:readonly (readonly [T,string])[];value:T;change:(value:T)=>void;label:string}) {
  return <div role="group" aria-label={label} className="rr-switch">{items.map(([id,title])=>
    <button key={id} type="button" aria-pressed={id===value} onClick={()=>change(id)}>{title}</button>)}</div>;
}
export function Dialog({title,children,close,wide=false,notice}:{title:string;children:ReactNode;close:()=>void;wide?:boolean;notice?:string}){
  const ref=useRef<HTMLDialogElement>(null),id=useId(),t=useWords();
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    const prior=document.activeElement as HTMLElement;
    dialog.showModal();
    return ()=>{dialog.close();prior?.focus?.({preventScroll:true});};
  },[]);
  return <dialog ref={ref} aria-labelledby={id} className={'rr-dialog'+(wide?' rr-wide':'')}
    onCancel={e=>{e.preventDefault();close();}}>
    <header className="rr-dialog-heading"><h2 id={id}>{title}</h2>
      <button className="rr-icon-button" aria-label={t('关闭','Close')} onClick={close}><Icon name="close" size={20}/></button>
    </header>
    <div className="rr-dialog-body">
      {notice && <div className="rr-alert" role="status">{notice}</div>}
      {children}
    </div>
  </dialog>;
}
export function saveText(name:string,text:string){
  const url=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}));
  const el=document.createElement('a');
  el.download=name; el.href=url; el.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function dateLabel(date:string,lang:Lang) {
  return new Date(date).toLocaleString(lang==='en'?'en-GB':'zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
}
export function Formula({source}:{source:string}){
  return <Markdown className="rr-formula">{'$'+source+'$'}</Markdown>;
}
export const message=(e:unknown)=>e instanceof Error?e.message:String(e);

