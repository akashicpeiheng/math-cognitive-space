import type { ContentRelation, MathObjectRecord, ObjectRef } from './content-documents.mjs';

export type ResearchLibrary = { objects: readonly MathObjectRecord[]; relations: readonly ContentRelation[] };
export type ResearchContext = MathObjectRecord['normalizedContext'];
export type ResearchConstant = ResearchContext['constants'][number];
export type ResearchScope = 'single' | 'local' | 'network';
export interface ResearchBinding {
  name: string; type: string; path: string; kind: 'forall' | 'exists' | 'lambda' | 'inherited';
}
/** ref 始终固定来源声明。revision 是本分支当前声明的内容摘要。 */
export interface ResearchDeclaration {
  ref: ObjectRef; objectHash: string; revision: string; title: string;
  context: ResearchContext; assumptions: string[]; kind: 'term' | 'formula'; type: string;
  source: string; canonical: unknown; status: string; local: boolean;
  originalSource: string; originalStatus: string; originalCanonical: unknown; originalContext: ResearchContext;
}
/** 路径从 $ 起，按 .left/.right、.body、.function/.argument 进入。bindings 最近者在前。 */
export interface ResearchPosition {
  id: string; ref: ObjectRef; objectHash: string; revision: string; signature: string;
  path: string; address: number[]; type: string; source: string; canonical: unknown; bindings: ResearchBinding[];
  kind: 'forall' | 'exists' | 'lambda' | 'imp' | 'and' | 'or' | 'eq' | 'application' | 'variable' | 'constant' | 'logic';
  formula: boolean; canDrop: boolean;
  /** 仅匹配列表与改写记录中出现。参数来自使用处的绑定语境。 */
  instance?: {argumentId: string; argument: string; depth?: number};
}
export interface ResearchGap {
  code: string; message: string; objectId: string; targetId?: string; positionId?: string; relationId?: string;
}
export type ResearchEdgeKind = 'reference' | 'construction' | 'use' | 'member' | 'import' | 'export' |
  'deduction' | 'application' | 'scaling' | 'duality' | 'analogy' | 'prerequisite' | 'explanation' | 'interface';
