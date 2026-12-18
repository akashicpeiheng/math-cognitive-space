export type GeometryLocale = 'zh' | 'en';
export type GeometryCondition = 'positive' | 'nondegenerate' | 'symmetric';
export type GeometryScalar = number | string;
export interface GeometryInput {
  /** Symmetric, 1–8 dimensions. Use strings for exact digits beyond Number precision. */
  matrix: GeometryScalar[][];
  df: GeometryScalar[];
  condition: GeometryCondition;
}

export interface Finding {
  key: string;
  kind: 'definition' | 'finite' | 'counterexample' | 'proof' | 'question' | 'conjecture' | 'gap' | 'analogy' | 'observation';
  title: string;
  detail: string;
  premises?: string[];
  uses?: string[];
  witness?: string[];
}

export interface GeometryVariant {
  key: string;
  branch: 'main' | 'quotient';
  title: string;
  input: GeometryInput;
}

export interface GeometryCertificate {
  /** Zero-based indices of independent columns, also the quotient basis indices. */
  pivots: number[];
  /** Values of df on the corresponding ordered kernel basis vectors. */
  kernelEvaluations: string[];
  /** Positive leading principal minors, or null when a counterexample is supplied. */
  leadingMinors: string[] | null;
}

export interface GeometryQuotient {
  dimension: number;
  /** P sends a vector to coordinates of its class. B = PᵀGP. */
  projection: string[][];
  /** G is the principal block on the pivot indices. */
  matrix: string[][];
  formWellDefined: true;
  dfWellDefined: boolean;
  uniqueClass: boolean;
  /** Both values are null if df does not descend, [] for the zero-dimensional solution. */
  df: string[] | null;
  coordinates: string[] | null;
}

export interface GeometryAnalysis {
  findings: Finding[];
  matrix: string[][];
  df: string[];
  condition: GeometryCondition;
  /** A failed extra hypothesis does not suppress the actual equation's solution. */
  admissible: boolean;
  positiveDefinite: boolean;
  nondegenerate: boolean;
  solution: 'unique' | 'none' | 'affine';
  particular: string[] | null;
  kernel: string[][];
  rank: number;
  determinant: string;
  /** null when the equation has no solution. Zero is not strict first-order ascent. */
  directionalDerivative: string | null;
  ascent: boolean | null;
  /** B·vector = 0 and df(vector) = value ≠ 0. */
  contradiction: { vector: string[]; value: string } | null;
  /** A nonzero solution for this B, possibly for another df. */
  ascentCounterexample: {
    vector: string[];
    df: string[];
    directionalDerivative: string;
    sameDf: boolean;
  } | null;
  certificate: GeometryCertificate;
  quotient: GeometryQuotient;
  variants: GeometryVariant[];
}

export type GeometryAttempt = GeometryVariant & { reason: string } & (
  | { status: 'checked'; result: GeometryAnalysis }
  | { status: 'untried' | 'interrupted'; result?: never }
);

export interface GeometryExploration {
  base: GeometryAnalysis;
  budget: number;
  attempts: GeometryAttempt[];
  findings: Finding[];
}

/** Exact rational arithmetic. Input strings allow up to 80 characters, 32 digits
 * per reduced numerator/denominator, and absolute decimal exponents up to 32. */
export function validateGeometryInput(input: GeometryInput, locale?: GeometryLocale): void;
/** JSON.stringify([matrix, df]) with reduced rational strings. Ignores condition.
 * Use validateGeometryInput separately to validate the selected hypothesis. */
export function geometrySampleKey(input: Pick<GeometryInput, 'matrix' | 'df'> & { condition?: GeometryCondition }): string;
export function analyzeGeometry(input: GeometryInput, locale?: GeometryLocale): GeometryAnalysis;
/** Compact solution notation, or the kernel witness if there is no solution. */
export function geometrySolutionText(result: GeometryAnalysis): string;
/** Verifies finite fields against input, not the prose, proofs or proposed variants.
 * Invalid input throws, invalid evidence returns false. */
export function verifyGeometryCertificate(input: GeometryInput, result: unknown, locale?: GeometryLocale): boolean;
/** One round, alternating main and quotient trials. Budget counts additional inputs. */
export function exploreGeometryVariants(input: GeometryInput, budget: number, locale?: GeometryLocale): GeometryExploration;
