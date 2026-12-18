export type AlgebraLocale = 'zh' | 'en';
export type AlgebraGoal = 'injective' | 'one-column' | 'separate' | 'quotient' | 'bound';
export type TableKind = 'diagonal' | 'zero' | 'reverse' | 'left' | 'cyclic' | 'truncated';
export type RowPair = [number, number];

export interface Finding {
  key: string;
  kind: 'definition' | 'finite' | 'counterexample' | 'proof' | 'question' | 'conjecture' | 'gap' | 'analogy' | 'observation';
  title: string;
  detail: string;
  premises?: string[];
  uses?: string[];
  witness?: string[];
}

export interface AlgebraInput {
  /** Nonempty square table of order at most 10, with entries 0 through n−1. */
  table: number[][];
  /** A distinguished element, also required when the right identity law is dropped. */
  unit: number;
  requireUnit: boolean;
  requireAssociative: boolean;
  goal: AlgebraGoal;
}

export interface AlgebraSource {
  id: 'obj:group:injective';
  version: '1';
  anchor: 'claim';
  /** Anchor digest. The full object has a separate digest. */
  formalHash: string;
  objectHash: string;
  language: 'mcs-formal/1';
  signature: 'signature:right-unital/1';
  constants: {mul: 'G -> G -> G'; e: 'G'};
  source: string;
  status: 'PROOF';
  review: 'pending';
}

export interface AssociativityWitness {
  x: number; y: number; z: number;
  left: number; right: number;
}

export interface QuotientWitness {
  /** y and yPrime have equal rows, but x ⋆ y and x ⋆ yPrime differ in the indicated column. */
  x: number; y: number; yPrime: number;
  product: number; otherProduct: number;
  productClass: number; otherClass: number;
  column: number;
}

export interface QuotientStep {
  /** Classes ordered by their first member. classOf[i] indexes classes. */
  classes: number[][];
  classOf: number[];
  witness: QuotientWitness | null;
}

export interface AlgebraAnalysis {
  source: AlgebraSource;
  matchesOriginal: boolean;
  /** Validity in the selected proof context, independent of the table passing its premises. */
  proofSteps: {id: 'evaluate' | 'left' | 'right'; key: 'evaluate' | 'rewrite-g' | 'rewrite-h'; valid: boolean}[];
  findings: Finding[];
  /** Key of the finding answering the active question on this table. */
  goalKey: AlgebraGoal;
  /** null if inadmissible, or if bound is requested on a table with repeated rows.
   * separate asks for a finite cover, one-column for a common separating column,
   * quotient for well-definedness at level zero, and bound for s ≤ 2 on distinct rows. */
  goalHolds: boolean | null;
  admissible: boolean;
  n: number;
  /** Number of distinct entries in the entire table. */
  k: number;
  rightUnits: number[];
  /** For each separating column c, u ⋆ c = c. Failure records an associator at (x,u,c). */
  unitCandidates: {column: number; u: number; failure: {x: number; left: number; right: number} | null}[];
  unitValid: boolean;
  associative: boolean;
  associativityWitness: AssociativityWitness | null;
  injective: boolean;
  equalPair: RowPair | null;
  columnPairs: RowPair[][];
  /** Distinct value count per column, used in both the product and partition bounds. */
  columnSizes: number[];
  separatingColumns: number[];
  /** null means infinity. For order one the minimum is zero. */
  s: number | null;
  columns: number[];
  optimalCount: number;
  /** Columns forced in every cover, empty if there is no cover. */
  essentialColumns: number[];
  /** One missed pair per choice of s−1 columns when 0 < s < infinity. */
  lowerWitnesses: {columns: number[]; pair: RowPair}[];
  /** Includes a copy of the original at index zero. No duplicate terminal table. */
  quotientTables: number[][][];
  quotientOrders: number[];
  /** One partition per table, including the last stable or obstructed stage. */
  quotientSteps: QuotientStep[];
  quotientDepth: number;
  /** These two properties refer to the first quotient only. */
  quotientWellDefined: boolean;
  quotientWitness: QuotientWitness | null;
  zero: number | null;
  /** G¹, G², … up to the first stable set. Empty for nonassociative tables. */
  powerSets: number[][];
  nilpotent: boolean | null;
  /** Least positive m with G^m = {zero}, null if not nilpotent or not associative. */
  nilpotencyIndex: number | null;
  /** Elements whose positive powers exhaust the semigroup, empty if not associative. */
  generators: number[];
}

export interface AlgebraVariant {
  key: string;
  input: AlgebraInput;
  /** Smaller values first. Priority zero is a checked counterexample. */
  priority: number;
  goalHolds: boolean | null;
  s: number | null;
  quotientDepth: number;
}

export function validateAlgebraInput(input: AlgebraInput, locale?: AlgebraLocale): void;
export function analyzeAlgebra(input: AlgebraInput, locale?: AlgebraLocale): AlgebraAnalysis;
/** truncated uses max(0,x+y−n). The only table of order one is [[0]]. */
export function makeTable(n: number, kind: TableKind, locale?: AlgebraLocale): number[][];
/** All tables of one fixed order, 1 ≤ n ≤ 3. */
export function enumerateAlgebraTables(n: number, locale?: AlgebraLocale): IterableIterator<number[][]>;
/** Deterministic, premise-preserving proposals, possibly changing n.
 * offset defaults to 0. limit defaults to 8, at most 64. An empty page ends the search. */
export function generateAlgebraVariants(
  input: AlgebraInput, options?: {offset?: number; limit?: number}, locale?: AlgebraLocale,
): AlgebraVariant[];
