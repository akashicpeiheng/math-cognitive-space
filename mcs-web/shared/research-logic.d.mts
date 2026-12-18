import type { ResearchContext } from './research-network.mjs';

export interface Problem {
  context: ResearchContext;
  /** Exact version of any external conditions, independent of displayed text. */
  environment?: string;
  goal: string;
  hypotheses?: {id: string; formula: string}[];
}
export interface Derivation {
  status: 'candidate' | 'undecided' | 'unsupported' | 'error' | 'timeout';
  reason?: string;
  used: string[];
  states?: number;
  digest?: string;
  bundle?: unknown;
  steps?: {id:string;rule:string;premises:string[];conclusion:string}[];
}
export interface KernelReceipt {
  status:string; message?:string; checker:string; checkerSha256:string; ranAt:string;
  problemDigest:string; certificateDigest:string; used:string[]; proofSha256:string; theorySha256:string;
}
export function fingerprint(value:unknown): string;
export function proveResearch(problem:Problem, level?:number): Derivation;
export function matchCertificate(problem:Problem, bundle:unknown): {ok:boolean; used:string[]; reason?:string};
export function interpretTable(problem:Problem, table:number[][], unit:number): null | {applicable:boolean; failed?:string; value?:boolean; witness?:{assignment:Record<string,string>; path:string[]} | null};
export function propositionalTest(problem:Problem): null | {assignment:Record<string,boolean>|null; examined:number; admissible:number};
export function formalVariations(problem:Problem): {rule:string;problem:Problem}[];
export function comparableGoal(problem:Problem): string|null;
