import type {Problem} from './research-logic.mjs';
import type {Finding} from './research-algebra.mjs';

export type ModelOrder=1|2|3;
type Entry=number|Entry[];
export interface Interpretation {
  schema:'mcs-interpretation/1';problemDigest:string;order:ModelOrder;
  status:'countermodel'|'complete'|'empty'|'budget'|'unsupported';reason?:string;
  examined:number;admissible:number;total?:number|null;bases?:string[];
  assignment?:{name:string;type:string;value:Entry}[];premises?:string[];
  trace?:{rule:string;type?:string;left?:Entry;right?:Entry;value?:Entry;count?:number}[];
}
export function finiteInterpretations(problem:Problem,order?:ModelOrder):Interpretation;
export function verifyInterpretation(problem:Problem,result:unknown):boolean;
export function interpretationFinding(model:Interpretation,t:(zh:string,en:string)=>string):Finding;
