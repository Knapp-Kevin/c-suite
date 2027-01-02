// Offline-only relevance and context admission for a reviewed historical pool.
// No server route, provider, online inference, automatic retrieval or durable write.
import {createHash} from 'node:crypto';
import {StoreError} from '../src/workspace-store.mjs';
import {MAX_OUTPUT} from '../src/meeting.mjs';
import {ARTIFACT_CONTRACT} from '../src/artifacts.mjs';
import {activeInputCards,EVIDENCE_GUIDE} from '../src/skill-evidence.mjs';
import {budget} from '../src/local-context.mjs';
import {MEMORY_LIMITS,buildReviewedMemoryPool,assembleMemoryCandidatePrompt} from './institutional-memory.mjs';

const fail=(message,status=409)=>{throw new StoreError(message,status)};
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const STOP=new Set('a an and are as at be by can could do for from how i in is it me of on or our please should that the their this to us was we what when where which who will with would you your review assess evaluate discuss consider advise recommendation decision executive meeting consultation analysis prior previous current historical context fictional fixture question task'.split(' '));
const words=text=>new Set(String(text??'').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(x=>x.length>=2&&!STOP.has(x))??[]);
const key=(kind,id)=>kind+':'+id;
const order=(a,b)=>a<b?-1:a>b?1:0;
const countMatches=(xs,terms)=>terms.filter(t=>xs.has(t));
const sha=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const zeroPrice=v=>typeof v==='number'&&v===0||typeof v==='string'&&/^0(?:\.0+)?$/.test(v);
const own=(g,officer)=>g.kind==='decision'?g.record.originatingOfficerId===officer:
 g.record.advice.some(t=>t.returns.some(r=>r.officerId===officer))||g.record.evidence.some(r=>r.officerId===officer);
const linkedDecisionRefs=g=>{
 if(g.kind==='decision')return g.record.sourceRefs??[];
 return [...g.record.advice.flatMap(a=>a.sourceRefs??[]),...g.record.evidence.flatMap(r=>[...(r.originRefs??[]),...(r.lastDisposition?.sourceRefs??[])])];
};
function textFields(g){
 if(g.kind==='decision')return {
  anchor:[g.record.title,g.record.followUp?.note],
  content:[g.record.body]};
 const m=g.record;
 return {anchor:[...m.advice.flatMap(t=>[t.principalQuestion,...t.returns.map(r=>r.assignment)]),...m.evidence.map(r=>r.request.need)],
  content:[...m.advice.flatMap(t=>t.returns.map(r=>r.text)),...m.evidence.flatMap(r=>[r.request.reason,r.lastDisposition?.note])]};
}
function stats(meetings,decisions){
 return {meetings:meetings.length,decisions:decisions.length,
  adviceReturns:meetings.reduce((n,m)=>n+m.advice.reduce((k,t)=>k+t.returns.length,0),0),
  evidenceRequirements:meetings.reduce((n,m)=>n+m.evidence.length,0),
  requiredAttention:meetings.reduce((n,m)=>n+m.evidence.filter(r=>r.requiredAttention).length,0),
  outstandingReviews:decisions.filter(d=>d.followUp?.outstanding).length};
}
function readPool(store,selection,expectedPoolSha256){
 if(!sha(expectedPoolSha256))fail('Exact reviewed pool receipt required',400);
 const current=buildReviewedMemoryPool(store,selection);
 if(current.receipt.sha256!==expectedPoolSha256)fail('Reviewed memory inventory changed; review and regenerate');
 return current;
}

