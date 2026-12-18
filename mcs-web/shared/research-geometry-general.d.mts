import type { Finding, GeometryCondition, GeometryInput, GeometryLocale } from './research-geometry.mjs';
import type { Problem } from './research-logic.mjs';

export type GradientOperand = 'first' | 'second';
export type GradientOperation = 'sum' | 'scaledFirst' | 'scaledSecond' | 'combination' | 'swappedCombination';
export type GradientEquationKey = GradientOperand | GradientOperation;

export interface GradientSample {
  vector: string[];
  /** B times this representative. */
  image: string[];
  /** P times this representative. [] is the zero-dimensional quotient. */
  coordinates: string[];
}

export type GradientEquation = {
  expression: string;
  df: string[];
  /** Values on the ordered basis of K. */
  kernelEvaluations: string[];
} & (
  | { solution: 'none'; particular: null; image: null; coordinates: null; shifted: null;
      contradiction: { vector: string[]; value: string } }
  | { solution: 'unique'; particular: string[]; image: string[]; coordinates: string[];
      shifted: null; contradiction: null }
  | { solution: 'affine'; particular: string[]; image: string[]; coordinates: string[];
      shifted: GradientSample; contradiction: null }
);

export interface GradientComparisonSample extends GradientSample {
  /** Equality with the independently reconstructed representative, not an assertion of uniqueness. */
  sameVector: boolean;
  sameClass: true;
}

export type GradientLinearityCheck = {
  /** Ordered coefficients of α, β. Operands describe which S(d) must exist even at zero weight. */
  weights: [string, string];
  operands: GradientOperand[];
  missing: GradientOperand[];
} & (
  | { status: 'outside-domain'; holds: null; candidate: null; shiftedCandidate: null }
  | { status: 'vector'; holds: true; candidate: GradientComparisonSample; shiftedCandidate: null }
  | { status: 'quotient'; holds: true; candidate: GradientComparisonSample; shiftedCandidate: GradientComparisonSample }
);

export type GradientCoefficientLocus = { witness: string[] } & (
  | { kind: 'all' | 'none'; value: null }
  | { kind: 'single'; value: string; atValue: Extract<GradientEquation, { solution: 'affine' }> }
);

export interface GradientReference {
  id: string;
  version: '1';
  anchor: 'definition';
  status: 'DEF';
  path: string;
  symbol: string;
  role: string;
}

export interface GradientManualProof {
  status: 'manual-candidate';
  scope: string;
  steps: Array<{ key: string; title: string; detail: string; premises: string[]; uses: string[] }>;
}

export interface GradientFormalBoundary {
  status: 'not-run';
  /** The selected form condition and the two source solutions are available.
   * This says nothing about machine verification of the interpretation. */
  applicable: boolean;
  premises: Array<{
    id: 'first' | 'second' | 'combine' | 'target' | 'unique';
    evidence: 'finite' | 'manual' | 'missing';
    uses: string[];
  }>;
  scope: string;
  gaps: string[];
}

export interface GradientLinearityAnalysis {
  findings: Finding[];
  matrix: string[][];
  condition: GeometryCondition;
  /** False leaves numerical results accessible for the actual form only. */
  admissible: boolean;
  scalar: string;
  rank: number;
  determinant: string;
  kernel: string[][];
  projection: string[][];
  space: 'vector' | 'quotient';
  /** For row i of P, direction hᵢ satisfies B hᵢ = Pᵀ eᵢ. */
  directions: Array<{
    vector: string[];
    image: string[];
    firstValue: string;
    secondValue: string;
    combinationValue: string;
  }>;
  /** A single choice R(d) = R₀(d) + k. Compare R(0+0) with R(0) + R(0). */
  sectionCounterexample: { atZero: GradientSample; sum: GradientSample } | null;
  equations: Record<GradientEquationKey, GradientEquation>;
  checks: Record<GradientOperation, GradientLinearityCheck>;
  /** All real λ such that α + λβ is in the image. */
  coefficientLocus: GradientCoefficientLocus;
  references: GradientReference[];
  manualProof: GradientManualProof;
  /** Pass directly to proveResearch. The sequent is conditional even when formal.applicable is false. */
  problem: Problem;
  formal: GradientFormalBoundary;
}

/**
 * α = input.df, β = secondDf, c = scalar. combination means α+cβ and
 * swappedCombination means cα+β. UI inputs use the bounds of analyzeGeometry.
 * Derived exact fractions may exceed those input bounds.
 */
export function analyzeGradientLinearity(
  input: GeometryInput, secondDf: string[], scalar: string, locale?: GeometryLocale,
): GradientLinearityAnalysis;
