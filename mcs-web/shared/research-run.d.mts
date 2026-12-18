import type { Interpretation, ModelOrder } from './research-model.mjs';
import type { Finding as Entry, AlgebraInput } from './research-algebra.mjs';
import type { GeometryInput } from './research-geometry.mjs';
import type { Problem, Derivation, KernelReceipt } from './research-logic.mjs';
export type { AlgebraInput, GeometryInput, Problem, Derivation, KernelReceipt };
export type Finding=Entry&{rule?:{premises:string[];conclusion:string;basis:number[];respondsTo?:number}};

export type Seed = ({kind:'algebra'; algebra:AlgebraInput} | {kind:'geometry';geometry:GeometryInput} | {kind:'formal';modelOrder?:ModelOrder}) & { problem?:Problem };
export type Lane = 'main'|'side';
export interface Work {
  key:string;
  lane:Lane;
  label:string;
  parent:number|null;
  step:'algebra'|'geometry'|'logic';
  seed:Seed;
}
export interface Trial extends Work {
  index:number;
  findings:Finding[];
  proof?:Derivation;
  model?:Interpretation;
  receipt?:KernelReceipt;
  facts?:Record<string,number|boolean|string|null>;
  error?:string;
}
export interface Exploration {
  schema:'mcs-exploration/1';
  input:Seed;
  locale:'zh'|'en';
  budget:number;
  history:Trial[];
  queue:Work[];
  deferred: number;
  priority?: string;
}
export const MAX_BUDGET:number;
export function startStudy(seed:Seed,budget:number,locale?:'zh'|'en'): Exploration;
export function stepStudy(state:Exploration):Exploration;
export function addBudget(state:Exploration, extra:number):Exploration;
export function prioritize(state:Exploration,key:string):Exploration;
export function reviewState(state:Exploration):void;
export function workRemaining(state:Exploration):boolean;
export function replayTrial(trial:Trial,locale?:'zh'|'en'):Trial;
export function criticalTrial(trial:Trial,input?:Seed):boolean;
export function visibleTrial(trial:Trial,mode:'focus'|'selected'|'all',input?:Seed):boolean;
export function isRelevantFinding(f:Finding,trial:Work):boolean;