// With a literal task match, protect the WHOLE prior meeting, not just the
// matching officer or sentence. Strong/weak score only determines ordering.
// The heuristic cannot prove a zero-match record is irrelevant.
function project(pool,{principalQuestion,task,officerId,pins,carriedPins,maxMemoryBytes}){
 if(typeof principalQuestion!=='string'||typeof task!=='string'||task.length>8000||!Array.isArray(pins)||
  !Number.isSafeInteger(maxMemoryBytes)||maxMemoryBytes<1||maxMemoryBytes>MEMORY_LIMITS.bytes)fail('Invalid qualification task or memory bound',400);
 let terms=[...words(principalQuestion+' '+task)].sort(order);
 if(terms.length>96)fail('Task relevance vocabulary exceeds bounded selector; explicitly refine the task',400);
 const groups=[...pool.meetings.map(record=>({kind:'meeting',id:record.meetingId,record})),
  ...pool.decisions.map(record=>({kind:'decision',id:record.artifactId,record}))];
 const index=new Map(groups.map(g=>[key(g.kind,g.id),g]));
 const validatePins=(items,label)=>{
  const seen=new Set();
  for(const p of items){
   if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==2||!Object.hasOwn(p,'kind')||!Object.hasOwn(p,'id')||
    !index.has(key(p.kind,p.id))||seen.has(key(p.kind,p.id)))fail(label+' is missing, duplicate or outside reviewed inventory',400);
   seen.add(key(p.kind,p.id));
  }
  return seen;
 };
 const pinned=validatePins(pins,'Principal pin'),carried=validatePins(carriedPins,'Prior phase record');
 for(const g of groups){
  const f=textFields(g),anchored=countMatches(words(f.anchor.join(' ')),terms),body=countMatches(words(f.content.join(' ')),terms);
  g.score=anchored.length*4+body.length;g.officerMatch=own(g,officerId);
  g.reasons=new Set();
  if(g.score)g.reasons.add('literal-task-match');
  if(pinned.has(key(g.kind,g.id)))g.reasons.add('principal-pin');
  if(carried.has(key(g.kind,g.id)))g.reasons.add('prior-qualified-phase');
  if(g.kind==='meeting'&&g.record.evidence.some(r=>r.requiredAttention))g.reasons.add('unresolved-required-evidence');
  if(g.kind==='decision'&&g.record.followUp?.outstanding)g.reasons.add('outstanding-recorded-review');
 }
 // Close material records over their reviewed discussion, decisions and
 // decision-source dependencies. Do not pull anything beyond reviewed scope.
 let changed=true;
 while(changed){
  changed=false;
  const add=(kind,id,reason,revision)=>{
   const g=index.get(key(kind,id));
   if(!g||revision!==undefined&&g.record.revision!==revision)
    fail('Protected memory has a missing reviewed '+reason+'; review exact linked records before qualification');
   if(!g.reasons.size)changed=true;
   g.reasons.add(reason);
  };
  for(const g of groups.filter(x=>x.reasons.size)){
   if(g.kind==='meeting'){
    if(pool.linkCoverage.find(x=>x.meetingId===g.id)?.unselectedApprovedDecisions>0)
     fail('Protected meeting has approved decisions outside reviewed inventory; include exact linked records');
    for(const d of pool.decisions.filter(d=>d.meetingId===g.id))add('decision',d.artifactId,'linked-meeting-decision');
   }else{
    if(!g.record.meetingId)fail('Protected decision has no recorded origin meeting; review historical provenance');
    add('meeting',g.record.meetingId,'linked-decision-origin');
    if(g.record.supersededBy)add('decision',g.record.supersededBy,'linked-superseding-decision');
   }
   for(const r of linkedDecisionRefs(g))if(r.kind==='decision')add('decision',r.sourceId,'linked-decision-source',r.revision);
  }
 }
 const ranked=groups.sort((a,b)=>Number(!!b.reasons.size)-Number(!!a.reasons.size)||b.score-a.score||
  Number(b.officerMatch)-Number(a.officerMatch)||order(key(a.kind,a.id),key(b.kind,b.id)));
 const chosen=ranked.filter(g=>g.reasons.size),omit=ranked.filter(g=>!g.reasons.size);
 const meetings=chosen.filter(g=>g.kind==='meeting').map(g=>g.record),decisions=chosen.filter(g=>g.kind==='decision').map(g=>g.record);
 const counts=stats(meetings,decisions);
 const packet={schema:pool.schema,organizationId:pool.organizationId,organizationRevision:pool.organizationRevision,
  authority:pool.authority,coverage:'reviewed-pool-literal-matches-and-protected-links-only-other-records-not-searched-no-match-is-not-irrelevance',
  relevance:{algorithm:'protected-literal-group-v1',officerId,reviewedMeetings:pool.counts.meetings,reviewedDecisions:pool.counts.decisions,
   omittedMeetings:omit.filter(g=>g.kind==='meeting').length,omittedDecisions:omit.filter(g=>g.kind==='decision').length,
   status:chosen.length?'PROTECTED_SCOPE_SELECTED':'NO_LITERAL_MATCH_OR_PROTECTED_ANCHOR_NOT_SEMANTIC_CLEARANCE',
   sourceDocuments:'reference-identities-only-not-verified-document-bodies'},
  counts,meetings,decisions};
 const bytes=Buffer.byteLength(JSON.stringify(packet));
 if(meetings.length>MEMORY_LIMITS.meetings||decisions.length>MEMORY_LIMITS.decisions||
  counts.adviceReturns>MEMORY_LIMITS.adviceReturns||counts.evidenceRequirements>MEMORY_LIMITS.evidenceRequirements||bytes>maxMemoryBytes)
  fail('Protected memory exceeds qualification packet limits; refine reviewed scope with principal or stop; no protected record was dropped');
 return {packet,receipt:{sha256:digest(packet),bytes,counts},
  ranking:ranked.map(g=>({kind:g.kind,id:g.id,revision:g.kind==='meeting'?g.record.throughTurn:g.record.revision,
   score:g.score,officerMatch:g.officerMatch,selected:!!g.reasons.size,
   reasons:g.reasons.size?[...g.reasons].sort(order):['no-literal-match-or-protected-link-not-proven-irrelevant']}))};
}

