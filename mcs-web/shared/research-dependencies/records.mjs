// An address is a path in positionsFor, never a text search. Siblings in an
// input list are jointly used. A leading dot cites an earlier local fact.
// Unqualified external keys explicitly request the defining clauses or
// results only. They never include an incidental application.
const segment = {L:'left',R:'right',B:'body',F:'function',A:'argument'};
export const address = code => {
  if (code === '$') return code;
  if (!/^[LRBFA]+$/.test(code)) throw new Error('Unknown expression path '+code);
  return '$.'+[...code].map(c=>segment[c]).join('.');
};
export const fullId = key => 'obj:'+(key.startsWith('group:') ? '' : 'tdg:')+key;
export const shortId = id => id.startsWith('obj:tdg:') ? id.slice(8) : id.slice(4);
const record = (kind,origin)=>(key,at,text,inputs='')=>({
  key, kind, origin, path:address(at), text, inputs:inputs.split(/\s+/).filter(Boolean),
});
export const c=record('condition','statement');
export const s=record('step','argument');
export const a=record('step','supplement');
export const r=record('conclusion','statement');
export const u=record('application','supplement');

