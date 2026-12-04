// Materialize the verified contextual closure as independently addressable M
// documents. Revisions are sealed by check.mjs; no activity/publishing side effect.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {formatContentDocument} from '../../../mcs-web/shared/content-documents.mjs';
import {typeToString} from '../../../mcs-web/core/formal/language.mjs';
const root=dirname(fileURLToPath(import.meta.url));
const env=JSON.parse(readFileSync(resolve(root,'environment.json'),'utf8'));
const registry=JSON.parse(readFileSync(resolve(root,'construction-registry.json'),'utf8'));
const folder=resolve(root,'objects/expressions');mkdirSync(folder,{recursive:true});
const id=r=>'obj:hlp1:expr:'+r.slice(7);
for(const r of registry.records){
 const file=resolve(folder,r.id.slice(7)+'.md');
 if(existsSync(file))continue; // Existing identities are verified by check.mjs.
 const title=`语境表达 ${r.id.slice(7,19)} · ${r.constructor}`;
 const data={schema:'mcs-object/2',id:id(r.id),version:'1',title,language:'mcs-formal/1',grammar:'mcs-object-grammar/2',scale:r.constructionCount?'molecule':'atom',context:{...env.context,bound:r.gamma.map(typeToString)},definitions:env.definitions,assumptions:r.assumptions??[],declarations:[{id:'expression',kind:'term',type:r.type,expression:r.canonical,status:'DEF'}],references:[],imports:[],members:[],exports:[],links:[],lean:[],construction:{kind:r.constructor,inputs:r.children.map(c=>({position:c.position,ref:{id:id(c.ref),version:'1',anchor:'expression',formalHash:''}}))}};
 writeFileSync(file,formatContentDocument(data,`# ${title}\n\n## 注释\n\n固定环境中的带语境表达。继承绑定栈按最近绑定者在前；不同出现位置见 construction-registry.json。DEF 只登记表达，不宣称 o 型子项为真。\n\n## 依据与边界\n\n由原文或明确补充表达作透明展开及 α 规范化得到；不作 βη 约简。构造输入的次序、语境、类型、规范项及准确引用由共享编译器核对。原始位置经本包构造账本的 root、anchor、path 回溯。\n\n## 参考\n\n- Hardy, Littlewood, Pólya, *Inequalities*, 1934，第 I 章；本包 source-items.json、coverage.json 与 construction-registry.json。`),'utf8');
}
console.log('Materialized contextual objects:',registry.records.length);
