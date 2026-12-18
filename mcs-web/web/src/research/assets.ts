/** Portable subset of one local study. No drafts, raw file handles, account or learner state. */
export const assetKinds = ['question', 'object', 'definition', 'assumption', 'claim', 'proof', 'counterexample', 'experiment', 'attempt', 'theory', 'literature', 'note', 'file'] as const;
export type AssetKind = typeof assetKinds[number];
export type Evidence = 'DEF' | 'PROOF' | 'REF' | 'FINITE' | 'ILLUSTRATION' | 'NOT-CLAIMED';
export interface ResearchAsset {
  /** Stable identity and immutable revision, each ASCII letters, digits, colon, dot, dash or underscore. */
  id: string;
  version: string;
  kind: AssetKind;
  title: string;
  body: string;
  /** Exact references, in assetKey format. Missing prerequisites stay visible. */
  refs: string[];
  evidence: Evidence;
  /** Readable attribution safe to include in an exchange, never a private path. */
  source?: string;
  /** Publicly previewable structured material for replay. Never executable. */
  data?: unknown;
  /** Explicitly attached file, basename only. */
  file?: { name: string; mime: string; base64: string };
}
export interface ResearchSnapshot {
  schema: 'mcs-research/1';
  projectId: string;
  revision: string;
  title: string;
  /** Exact assetKey of the active question. Empty if no question selected. */
  questionId: string;
  assets: ResearchAsset[];
}

/** Cap a label by Unicode code points. Keep mathematical alphabet symbols intact.
 * Browser textarea offsets, by contrast, always remain UTF-16 offsets. */
export function textPrefix(text:string,limit:number) {
  if(text.length<=limit)return text;
  let end=0;
  for(const point of text) {
    if(limit--<=0)break;
    end+=point.length;
  }
  return text.slice(0,end);
}
export const assetKey = (a: Pick<ResearchAsset, 'id' | 'version'>) => a.id + '@' + a.version;
/** Keep paths stable across filters and operating systems. Encode the escape character too. */
export const assetPath = (a: ResearchAsset) => 'assets/' + assetKey(a).replace(/[^A-Za-z0-9.@-]/g, ch => '_' + ch.charCodeAt(0).toString(16) + '_') + '.md';