// Full core, non-adaptive, non-broker default response envelope. Use the real
// source constants and check parity against a normal synthetic runMeeting in
// tests. No omission of persona/skills/history, no model calls. If the runtime
// reply envelope changes, the parity test must be updated before admission.
function withCoreEnvelope(assembled,input,agent,phase){
 const msgs=assembled.messages;
 if(phase!=='plan'){
  if(input.artifactMode===true)msgs[0].content+='\n\n'+ARTIFACT_CONTRACT;
  if(input.evidenceMode===true){
   if(input.artifactMode===true){
    const marker='Return only JSON {"answer":"substantive advisory response","artifacts":[]}.';
    const at=msgs[0].content.lastIndexOf(marker);
    if(at<0)fail('Missing qualification response contract',500);
    const start=msgs[0].content.indexOf('{',at),end=msgs[0].content.indexOf('}',start);
    msgs[0].content=msgs[0].content.slice(0,end)+',"evidenceRequests":[]'+msgs[0].content.slice(end);
   }else msgs[0].content+='\n\nReturn only JSON {"answer":"provisional or complete advisory response","evidenceRequests":[]}.'; 
   msgs[0].content+='\n'+EVIDENCE_GUIDE+'\nActive method input cards: '+JSON.stringify(activeInputCards(agent.skills));
  }
 }
 return msgs;
}

function qualifyCandidate({store,selection,expectedPoolSha256,input,library,officerId,phase,task=input?.message,peers=[],pins=[],model,maxMemoryBytes=MEMORY_LIMITS.bytes},carriedPins=[]){
 if(!input||!model||model.priceSource!=='local-ipc'||model.id!==input.model||!Number.isSafeInteger(model.context_length)||model.context_length<1||
  !zeroPrice(model.pricing?.prompt)||!zeroPrice(model.pricing?.completion)||input.paid!==false||
  input.primerMode!==undefined&&typeof input.primerMode!=='boolean')
  fail('Qualification requires exact zero-cost local model catalog bounds',400);
 const pool=readPool(store,selection,expectedPoolSha256);
 const candidate=project(pool.packet,{principalQuestion:input.message,task,officerId,pins,carriedPins,maxMemoryBytes});
 const output=phase==='plan'?500:input.artifactMode===true?3000:MAX_OUTPUT;
 const render=(packet,receipt,primerMode)=>withCoreEnvelope(assembleMemoryCandidatePrompt({
  store,selection,packet,receipt,input:{...input,primerMode},library,officerId,phase,task,peers
 }),input,library.agents.get(officerId),phase);
 // Compute the exact ChatML wire-byte budget using the same GG-CORE accounting
 // as production, including escaped delimiter bytes and reserved completion.
 const encode=(packet,receipt)=>{
  const full=render(packet,receipt,false),fullBudget=budget(model,full,output);
  if(input.primerMode!==true)return {messages:full,chosen:fullBudget,full:fullBudget,mode:full.contextReceipt.mode};
  const compact=render(packet,receipt,true),compactBudget=budget(model,compact,output);
  if(compactBudget.wireBytes<fullBudget.wireBytes)return {messages:compact,chosen:compactBudget,full:fullBudget,mode:compact.contextReceipt.mode};
  return {messages:full,chosen:fullBudget,full:fullBudget,mode:full.contextReceipt.mode};
 };
 const baseline=encode(undefined,undefined);
 if(baseline.chosen.remaining<0)fail('Baseline complete executive prompt exceeds configured context; no memory or skill content was shortened');
 const result=encode(candidate.packet,candidate.receipt);
 if(result.chosen.remaining<0)fail('Protected memory and complete executive prompt exceed configured context; no protected record, skill, or peer return was dropped');
 const record={algorithm:'protected-literal-group-v1',poolSha256:pool.receipt.sha256,packetSha256:candidate.receipt.sha256,
  packetBytes:candidate.receipt.bytes,maxMemoryBytes,ranking:candidate.ranking,counts:candidate.receipt.counts,
  promptSha256:digest(result.messages),officerId,phase,contextMode:result.mode,
  baseline:baseline.chosen,full:result.full,selected:result.chosen};
 return {packet:candidate.packet,messages:result.messages,baselineMessages:baseline.messages,receipt:{...record,sha256:digest(record)}};
}
export function qualifyExecutiveMemory(options){return qualifyCandidate(options)}
export function revalidateExecutiveMemory(options,expectedSha256){
 if(!sha(expectedSha256))fail('Exact qualification receipt required',400);
 const current=qualifyExecutiveMemory(options);
 if(current.receipt.sha256!==expectedSha256)fail('Executive memory qualification changed; review and regenerate');
 return current;
}

