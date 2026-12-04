export type Kind = 'node' | 'object' | 'relation' | 'route';
export interface Item {kind:Kind;source:string;baseHash:string|null}
export interface Entry {id:string;title:string;version:string;kind:Kind;hash:string}
export interface Resource {entries:Entry[];planner:{id:string;title:string}[];templates:Record<string,string>}
export interface RouteStep {node?:string;version?:string;optional?:boolean;entries?:string[];goals?:string[];horizon?:number;note:string}
export interface CommunityRoute {schema:string;id:string;title:string;version:string;kind:'planning'|'reading';steps:RouteStep[]}
export interface Draft {title:string;credit:string;source:string;consent:boolean;items:Item[]}
export interface ReleaseReport {complete:boolean;production:boolean;creditMatches:boolean;files:{id:string;href:string;match:boolean}[]}
export interface Submission {id:string;revision:number;status:string;draft:Draft;history:{revision:number;status:string;note:string;at:string;snapshot?:Draft;report?:ReleaseReport}[];release:ReleaseReport|null}
export type Translate=(zh:string,en:string)=>string;
export function statusText(s:string,t:Translate) {
  const labels:Record<string,[string,string]>={draft:['草稿','Draft'],submitted:['等待审阅','Under review'],changes:['请修订','Changes requested'],approved:['核准待发布','Approved for release'],published:['已核验上线','Verified release'],withdrawn:['已撤回','Withdrawn'],rejected:['未收录','Declined'],reverted:['上线版本已变化','Release changed']};
  return labels[s]?t(...labels[s]):s;
}
export function download(name:string,source:string) {
  const url=URL.createObjectURL(new Blob([source],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function wrap(kind:string,data:unknown,body:string) {const fence=String.fromCharCode(96).repeat(4);return fence+'mcs-'+kind+'\n'+JSON.stringify(data,null,2)+'\n'+fence+'\n\n'+body;}
export function unpack(source:string):{data:Record<string,any>;body:string}|null {
  const match=/^(`{3,}|~{3,})mcs-(?:node|relation|object)[ \t]*\r?\n([\s\S]*?)^\1[ \t]*(?:\r?\n|$)/m.exec(source);
  if (!match) return null;
  try {const data=JSON.parse(match[2]); if(!data || typeof data!=='object' || Array.isArray(data))return null;return {data,body:source.slice(0,match.index)+source.slice(match.index+match[0].length).replace(/^\r?\n/,'')};} catch {return null;}
}
