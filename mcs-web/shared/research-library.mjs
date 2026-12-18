import {hash, parseAt} from './research-term.mjs';

// A backup is portable to a fresh browser without an online copy of the
// catalogue. Rebuild its M-layer digests using the same fields as the M/L
// compiler. This checks internal consistency, not the author's identity.
export function verifyResearchLibrary(library) {
  const fail = id => { throw new Error('备份中的数学库版本不一致 · Inconsistent library snapshot · '+id); };
  if (!Array.isArray(library?.objects) || !library.objects.length || !Array.isArray(library.relations)) fail('M');
  const seen=new Set();
  const unique=id=>{
    if (typeof id!=='string'||!id||seen.has(id)) fail('id');
    seen.add(id);
  };
  const objects=library.objects.map(o=>{
    const {id,version,language,grammar,scale,normalizedContext:context,references,imports,members,exports,links}=o;
    unique(id);
    if(o.kind!=='object'||o.local||typeof o.title!=='string'||!Array.isArray(o.assumptions)||
      !Array.isArray(o.declarations)||!Array.isArray(o.lean)||hash(o.lean)!==o.bindingHash) fail(id);
    // Current activity records have no separate transparent-definition
    // bodies. Never silently trust a declaration that cannot be replayed.
    const definitions=[];
    const assumptions=o.assumptions.map(source=>parseAt(source,context,{type:'o',formula:true}));
    const declarations=o.declarations.map(d=>{
      const {id:anchor,kind,type,canonical,status}=d;
      const term=parseAt(d.source,context,{type,formula:kind==='formula'});
      if(hash(term)!==hash(canonical) ||
        hash({language,grammar,context,definitions,assumptions,term,type})!==d.formalHash) fail(id+'#'+anchor);
      return {id:anchor,kind,type,canonical,status};
    });
    const formalHash=hash({schema:o.schema??'mcs-object/1',id,version,language,grammar,scale,context,definitions,assumptions,
      declarations,references,imports,members,exports,links,...(o.construction?{construction:o.construction}:{})});
    if(formalHash!==o.formalHash)fail(id);
    return {id,version,formalHash};
  });
  const relations=library.relations.map(({body,path,documentHash,relationHash,structuralStatus,proofStatus,...record})=>{
    unique(record.id);
    if(record.layer!=='M'||hash(record)!==relationHash) fail(record.id);
    return relationHash;
  });
  if(hash(relations.length?{objects,relations}:objects)!==library.objectVersion)fail('objectVersion');
}