export interface ResearchEdge {
  id: string; kind: ResearchEdgeKind; from: ObjectRef; to: ObjectRef;
  /** 仅传播复核需求。proofId 指向完整联合前提，不能以单边推导。 */
  propagates: boolean; precision: 'whole' | 'declaration' | 'position' | 'manual' | 'condition' | 'step';
  dependency?: boolean; sourceNode?: string; targetNode?: string;
  positionId?: string; definitionId?: string; proofId?: string; usesProofId?: string; note?: string; useKind?: ResearchUse['kind'];
  /** 带实参的定义使用只允许从定义向使用处实例化。 */
  argumentId?: string;
}
export interface ResearchProof {
  id: string; premises: ObjectRef[]; conclusion: ObjectRef; usesProofs?: string[];
  /** 与 premises 顺序一致。手工登记时省略则由引擎固定当时的声明版本。 */
  revisions?: {premises: string[]; conclusion: string};
  evidence: string; note?: string; relationIds?: string[];
}
export interface ResearchAddition {
  id: string; title: string; version?: string; anchor?: string;
  context: ResearchContext; source: string; kind?: 'formula' | 'term'; type?: string;
  references?: ObjectRef[];
}
export interface ResearchUse {
  definitionId: string; positionId: string; note: string;
  /** expression 要求原式精确相符。proof 仅登记此处论证所用的条件。 */
  kind: 'expression' | 'proof' | 'detail'; complete?: boolean;
}
export type StepPin = {id:string;positionId:string};
export interface ResearchStep {inputs:StepPin[];target:StepPin;text:string}
export interface ResearchOptions {
  steps?: ResearchStep[];
  additions?: ResearchAddition[]; uses?: ResearchUse[]; proofs?: ResearchProof[];
}
export interface DependencyNode {
  id: string; objectId: string; kind: 'condition'|'step'|'conclusion'|'application';
  origin: 'statement'|'argument'|'supplement'|'manual'|'expression'; text: string; number?: number;
  line: number; sourceStatus:string; branch?:boolean; registration?:ResearchStep;
  inputs: string[]; positionId: string; path: string; missing?: string[];
}
export interface DependencyRelation {
  id: string; kind: string; inputs: string[]; from: string; to: string;
  relationHash: string; text: string; path: string; context: string; premises: string[]; status: string;
}
export interface DependencyIndex {
  version: string; nodes: DependencyNode[]; positions: ResearchPosition[]; branchPositions?:ResearchPosition[]; issues: ResearchGap[];
  pins: Record<string,{ref: ObjectRef; objectHash: string; documentHash: string; bindingHash: string;
    title: string; path: string; section: string; status: string; syntaxOnly?:boolean}>;
  covered: {edgeId:string;from:string;to:string}[];
  copies: {from:string;to:string;path:string}[]; inherited:{from:string;to:string;path:string}[];
  families:Record<string,string[]>;
  relations: DependencyRelation[];
  groups: {id:string;from:string;to:string;proofId:string;uses:string[];relationHash:string}[];
}
export type ClauseChange = {action:'remove'|'replace'|'add'|'reset';value:string};
export interface DependencyState {
  index: DependencyIndex;
  current: Record<string,{id?:string;path?:string;state:'original'|'moved'|'changed'|'removed'}>;
  paths: Record<string,string|null>; variants: Record<string,ClauseChange>; metricLink:boolean;
  roots:string[]; dirty:string[]; dirtyByOwner:Record<string,string[]>; cuts:Record<string,string[]|null>;
}
export interface DependencyTrace {
  version:string; roots:string[]; mode:'preview'|'edit'|'branch'; affected:{id:string;depth:number;via:string[];entered:string[]}[];
  relations:{id:string;via:string[]}[];
}
export interface ResearchNetwork {
  dependencies: DependencyState;
  revision: string; declarations: ResearchDeclaration[]; positions: ResearchPosition[];
  edges: ResearchEdge[]; proofs: ResearchProof[]; gaps: ResearchGap[];
  library: ResearchLibrary; options: ResearchOptions;
}
export interface ResearchRewrite {
  /** 预览后提交时传入。即使来源声明没有改变，也会核对整份研究范围。 */
  networkRevision?: string; dependencyVersion?: string; detail?: ClauseChange & {id:string};
  positionId: string; scope?: ResearchScope; objectIds?: string[]; positionIds?: string[];
  action?: 'replace' | 'drop' | 'forall' | 'exists' | 'restore';
  replacement?: string; constants?: ResearchConstant[]; allowBindings?: string[];
  /** Rebuild a complete pinned declaration without renaming its binders. */
  retainSpelling?: boolean;
}
export interface ResearchPath {
  /** 用于画图的对象及边序列，保留直接、间接和范围外使用。 */
  objects: string[]; edges: string[]; outsideScope: boolean; uncertain: boolean;
}
export interface ResearchProofAudit extends ResearchProof {
  state: 'review' | 'retained' | 'unverified'; causes: string[]; versionMismatch: string[];
}
export interface ResearchImpact {
  paths: ResearchPath[]; edges: ResearchEdge[]; proofs: ResearchProofAudit[];
  review: ObjectRef[]; retained: ObjectRef[]; gaps: ResearchGap[]; trace?: DependencyTrace;
}
export interface ResearchResult {
  ok: boolean; network: ResearchNetwork; issues: ResearchGap[]; impact: ResearchImpact;
  changes: { before: ResearchDeclaration; after: ResearchDeclaration; positions: ResearchPosition[] }[];
  outside: ResearchPosition[];
}
export function buildResearchNetwork(library: ResearchLibrary, options?: ResearchOptions): ResearchNetwork;
export function extendResearchNetwork(network: ResearchNetwork, options: ResearchOptions): ResearchNetwork;
export function researchMatches(network: ResearchNetwork, positionId: string): ResearchPosition[];
export function rewriteResearch(network: ResearchNetwork, request: ResearchRewrite, legacy?: boolean): ResearchResult;
export function clauseRewrite(network: ResearchNetwork, detail: ClauseChange & {id:string}): ResearchRewrite;
export function auditResearchCondition(network: ResearchNetwork, id: string): ResearchImpact;
export function auditResearchBranch(network: ResearchNetwork): ResearchImpact;
export function auditResearchImpact(network: ResearchNetwork, changed: (ObjectRef | ResearchPosition)[], scopeIds?: string[]): ResearchImpact;

export interface RightUnitAnalysis {
  matched: boolean; reason?: string; claim?: ResearchDeclaration; condition?: ResearchDeclaration;
  premise?: ResearchPosition; hasPremise: boolean; originalMatched: boolean; evidence: string; leanChecked: false;
  steps: { positionId: string; id: 'evaluate' | 'left' | 'right'; before: string; after: string; state: 'available' | 'missing'; uses?: ObjectRef }[];
}
export function analyzeRightUnit(network: ResearchNetwork, claimId?: string, conditionId?: string): RightUnitAnalysis;
/** 以下均为显式发起的本地补充。不会修改活动库或声称已经证明。 */
export function addMetricDetails(network: ResearchNetwork): ResearchNetwork;
export function addDomainRangeStudy(network: ResearchNetwork): ResearchNetwork;
export interface CompactnessCandidate {
  kind: 'cover' | 'subcover'; request: ResearchRewrite; source: string;
  discreteN: { holds: boolean; argument: string; evidence: 'ILLUSTRATION' };
}
export function compactnessCandidates(network: ResearchNetwork, objectId?: string): CompactnessCandidate[];
