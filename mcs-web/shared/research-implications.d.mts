import type { Exploration, Finding } from './research-run.mjs';

/** All trial references use Trial.index (zero-based). Display them as #1, #2, … */
export type ImplicationStatus = 'candidate' | 'conditional' | 'open' | 'refuted';

export interface ImplicationRule {
  /** Stable across locales and changes of budget. */
  key: string;
  title: string;
  detail: string;
  origin: 'manual' | 'question' | 'induced';
  premises: string[];
  conclusion: string;
  /** Trials that supplied this f.rule, including repairs and rejections. */
  trials: number[];
  respondsTo: number[];
  /** Analysis of this implication, never a verification grade. */
  status: ImplicationStatus;
  basis: number[];
  counterexamples: number[];
}

export interface ImplicationStep {
  /** ImplicationRule.key. Steps are in application order. */
  rule: string;
  premises: string[];
  conclusion: string;
  title: string;
  detail: string;
  /** True only for a borrowed, unresolved universal implication. */
  temporary: boolean;
}

export interface Implication {
  /** Also the corresponding Finding.key. */
  key: string;
  title: string;
  detail: string;
  /** Local hypotheses on one arbitrary structure, as keys in properties. */
  premises: string[];
  conclusion: string;
  /** candidate = manual derivation, conditional = depends on open rules,
   * open = no independent derivation, refuted = paid counterexample. */
  status: ImplicationStatus;
  steps: ImplicationStep[];
  /** Rule keys in steps, the temporary subset, and withdrawn alternatives. */
  uses: string[];
  assumes: string[];
  invalidated: string[];
  /** Distinct eligible trials with true premises and a defined conclusion.
   * counterexamples is the subset with a false conclusion. */
  basis: number[];
  counterexamples: number[];
  witness: string[];
  gaps: string[];
}

export type Inquiry = {premises:string[];conclusion:string};
export type ConditionChange = {
  property:string; remove:boolean; key:string; gained:number[]; excluded:number[];
  basis:number; counterexamples:number; status:ImplicationStatus;
};
export interface ImplicationReport {
  inquiry?:{key:string;changes:ConditionChange[]};
  domain: Exploration['input']['kind'];
  background: string;
  properties: Record<string, string>;
  /** First admissible trial of each distinct measured structure. */
  trials: number[];
  rules: ImplicationRule[];
  implications: Implication[];
  gaps: string[];
  /** Localized, self-contained projection. No certificate or receipt. */
  findings: Finding[];
}

/** Read-only analysis of paid history. Never advances or replays the search. */
export function explainImplications(state: Exploration,query?:Inquiry): ImplicationReport;
