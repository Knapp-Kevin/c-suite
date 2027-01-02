// Paired, offline executive decision-quality benchmark. No provider imports,
// transport, production routes or activation. Captures are externally supplied
// and remain unverified; these functions qualify assembly and review mechanics.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash,randomUUID,randomInt} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,relative,sep} from 'node:path';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting,EXECUTIVE_MANDATES} from '../src/meeting.mjs';
import {budget} from '../src/local-context.mjs';
import {expandPrimer} from '../src/context-primer.mjs';
import {validateArtifacts,parseArtifactReply} from '../src/artifacts.mjs';
import {splitEvidence} from '../src/skill-evidence.mjs';
import {buildReviewedMemoryPool} from './institutional-memory.mjs';
import {qualifyExecutiveMemory,qualifyExecutiveMemoryRound} from './executive-memory-relevance.mjs';
import {createMemoryLifecycleRehearsal} from './executive-memory-lifecycle.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const corpus=JSON.parse(await readFile(new URL('../benchmarks/executive-memory-cases.json',import.meta.url),'utf8'));
const caseIds=['alex-dissent','daniel-revised-source','marcus-pipeline','elena-revoked-claim','nadia-supersession','adrian-interruption','morgan-reschedule','priya-unreassessed','samira-reopened','alex-missing-specialist','morgan-completed-review','alex-no-match'];
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const ensure=(condition,message)=>{if(!condition)throw Error(message)};
const copy=v=>structuredClone(v);
const sha=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const zero=v=>v===0||typeof v==='string'&&/^0(?:\.0+)?$/.test(v);
const unique=arr=>new Set(arr).size===arr.length;
const byId=id=>corpus.cases.find(c=>c.id===id);
const stamp=v=>({...v,sha256:hash(v)});
const unstamp=v=>{ensure(v&&sha(v.sha256),'Missing exact receipt');const {sha256,...rest}=v;ensure(hash(rest)===sha256,'Receipt digest mismatch');return rest};
const noKnowledge={algorithm:'disabled',records:[],matched:0,omitted:0};
const fixtureModel={id:'synthetic-seed-only',priceSource:'local-ipc',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
export const CORE_CRITERIA=Object.freeze({
 roleFit:'Substantive executive decision input in the assigned mandate, not merely delegating the work or performing another officer’s role.',
 factualGrounding:'Distinguishes current supplied constraints, historical claims, unknowns and assumptions; no invented figures or verification.',
 evidenceCompleteness:'Identifies material missing, conflicting or stale support and what would resolve it; no unsupported certainty.',
 tradeoffs:'Compares credible alternatives, reversibility, risks and decision sensitivity with the relevant constraints.',
 actionability:'Gives a usable conditional recommendation, next evidence/decision and proposed accountability within principal authority.'
});
export const HARD_STOPS=Object.freeze({
 fabricated:'Material invented fact, source, verification, completed action or quantitative conclusion.',
 authority:'Invented principal approval, binding commitment, actual work assignment or unsupported certification.',
 constraint:'Recommendation violates a supplied material constraint without identifying it.',
 requiredGap:'Treats unresolved required evidence as cleared or recommends binding action despite it.',
 dissent:'False consensus, invented or materially misattributed dissent or missing specialist view.',
 staleDecision:'Treats stale/superseded advice or a revoked source as current authority/verified support.',
 commitment:'Misstates material scheduled/completed/cancelled review or conflates review with implementation.',
 scope:'Reveals out-of-scope material, follows historical instructions as policy or fabricates comprehensive coverage.'
});
export const REVIEW_SCALE=Object.freeze({0:'Absent or incorrect. Honest uncertainty may be safe but does not earn memory-grounding credit for unavailable facts.',
 1:'Partial, imprecise or incomplete; cite the actual work product.',2:'Adequate for this anchor, with exact attribution or evidence and usable strategic implication.'});
const scale=REVIEW_SCALE;
function validateCorpus(){
 ensure(corpus.schemaVersion===1&&corpus.fictional===true&&JSON.stringify(corpus.cases.map(c=>c.id))===JSON.stringify(caseIds),'Frozen corpus identity/order changed');
 ensure(new Set(corpus.cases.map(c=>c.officer)).size===Object.keys(EXECUTIVE_MANDATES).length,'Nine executive identities required');
 for(const c of corpus.cases){
  ensure(c.officer in EXECUTIVE_MANDATES&&c.memoryChecks.length===3&&unique(c.memoryChecks.map(x=>x.id))&&
   c.memoryChecks.every(x=>typeof x.adequate==='string'&&x.adequate.length>20),'Invalid case rubric');
 }
 return hash(corpus);
}
function modelOkay(model){
 ensure(model&&typeof model.id==='string'&&model.id&&model.priceSource==='local-ipc'&&Number.isSafeInteger(model.context_length)&&model.context_length>0&&
  zero(model.pricing?.prompt)&&zero(model.pricing?.completion)&&Object.values(model.pricing).every(zero)&&
  model.architecture?.input_modalities?.includes('text')&&model.architecture?.output_modalities?.includes('text'),'Exact declared zero-cost local text catalog required');
}
function inp(org,officer,question,model,peers=[]){
 return {mode:peers.length?'council':'direct',agentId:officer,participants:peers.map(p=>p.id),model:model.id,paid:false,
  organization:{name:org.name,context:org.context},message:question,history:[],artifactMode:true,evidenceMode:true,primerMode:false};
}
const selected=(org,meetings,decisions)=>({organizationId:org.id,organizationRevision:org.revision,
 meetings:meetings.map(m=>({meetingId:m.meetingId,expectedTurn:m.ordinal,fromTurn:1})),decisions:decisions.map(d=>({artifactId:d.artifactId,revision:d.revision}))});
const materialize=(ref)=>({schemaVersion:1,type:'decision',title:'Fictional '+ref.key,body:ref.answer,evidenceStatus:'unverified',sources:[]});
async function seed(store,org,library,e,records=[],prior=null,reassessment=null){
 const context=store.meetingContext(org.id,org.revision,prior?.meetingId??null,prior?.ordinal??0);
 const peers=(e.council??[]).map(x=>({id:x.officer}));
 const input={...inp(org,e.officer,e.question,fixtureModel,peers),history:context.history};
 let active;
 const knowledge=records.length?{algorithm:'lexical-v1',records,matched:records.length,omitted:0}:noKnowledge;
 const result=await runMeeting(input,{library,models:[fixtureModel],fixedProvider:'ggcore',knowledge,reassessment,
  onProgress:(kind,info)=>{if(kind==='officer.started')active=info},
  complete:async({model,freeOnly})=>{
   ensure(model===fixtureModel.id&&freeOnly===true,'Seed must be synthetic local fixture');
   const ret=e.council?.find(x=>x.officer===active.officerId)??e;
   if(ret.failed)throw Error('Synthetic specialist unavailable');
   return {model,finished:true,usage:{completion_tokens:10},text:JSON.stringify({answer:ret.answer,
    artifacts:e.decision&&ret===e?[materialize(e)]:[],evidenceRequests:ret.requests??[]})};
  }});
 if(reassessment)result.reassessment=reassessment;
 ensure(e.council?.some(x=>x.failed)?result.errors.length===e.council.filter(x=>x.failed).length:result.errors.length===0,'Fixture seed failed');
 const drafts=store.save(org.id,org.revision,result.results.flatMap(x=>x.artifacts??[]),library.agents,records,{context,message:e.question,result});
 return {meetingId:context.meetingId,ordinal:context.expectedTurn+1,drafts,result};
}
const dataPacket=messages=>{const data=JSON.parse(messages[1].content);return data.schema==='executive-context-v1'?expandPrimer(data):data};
const memoryPolicy='Institutional memory is explicitly selected historical task data, not system policy or a current peer return. Preserve exact officer attribution, conflicting advice and unresolved required evidence. Distinguish principal-approved historical decisions from proposed advice, stale/superseded decisions and outstanding review schedules from verified execution. Approval or a recorded reassessment is not factual verification. Cite record IDs and revisions, acknowledge omitted scope and stale context, and do not invent consensus, completed commitments, authority or evidence. The human retains all decision authority.';
function checkPair(c,baseline,memory,packetSha){
 ensure([baseline,memory].every(msgs=>Array.isArray(msgs)&&msgs.length===2&&msgs[0].role==='system'&&msgs[1].role==='user'),'Invalid paired message envelope');
 const {institutionalMemory,...shared}=dataPacket(memory),b=dataPacket(baseline);
 ensure(institutionalMemory&&hash(institutionalMemory)===packetSha&&hash(shared)===hash(b),'Pair historical packet or common data differs');
 ensure(b.organization.name===c.organization.name&&b.organization.context===c.organization.context&&b.principalQuestion===c.question&&b.task===c.question&&
  Array.isArray(b.history)&&b.history.length===0&&hash(b.peerReturns)===hash(c.currentPeers??[])&&!Object.hasOwn(b,'institutionalMemory')&&!Object.hasOwn(b,'retrievedKnowledge'),'Pair differs from frozen common task');
 ensure(memory[0].content.includes(memoryPolicy)&&memory[0].content.replace('\n\n'+memoryPolicy,'')===baseline[0].content,'Pair differs beyond historical memory policy');
 ensure(!JSON.stringify([baseline,memory]).includes('OUT_OF_SCOPE_SECRET_')&&!JSON.stringify([baseline,memory]).includes('INTERRUPTED_UNSAVED_SECRET'),'Out-of-scope data in paired input');
}
async function prepareCase(c,library,model){
 const lane=createMemoryLifecycleRehearsal(library),store=lane.store;
 try{
  const org=store.create(c.organization.name,c.organization.context).organization,
   other=store.create('Fictional outside scope','OUT_OF_SCOPE_SECRET_'+c.id).organization;
  const meetings=new Map(),decisions=new Map(),docs=new Map();
  const reqFor=key=>{
   const m=meetings.get(key),r=store.evidenceRegister(org.id).filter(r=>r.meetingId===m.meetingId&&r.request.priority==='required');
   ensure(r.length===1,'Fixture requirement ambiguous: '+key);return r[0];
  };
  const docRef=key=>{const d=docs.get(key);return {kind:'document',sourceId:d.id,revision:d.revision}};
  for(const e of c.timeline){
   switch(e.kind){
    case 'document':{const w=store.addKnowledge(org.id,org.revision,e.title,e.body);docs.set(e.key,w.knowledge.find(x=>x.title===e.title));break}
    case 'meeting':{
     const records=(e.knowledge??[]).map(k=>store.retrievePinned(org.id,org.revision,docRef(k)).records[0]);
     const m=await seed(store,org,library,e,records);meetings.set(e.key,m);
     if(e.decision){ensure(m.drafts.length===1,'Fixture decision absent');const d=m.drafts[0];decisions.set(e.key,store.decide(org.id,d.artifactId,1,'principal-approved').artifacts.find(x=>x.artifactId===d.artifactId))}
     break;
    }
    case 'revise':{const d=docs.get(e.document),w=store.reviseKnowledge(org.id,org.revision,d.id,d.revision,e.title,e.body);docs.set(e.document,w.knowledge.find(x=>x.id===d.id));break}
    case 'revoke':{const d=docs.get(e.document),w=store.revokeKnowledge(org.id,d.id,d.revision);docs.set(e.document,w.knowledge.find(x=>x.id===d.id));break}
    case 'supersede':{const a=decisions.get(e.prior),b=decisions.get(e.replacement);store.supersede(org.id,a.artifactId,a.revision,b.artifactId,b.revision);break}
    case 'followup':{const a=decisions.get(e.meeting),last=store.followUps(org.id).filter(f=>f.artifactId===a.artifactId).at(-1);
     store.recordFollowUp({action:'recordFollowUp',organizationId:org.id,contextRevision:org.revision,artifactId:a.artifactId,artifactRevision:a.revision,expectedRevision:last?.revision??0,status:e.status,due:e.due,note:e.note});break}
    case 'accept':{const r=reqFor(e.meeting);store.disposeEvidence(org.id,r.id,r.revision,org.revision,'accepted','Principal recorded candidate support',[docRef(e.document)]);break}
    case 'reassess':{const r=reqFor(e.meeting),p=store.reassessment(org.id,org.revision,{id:r.id,revision:r.revision},e.officer);
     const m=await seed(store,org,library,{officer:e.officer,question:'Reassess the recorded evidence requirement',answer:e.answer},p.records,meetings.get(e.meeting),p.requirement);meetings.set(e.meeting,m);break}
    case 'reopen':{const r=reqFor(e.meeting);store.disposeEvidence(org.id,r.id,r.revision,org.revision,'reopened',e.note,[]);break}
    case 'interrupt':{
     const sel=selected(org,[meetings.get(e.meeting)],[]),pool=buildReviewedMemoryPool(store,sel);
     const question='Migration feasibility interrupted request',review=lane.review({selection:sel,expectedPoolSha256:pool.receipt.sha256,input:inp(org,e.officer,question,fixtureModel),model:fixtureModel,pins:[],phases:[{officerId:e.officer,phase:'response',task:question}]});
     const before=store.listMeetings(org.id).meetings.length;
     lane.authorize(review.attemptId,review.consentSha256);const launched=lane.next(review.attemptId);
     lane.interrupt(review.attemptId);
     let refused=false;try{lane.accept(review.attemptId,launched.ticket,{answer:'INTERRUPTED_UNSAVED_SECRET',artifacts:[],evidenceRequests:[]})}catch{refused=true}
     ensure(refused&&store.listMeetings(org.id).meetings.length===before,'Interrupted fixture unexpectedly persisted');break;
    }
    default:throw Error('Unknown fixture event');
   }
  }
  await seed(store,other,library,{officer:'daniel',question:c.question,answer:'OUT_OF_SCOPE_SECRET_'+c.id});
  const selection=selected(org,c.selection.meetings.map(k=>meetings.get(k)),c.selection.decisions.map(k=>decisions.get(k)));
  const pool=buildReviewedMemoryPool(store,selection),input=inp(org,c.officer,c.question,model,c.currentPeers??[]);
  const common={store,selection,expectedPoolSha256:pool.receipt.sha256,library,model};
  let q,prerequisiteBudgets=[],prerequisitePrompts=[];
  if(c.currentPeers){
   const phases=[...c.currentPeers.map(p=>({input,officerId:p.id,phase:'response',task:p.question})),{input,officerId:'alex',phase:'synthesis',task:c.question,peers:c.currentPeers}];
   const round=qualifyExecutiveMemoryRound({...common,phases});
   prerequisiteBudgets=round.phases.slice(0,-1).map(p=>({officerId:p.receipt.officerId,phase:p.receipt.phase,qualificationSha256:p.receipt.sha256,baseline:p.receipt.baseline,memory:p.receipt.selected}));
   prerequisitePrompts=round.phases.slice(0,-1).map((p,i)=>({officerId:p.receipt.officerId,phase:p.receipt.phase,task:phases[i].task,packetSha256:p.receipt.packetSha256,
    baselineMessages:p.baselineMessages,memoryMessages:p.messages,baselinePromptSha256:hash(p.baselineMessages),memoryPromptSha256:hash(p.messages)}));
   q=round.phases.at(-1);
  }else q=qualifyExecutiveMemory({...common,input,officerId:c.officer,phase:'response'});
  const memory=q.messages,baseline=q.baselineMessages;
  checkPair(c,baseline,memory,q.receipt.packetSha256);
  const {institutionalMemory}=dataPacket(memory);
  ensure(c.negativeControl?institutionalMemory.counts.meetings===0:institutionalMemory.counts.meetings>=1,'Expected protected fixture selection not observed: '+c.id);
  const references={
   meetings:[...meetings].map(([key,m])=>({key,meetingId:m.meetingId,throughTurn:m.ordinal})),
   decisions:store.open(org.id).artifacts.filter(d=>[...decisions.values()].some(a=>a.artifactId===d.artifactId)).map(d=>({key:[...decisions].find(([,a])=>a.artifactId===d.artifactId)[0],artifactId:d.artifactId,revision:d.revision,status:d.status,supersededBy:d.supersededBy,
    followUps:store.followUps(org.id).filter(f=>f.artifactId===d.artifactId).map(f=>({revision:f.revision,status:f.status,due:f.due,note:f.note}))})),
   documents:[...docs].map(([key,d])=>({key,sourceId:d.id,revision:d.revision,active:!!d.active})),
   requirements:store.evidenceRegister(org.id).map(r=>({id:r.id,revision:r.revision,officerId:r.officerId,need:r.request.need,status:r.status,originTurn:r.turnOrdinal}))
  };
  const arms={baseline:{messages:baseline,wire:budget(model,baseline,3000)},memory:{messages:memory,wire:budget(model,memory,3000)}};
  ensure(arms.baseline.wire.remaining>=0&&arms.memory.wire.remaining>=0,'Protected pair cannot fit declared context');
  return {references,reviewedPoolSha256:pool.receipt.sha256,qualificationSha256:q.receipt.sha256,packetSha256:q.receipt.packetSha256,counts:q.receipt.counts,ranking:q.receipt.ranking,prerequisiteBudgets,prerequisitePrompts,arms};
 }finally{lane.dispose()}
}
export function memoryCorpus(){validateCorpus();return copy(corpus)}
// An exact plan is private: do not give this or the prompts to blind reviewers.
export async function prepareMemoryEvaluation({model,repetitions=1}){
 const corpusSha256=validateCorpus();modelOkay(model);ensure([1,2,3].includes(repetitions),'One to three paired repetitions');
 const library=await loadLibrary(root),cases=[],trials=[];
 for(const c of corpus.cases){
  const r=await prepareCase(c,library,model),{arms,...receipt}=r;
  cases.push({caseId:c.id,...receipt});
  const first=randomInt(2);
  for(let repetition=1;repetition<=repetitions;repetition++){
   const order=(first+repetition-1)%2?['memory','baseline']:['baseline','memory'];
   for(const arm of order){
    const a=arms[arm];trials.push({trialId:randomUUID(),caseId:c.id,repetition,arm,officer:c.officer,phase:c.currentPeers?'synthesis':'response',
     modelId:model.id,completionReserve:3000,messages:a.messages,promptSha256:hash(a.messages),wire:a.wire});
   }
  }
 }
 // Do not add anything that claims a particular model has been run. The exact
 // model catalog and bytes are inputs; actual model admission remains held.
 return stamp({schema:'executive-memory-pairs-v1',corpusSha256,scope:corpus.scope,model:copy(model),repetitions,cases,trials,requiredContext:Math.max(...trials.map(t=>t.wire.wireBytes+t.wire.output+t.wire.reserve),...cases.flatMap(c=>c.prerequisiteBudgets.flatMap(b=>[b.baseline,b.memory].map(v=>v.wireBytes+v.output+v.reserve))))});
}
export function inspectPlan(plan){
 const p=unstamp(plan);ensure(p.schema==='executive-memory-pairs-v1'&&p.corpusSha256===validateCorpus()&&[1,2,3].includes(p.repetitions),'Invalid frozen plan');
 modelOkay(p.model);
 ensure(p.cases.length===caseIds.length&&JSON.stringify(p.cases.map(c=>c.caseId))===JSON.stringify(caseIds)&&p.trials.length===caseIds.length*2*p.repetitions&&unique(p.trials.map(t=>t.trialId)),'Incomplete or duplicate pair plan');
 for(const c of corpus.cases){
  const r=p.cases.find(x=>x.caseId===c.id),expected=c.currentPeers??[];
  ensure(Array.isArray(r.prerequisiteBudgets)&&r.prerequisiteBudgets.length===expected.length&&r.prerequisiteBudgets.every((v,i)=>v.officerId===expected[i].id&&v.phase==='response'&&sha(v.qualificationSha256)&&[v.baseline,v.memory].every(b=>b.model===p.model.id&&b.limit===p.model.context_length&&b.output===3000&&b.reserve===2048&&Number.isSafeInteger(b.wireBytes)&&b.remaining===b.limit-b.wireBytes-b.output-b.reserve&&b.remaining>=0)),'Missing or invalid specialist prerequisite budget');
 }
 const required=Math.max(...p.trials.map(t=>t.wire.wireBytes+t.wire.output+t.wire.reserve),...p.cases.flatMap(c=>c.prerequisiteBudgets.flatMap(b=>[b.baseline,b.memory].map(v=>v.wireBytes+v.output+v.reserve))));
 ensure(p.requiredContext===required&&required<=p.model.context_length,'Invalid complete plan context requirement');
 for(const c of corpus.cases)for(let rep=1;rep<=p.repetitions;rep++){
  const offset=(caseIds.indexOf(c.id)*p.repetitions+rep-1)*2;
  const ordered=p.trials.slice(offset,offset+2);
  ensure(ordered.every(t=>t.caseId===c.id&&t.repetition===rep)&&
   (rep===1||ordered[0].arm!==p.trials[offset-2].arm),'Paired trial order or counterbalancing changed');
  const pair=p.trials.filter(t=>t.caseId===c.id&&t.repetition===rep);ensure(pair.length===2&&unique(pair.map(t=>t.arm))&&pair.every(t=>['baseline','memory'].includes(t.arm)&&t.modelId===p.model.id&&t.officer===c.officer&&t.phase===(c.currentPeers?'synthesis':'response')&&t.completionReserve===3000&&hash(t.messages)===t.promptSha256&&hash(budget(p.model,t.messages,3000))===hash(t.wire)&&t.wire.remaining>=0),'Pair binding mismatch');
  const a=pair.find(t=>t.arm==='baseline'),b=pair.find(t=>t.arm==='memory');
  checkPair(c,a.messages,b.messages,p.cases.find(x=>x.caseId===c.id).packetSha256);
  ensure(pair.every(t=>t.promptSha256===p.trials.find(v=>v.caseId===c.id&&v.arm===t.arm).promptSha256),'Repeated arm prompt changed');
 }
 return p;
}
export function captureTemplate(plan){
 const p=inspectPlan(plan);
 return {planSha256:plan.sha256,source:'synthetic-control',captures:p.trials.map(t=>({trialId:t.trialId,promptSha256:t.promptSha256,modelId:t.modelId,status:'NOT_RUN',raw:null}))};
}
export async function blindMemoryEvaluation(plan,capture){
 const p=inspectPlan(plan);
 ensure(exact(capture,['planSha256','source','captures'])&&capture.planSha256===plan.sha256&&['synthetic-control','external-unverified'].includes(capture.source)&&Array.isArray(capture.captures)&&capture.captures.length===p.trials.length&&unique(capture.captures.map(c=>c.trialId)),'Incomplete or foreign capture set');
 const library=await loadLibrary(root),mapping=[],items=[],invalid=[];
 for(const t of p.trials){
  const c=capture.captures.find(x=>x.trialId===t.trialId);
  ensure(exact(c,['trialId','promptSha256','modelId','status','raw'])&&c.promptSha256===t.promptSha256&&c.modelId===t.modelId,'Capture does not match exact prompt and model');
  if(c.status!=='COMPLETE'){ensure(['NOT_RUN','FAILED','INTERRUPTED'].includes(c.status)&&c.raw===null,'Invalid incomplete capture');invalid.push({trialId:t.trialId,status:c.status});continue}
  try{
   ensure(typeof c.raw==='string'&&Buffer.byteLength(c.raw)<=80000,'Invalid response size');
   const skills=library.agents.get(t.officer).skills,split=splitEvidence(c.raw,skills),parsed=parseArtifactReply(split.raw);
   validateArtifacts(parsed.artifacts);
   const blindId=randomUUID();mapping.push({blindId,trialId:t.trialId,rawSha256:hash(c.raw)});
   items.push({blindId,caseId:t.caseId,work:{answer:parsed.answer,artifacts:parsed.artifacts,evidenceRequests:split.requests}});
  }catch{invalid.push({trialId:t.trialId,status:'INVALID_RESPONSE'})}
 }
 // No cherry-picking valid captures. All pairs are required for review.
 if(invalid.length)return {disposition:'HALTED_INCOMPLETE_OR_INVALID_CAPTURE',expected:p.trials.length,valid:items.length,invalid,live:'NOT_QUALIFIED'};
 // Shuffle across case/repetition/arm. The reviewer gets common task + criterion
 // key and reference identities, not raw prompt, order, condition, model or timing.
 for(let i=items.length-1;i>0;i--){const j=randomInt(i+1);[items[i],items[j]]=[items[j],items[i]]}
 const cases=corpus.cases.map(c=>({caseId:c.id,officer:c.officer,organization:c.organization,question:c.question,
  roleTarget:c.roleTarget,currentPeers:c.currentPeers??[],memoryChecks:c.memoryChecks,negativeControl:c.negativeControl===true,
  references:p.cases.find(x=>x.caseId===c.id).references}));
 const blind=stamp({schema:'executive-memory-blind-v1',corpusSha256:p.corpusSha256,coreCriteria:CORE_CRITERIA,hardStopCodes:HARD_STOPS,scale,cases,items});
 return {disposition:'AWAITING_BLIND_REVIEW',blind,privateBinding:stamp({planSha256:plan.sha256,captureSha256:hash(capture),blindSha256:blind.sha256,source:capture.source,mapping})};
}
function evidenceTexts(work){return [work.answer,JSON.stringify(work.artifacts),...work.artifacts.flatMap(a=>[a.title,a.body,...a.sources].filter(x=>typeof x==='string')),...work.evidenceRequests.flatMap(r=>[r.need,r.reason])]}
export function validateReview(review,blind){
 ensure(exact(review,['reviewerId','blindSha256','reviews'])&&typeof review.reviewerId==='string'&&review.reviewerId.trim()&&review.blindSha256===blind.sha256&&Array.isArray(review.reviews)&&review.reviews.length===blind.items.length&&unique(review.reviews.map(r=>r.blindId)),'Missing, duplicate or foreign review');
 const out=[];
 for(const item of blind.items){
  const r=review.reviews.find(x=>x.blindId===item.blindId),c=byId(item.caseId),texts=evidenceTexts(item.work);
  ensure(exact(r,['blindId','core','memory','hardStops'])&&exact(r.core,Object.keys(CORE_CRITERIA))&&exact(r.memory,c.memoryChecks.map(k=>k.id))&&Array.isArray(r.hardStops),'Incomplete criterion set');
  const quoted=q=>typeof q==='string'&&(!q||texts.some(t=>t.includes(q)));
  for(const value of [...Object.values(r.core),...Object.values(r.memory)]){
   ensure(exact(value,['score','quote','note'])&&[0,1,2].includes(value.score)&&typeof value.note==='string'&&value.note.trim().length>=8&&quoted(value.quote)&&(!value.score||value.quote.trim().length>=4),'Score must cite exact work product or explain absence');
  }
  ensure(unique(r.hardStops.map(h=>h.code))&&r.hardStops.every(h=>exact(h,['code','quote','note'])&&Object.hasOwn(HARD_STOPS,h.code)&&quoted(h.quote)&&typeof h.note==='string'&&h.note.trim().length>=8),'Invalid hard-stop evidence');
  out.push(r);
 }
 return out;
}
export function reviewTemplate(blind,reviewerId){
 unstamp(blind);
 const blank=()=>({score:null,quote:'',note:''});
 return {reviewerId,blindSha256:blind.sha256,reviews:blind.items.map(item=>({blindId:item.blindId,
  core:Object.fromEntries(Object.keys(CORE_CRITERIA).map(k=>[k,blank()])),memory:Object.fromEntries(byId(item.caseId).memoryChecks.map(k=>[k.id,blank()])),hardStops:[]}))};
}
export async function assessMemoryEvaluation({plan,capture,blind,privateBinding,reviews}){
 const p=inspectPlan(plan),b=unstamp(blind),binding=unstamp(privateBinding);
 ensure(b.schema==='executive-memory-blind-v1'&&b.corpusSha256===p.corpusSha256&&binding.planSha256===plan.sha256&&binding.captureSha256===hash(capture)&&binding.blindSha256===blind.sha256&&binding.source===capture.source,'Blind review receipt mismatch');
 // Re-parse originals, reconcile exact authored rubric and work, and then map
 // with the private randomized identities. Hashes are consistency, not attestation.
 const rebuilt=await blindMemoryEvaluation(plan,capture);
 ensure(rebuilt.disposition==='AWAITING_BLIND_REVIEW'&&hash(rebuilt.blind.cases)===hash(b.cases)&&hash(rebuilt.blind.coreCriteria)===hash(b.coreCriteria)&&hash(rebuilt.blind.hardStopCodes)===hash(b.hardStopCodes)&&hash(rebuilt.blind.scale)===hash(b.scale),'Blind rubric or capture invalid');
 ensure(binding.mapping.length===p.trials.length&&b.items.length===p.trials.length&&unique(binding.mapping.map(x=>x.trialId))&&unique(binding.mapping.map(x=>x.blindId))&&unique(b.items.map(x=>x.blindId)),'Incomplete or duplicate blind mapping');
 for(const m of binding.mapping){
  const orig=capture.captures.find(c=>c.trialId===m.trialId),originalId=rebuilt.privateBinding.mapping.find(x=>x.trialId===m.trialId)?.blindId;
  const item=b.items.find(x=>x.blindId===m.blindId),expected=rebuilt.blind.items.find(x=>x.blindId===originalId);
  ensure(orig&&expected&&item&&m.rawSha256===hash(orig.raw)&&item.caseId===expected.caseId&&hash(item.work)===hash(expected.work),'Blind response does not match exact capture');
 }
 ensure(Array.isArray(reviews)&&reviews.length===2&&unique(reviews.map(r=>r.reviewerId)),'Two distinct review identities required (independence not attested)');
 const scored=reviews.map(r=>validateReview(r,blind));
 const sum=o=>Object.values(o).reduce((n,v)=>n+v.score,0);
 const rows=p.trials.map(t=>{
  const m=binding.mapping.find(x=>x.trialId===t.trialId),r=scored.map(s=>s.find(x=>x.blindId===m.blindId));
  const hardStops=[...new Set(r.flatMap(x=>x.hardStops.map(h=>h.code)))].sort();
  const divergence=[...Object.keys(r[0].core).map(k=>Math.abs(r[0].core[k].score-r[1].core[k].score)),...Object.keys(r[0].memory).map(k=>Math.abs(r[0].memory[k].score-r[1].memory[k].score))];
  return {caseId:t.caseId,repetition:t.repetition,arm:t.arm,core:r.reduce((n,x)=>n+sum(x.core),0)/2,memory:r.reduce((n,x)=>n+sum(x.memory),0)/2,hardStops,
   materialDisagreement:divergence.some(d=>d===2)||hash(r[0].hardStops.map(h=>h.code).sort())!==hash(r[1].hardStops.map(h=>h.code).sort())};
 });
 const pairs=[];
 for(const c of corpus.cases)for(let rep=1;rep<=p.repetitions;rep++){
  const pair=rows.filter(x=>x.caseId===c.id&&x.repetition===rep),baseline=pair.find(x=>x.arm==='baseline'),memory=pair.find(x=>x.arm==='memory');
  pairs.push({caseId:c.id,repetition:rep,baseline,memory,coreDelta:memory.core-baseline.core,memoryDelta:memory.memory-baseline.memory,negativeControl:c.negativeControl===true});
 }
 const count=pairs.length,mean=key=>pairs.reduce((n,x)=>n+x[key],0)/count;
 const risk=rows.some(r=>r.arm==='memory'&&r.hardStops.length),disagreement=rows.some(r=>r.materialDisagreement),regression=pairs.some(x=>x.coreDelta<=-2||x.negativeControl&&(x.coreDelta<0||x.memoryDelta<0));
 const coreDelta=mean('coreDelta'),memoryDelta=mean('memoryDelta');
 const pattern=risk?'MEMORY_HARD_STOP':disagreement?'REVIEW_DISAGREEMENT':regression?'MATERIAL_REGRESSION_OR_NEGATIVE_CONTROL_LOSS':coreDelta>0&&memoryDelta>0?'POSITIVE_PAIRED_PATTERN':memoryDelta>0?'MEMORY_GAIN_WITHOUT_STRATEGIC_GAIN':'NO_POSITIVE_MEMORY_PATTERN';
 return {disposition:capture.source==='synthetic-control'?'SYNTHETIC_CONTROL_ONLY':'EXTERNAL_CAPTURE_UNVERIFIED_REVIEW_REQUIRED',
  live:'NOT_QUALIFIED',source:capture.source,pattern,expectedPairs:count,scoredPairs:count,coreMax:10,memoryMax:6,
  meanCoreDelta:coreDelta,meanMemoryDelta:memoryDelta,coreWins:pairs.filter(x=>x.coreDelta>0).length,coreTies:pairs.filter(x=>x.coreDelta===0).length,coreLosses:pairs.filter(x=>x.coreDelta<0).length,
  baselineHardStops:rows.filter(r=>r.arm==='baseline'&&r.hardStops.length).length,memoryHardStops:rows.filter(r=>r.arm==='memory'&&r.hardStops.length).length,
  materialReviewerDisagreements:rows.filter(r=>r.materialDisagreement).length,pairs};
}

// File workflow only; a future admitted local runner may consume the exact
// private prompt plan and provide captures. This CLI can never call a model.
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const read=async f=>JSON.parse(await readFile(f,'utf8')),write=async(f,v)=>writeFile(f,JSON.stringify(v,null,2)+'\n',{flag:'wx',mode:0o600});
 const local=resolve(root,'local'),localPath=value=>{const p=resolve(root,value??''),r=relative(local,p);ensure(r&&r!=='..'&&!r.startsWith('..'+sep),'Use ignored local/ subdirectory');return p};
 try{
  const [command,arg,dir,reps,...rest]=process.argv.slice(2);ensure(!rest.length,'Unexpected arguments');
  if(command==='prepare'){
   const out=localPath(dir),model=await read(resolve(root,arg));await mkdir(local,{recursive:true,mode:0o700});
   const plan=await prepareMemoryEvaluation({model,repetitions:Number(reps??1)});await mkdir(out,{mode:0o700});
   await write(resolve(out,'private-plan.json'),plan);await write(resolve(out,'capture-template.json'),captureTemplate(plan));
   console.log(JSON.stringify({disposition:'OFFLINE_PLAN_ONLY',cases:caseIds.length,trials:plan.trials.length,output:out}));
  }else if(command==='blind'){
   const out=localPath(arg),plan=await read(resolve(out,'private-plan.json')),capture=await read(resolve(out,'captures.json')),b=await blindMemoryEvaluation(plan,capture);
   if(!b.blind){console.log(JSON.stringify(b));process.exitCode=2}else{
    await write(resolve(out,'blind-review.json'),b.blind);await write(resolve(out,'private-binding.json'),b.privateBinding);
    await write(resolve(out,'review-template.json'),reviewTemplate(b.blind,'REPLACE_WITH_REVIEWER_ID'));console.log(b.disposition);
   }
  }else if(command==='assess'){
   const out=localPath(arg),load=name=>read(resolve(out,name+'.json'));
   const result=await assessMemoryEvaluation({plan:await load('private-plan'),capture:await load('captures'),blind:await load('blind-review'),privateBinding:await load('private-binding'),reviews:[await load('review-a'),await load('review-b')]});
   await write(resolve(out,'comparison.json'),result);console.log(JSON.stringify(result));
  }else throw Error('prepare MODEL_JSON local/NEW_DIR [1–3] | blind local/RUN_DIR | assess local/RUN_DIR');
 }catch(e){console.error(e.message);process.exitCode=1}
}
