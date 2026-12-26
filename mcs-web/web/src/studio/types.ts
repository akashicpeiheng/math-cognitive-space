export type RecordData = Record<string,unknown>;
export interface Material {
  suffix:string; edition:string; first:number; last:number|null; ocr:boolean; env:string|RecordData;
  text?:string; base64?:string;
}
export interface Reference {id:string;version:string;anchor:string;formalHash:string}
export interface Test {
  text:string; at:string; original:string; scale?:string; previous?:string[]; canonical?:unknown;
  hits?:{ref:Reference;match:string}[];wellTyped:boolean;error?:string;formalHash?:string;
}
export interface Row {
  id:string;issues:string[];block:string;summary:string;explanation:string;
  disposition:'reading'|'formal'|'background'|'excluded';excerptForLocalReview:string;sourcePin:string;
}
export interface Claim {
  id:string;items:string[];title:string;expr:string;meaning:string;origin:string;reuse:Reference|null;
}
export interface LinkRecord { id:string;from:string[];to:string;title:string;context:string;why:string;proof:string }
export interface Source { pin:string;edition:string;format:string;range:number[] }
export interface Plan {
  source:Source;analysisPin:string;environmentPin:string;id:string;version:string;title:string;goals:string[];
  items:Row[];claims:Claim[];relations:LinkRecord[];reading:string;editorNote:string;
  pageIssues:number[];pagesChecked:string;publishable:false;
  research:{at:string;view:string;opening:string;strengthen:string}[];
  propositionalSuggestions:{to:string;from:string[];support:string}[];
}
export interface Intake {
  source:Source;catalog:string;environment:RecordData;environmentPin:string;blocked?:string;plan:Plan|null;
  pages:{page:number;layer:string;issues:string[];ocr:unknown[]}[];
  groups:{title:string;source:string[]}[];
  items:{id:string;roles:string[];page:number;lines:number[];text:string;pin:string;
    lookup:{id:string;title:string;version:string}[];repeatedAt:string[];similarText:string[];
    nearText:{item:string;score:number}[];priorNames:string[];
    suggest:{roles:string[];title:string;investigate:string[];formal:string[]}}[];
  trials:Test[];
}
export interface Design extends RecordData {
  schema:string;id:string;version:string;challenge:string;target:string;transfer:string;
  background:string[];guard:string[];source?:string;answer?:string;motivation?:string;
  tasks:{id:string;title:string;ask:string;hints:string[];needs?:string[];purpose:string}[];
  routes:{id:string;entry:string;order:string[];challenge?:string;transfer?:string;background?:string[]}[];
  choices:{id:string;why:string;witnesses:Record<string,string>;bridge:string}[];
}
export interface Verdict {status:string;competitors:string[];witnesses:string[];unresolved:string[];unclassified:string[]}
export interface Audit {
  original:string;version:string;scope:string;
  routes:{route:string;result:Verdict;deletion:{drop:string;removed:string[];result:Verdict}[];
    bases:{checked:number;complete:boolean;minimal:string[][]}}[];
}
export interface Demo {material:Material;plan:Plan;study?:Design}
export interface Preview {
  interpretation?:{kind:'unavailable'|'unmatched'}|{
    kind:'stored-replay';sample:'survey'|'margin'|'readouts'|'first-order'|'metric'|'bracket';lean:string;candidate:string;
    links:{id:string;theorem:string;declaration:string;premises:string[];conclusion:string;
      source:string;axioms:string[];supplement:boolean}[];
  };
  pin:string;files:Record<string,string>;studies:Design[];
  coverage:{rows:unknown[];sufficientNewScales:boolean;pending:unknown[];structure:{newScales:Record<string,number>;bound:number;terms:number;occurrences:number;reusedOccurrences:number;objects:number;supplemented:number}};
  ready:{id:string;plan:string;structure:{cases:{rootCount:number;occurrences:number;expressions:number;
    bound:number;objects:number;readings:number;relations:number;reused:number}[]};
    connectives:{results:Record<string,string>}};
}
export interface Sheet {
  schema:'mcs-desk/2';proposals?:{ids:string[];label:string;uncertainties:string[];study?:Design;claimIds:string[]}[];material:Material;input:Intake;plan:Plan;study?:Design;
}
