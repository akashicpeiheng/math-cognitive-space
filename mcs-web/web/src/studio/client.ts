export const onLoopback = () => ['127.0.0.1','localhost','[::1]'].includes(location.hostname);
export const messageOf = (error:unknown) => error instanceof Error ? error.message : String(error);
export async function localStudio<T>(job:Record<string,unknown>,signal?:AbortSignal):Promise<T> {
  if(!onLoopback()) throw Error('请使用本机工作台 · Open local MCS');
  const reply=await fetch('/api/v2/research/local',{
    method:'POST',mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
    headers:{'Content-Type':'application/json','X-MCS-Studio':'2'},
    body:JSON.stringify({action:'studio',job}),signal,
  });
  const value=await reply.json();
  if(!reply.ok || !value?.ok)throw Error(value?.error?.message || '本机处理失败 · Local processing failed');
  return value.data;
}

export function download(file:Blob,name:string) {
  const href=URL.createObjectURL(file);
  const a=document.createElement('a');
  a.href=href; a.download=name; a.click();
  setTimeout(()=>URL.revokeObjectURL(href),60000);
}
export function saveData(data:unknown,name:string) {
  download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),name);
}
export type RouteShort={entry:string;count:number};
export type Ticket={key:string;version:string;challenge:string;routes:RouteShort[]};
export type Issue={challenge:string;tools:string[];entry:string;tasks:{title:string;ask:string;hints:string[]}[]};
export type Comparison={answer:string;rubric:string[];source:string;motivation:string};