// Offline rehearsal of an already-reviewed chair/council assignment set. Each
// specialist uses its own task, but the final synthesis receives the union of
// previously selected groups as pins even if its literal task no longer matches.
// No automatic planning, provider sharing, or operational meeting is authorized.
export function qualifyExecutiveMemoryRound({store,selection,expectedPoolSha256,library,model,phases,pins=[],maxMemoryBytes=MEMORY_LIMITS.bytes}){
 if(!Array.isArray(phases)||phases.length<2||phases.length>6||phases.at(-1)?.phase!=='synthesis'||
  phases.at(-1)?.officerId!=='alex'||!['chair','council'].includes(phases[0]?.input?.mode))
  fail('Explicit reviewed consultation phases ending in CEO synthesis required',400);
 const mode=phases[0].input.mode,question=phases[0].input.message,responders=new Set();
 if(phases.some((p,i)=>!p||!p.input||p.input.mode!==mode||p.input.message!==question||
  (i<phases.length-1&&!(p.phase==='response'||i===0&&mode==='chair'&&p.phase==='plan'))))
  fail('Qualification phases must share exact principal question and consultation mode',400);
 for(const p of phases.slice(0,-1))if(p.phase==='response'){
  if(p.officerId==='alex'||responders.has(p.officerId))fail('Distinct reviewed specialist responses required',400);
  responders.add(p.officerId);
 }
 if(!responders.size||responders.size>4)fail('One to four reviewed specialists required',400);
 if(mode==='council'&&phases.some(p=>!Array.isArray(p.input.participants)||p.input.participants.length!==responders.size||
  new Set(p.input.participants).size!==responders.size||p.input.participants.some(id=>!responders.has(id))))
  fail('Council phases must match the explicitly reviewed participants',400);
 const base={store,selection,expectedPoolSha256,library,model,maxMemoryBytes};
 const initial=phases.slice(0,-1).map(p=>qualifyExecutiveMemory({...base,input:p.input,officerId:p.officerId,phase:p.phase,task:p.task,peers:p.peers,pins}));
 const carried=new Map();
 for(const prior of initial)for(const row of prior.receipt.ranking.filter(r=>r.selected))carried.set(key(row.kind,row.id),{kind:row.kind,id:row.id});
 const final=phases.at(-1);
 const synthesis=qualifyCandidate({...base,input:final.input,officerId:final.officerId,phase:final.phase,task:final.task,peers:final.peers,pins},[...carried.values()]);
 const results=[...initial,synthesis],record={poolSha256:expectedPoolSha256,carriedToSynthesis:[...carried.keys()].sort(order),
  phases:results.map(r=>({officerId:r.receipt.officerId,phase:r.receipt.phase,qualificationSha256:r.receipt.sha256,remaining:r.receipt.selected.remaining}))};
 return {phases:results,receipt:{...record,sha256:digest(record)}};
}
