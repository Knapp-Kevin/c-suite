import {BoardError} from './errors.mjs';
import {sha256} from './library.mjs';

// Keep the admission check and wire encoding identical, including escaped delimiters.
export function chatPrompt(messages){
 return messages.map(m=>'<|im_start|>'+m.role+'\n'+m.content.replaceAll('<|','< |')+'<|im_end|>\n').join('')+'<|im_start|>assistant\n';
}
export function budget(model,messages,output){
 const wireBytes=Buffer.byteLength(chatPrompt(messages));
 const reserve=2048;
 return {model:model.id,limit:model.context_length,wireBytes,output,reserve,
  remaining:model.context_length-wireBytes-output-reserve};
}
export function requireFit(b){
 if(b.remaining<0)throw new BoardError('GG-CORE '+b.model+' requires '+(b.limit-b.remaining)+' context units under the conservative byte bound. Configured limit is '+b.limit+'. Choose a larger window or explicitly select a narrower skill set.');
}
const terms=text=>new Set((text.toLowerCase().match(/[a-z0-9]{4,}/g)??[]).map(s=>s.replace(/s$/,'')));
const score=(heading,words)=>[...terms(heading)].filter(w=>!['with','from','this','that','what','when','should','have','which'].includes(w)&&words.has(w)).length;

// Optional reference material is the only editable region. Unknown layouts stay whole.
function sections(core,question){
 const blocks=core.split(/(?=^### )/m);
 const start=blocks.findIndex(x=>/^### Detailed knowledge and established procedures/.test(x));
 const end=blocks.findIndex(x=>/^### Memory and continuation/.test(x));
 if(start<0||end<=start||!core.includes('### Authority and trust boundaries')||
    !core.includes('### Evidence, data and privacy contract')||
    !core.includes('### Failure, escalation and stopping'))return null;
 const words=terms(question);
 const extra=[];
 // Keep license notices and source constraints. Bibliographic inventories go first.
 for(let i=end+1;i<blocks.length;i++){
  if(/^### 11\. Source lineage,/.test(blocks[i])&&!/copyright|permission is hereby granted/i.test(blocks[i])&&!/source|license|lineage|provenance/i.test(question))
   extra.push({i,relevance:-1,bytes:Buffer.byteLength(blocks[i])});
 }
 for(let i=start+1;i<end;i++){
  const title=blocks[i].split('\n',1)[0];
  if(!/^### (?:[47]\.\d+|Procedure [A-Z] \|)/.test(title))continue;
  // Never remove authorization, escalation, privacy or evidence controls.
  if(/authority|boundary|boundaries|escalat|privacy|evidence|control|assurance|safety|security|dissent|risk|compliance/i.test(title))continue;
  const relevance=score(title,words);
  if(relevance>=1)continue;
  extra.push({i,relevance,bytes:Buffer.byteLength(blocks[i])});
 }
 return {blocks,extra:extra.sort((a,b)=>a.relevance-b.relevance||b.bytes-a.bytes||a.i-b.i)};
}
export function fitLocal(model,msg,output,agent,question,skills){
 const full=budget(model,msg,output);
 let current=full,delivered=agent.core;
 const omitted=[];
 if(full.remaining<0){
  const region=sections(agent.core,question);
  const system=msg[0].content,at=system.indexOf(agent.core);
  if(at<0||!region)requireFit(full);
  const note='Selected reference sections follow. All embedded core methods remain active. Report any missing expertise or evidence and defer unsupported conclusions.\n';
  for(const {i} of region.extra){
   omitted.push(i);
   region.blocks[i]='';
   delivered=region.blocks.join('');
   msg[0].content=system.slice(0,at)+note+delivered+system.slice(at+agent.core.length);
   current=budget(model,msg,output);
   if(current.remaining>=0)break;
  }
 }
 requireFit(current);
 msg.contextReceipt.localBudget={...current,fullWireBytes:full.wireBytes,
  mode:omitted.length?'selected-references':'full',omittedSectionIndexes:omitted,
  deliveredPersonaSha256:sha256(delivered),skillBytes:skills.reduce((n,s)=>n+Buffer.byteLength(s.content),0)};
}
