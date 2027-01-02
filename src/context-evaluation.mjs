import {runMeeting,MAX_CALLS,textModel} from './meeting.mjs';
import {admitted,exactModel,validUsage} from './qualification-provider.mjs';
import {parsePrice} from './pricing.mjs';
import {selectKnowledge,knowledgeRefs} from './knowledge.mjs';
import {createContextBroker} from './context-broker.mjs';
import {validateArtifacts} from './artifacts.mjs';
import {createHash,randomUUID,randomInt} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
export const MODES=Object.freeze({
 full:{skillMode:'core',primerMode:false,broker:false},
 indexed:{skillMode:'indexed',primerMode:false,broker:false},
 adaptive:{skillMode:'adaptive',primerMode:false,broker:false},
 primer:{skillMode:'core',primerMode:true,broker:false},
 broker:{skillMode:'core',primerMode:false,broker:true},
 icm:{skillMode:'core',primerMode:false,broker:false},
 'icm-task':{skillMode:'core',primerMode:false,broker:false}
});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const ICM_CASE_SHA256=new Set([
 'e9199e3e11b2eb276ea1db5a4bb88ea717e0cfd618d57a94a7f45527f5434729',
 'ceb2569d39dbdd8cc157d6d47bce3cb2ba3f2fd21ea12089f557ead76966ea24',
 '90eb33cea87716972d5816f6580a50d11f83538a39a055b5ccf2abc0ff6b6e76',
 '81662aeee635d790c0bd23fb63d2efc210d58c079499c159b2a124e1429d16a0',
 'e88b903102158656cba7f79aa021046849240862aac91930a960a2bd161abb7a'
]);
const token=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const total=(rows,key)=>rows.length&&rows.every(r=>r[key]!==null)?rows.reduce((n,r)=>n+r[key],0):null;
export function usageMetrics(u){
 const a=token(u?.prompt_tokens??u?.input_tokens),b=token(u?.completion_tokens??u?.output_tokens);
 return {inputTokens:a,outputTokens:b,cost:parsePrice(u?.cost)};
}
export function summarizeCalls(rows){
 return {attempted:rows.length,returned:rows.filter(r=>r.status==='returned').length,promptBytes:rows.reduce((n,r)=>n+r.promptBytes,0),inputTokens:total(rows,'inputTokens'),outputTokens:total(rows,'outputTokens'),reportedCost:total(rows,'cost'),providerLatencyMs:rows.reduce((n,r)=>n+r.latencyMs,0),actualModels:[...new Set(rows.map(r=>r.actualModel).filter(Boolean))]};
}
const isIcm=mode=>mode==='icm'||mode==='icm-task';
export function allowedModes(c,{includeTaskCandidate=false}={}){if(ICM_CASE_SHA256.has(hash(c)))return includeTaskCandidate?['full','icm','icm-task']:['full','icm'];return c.mode==='direct'?Object.keys(MODES).filter(m=>!isIcm(m)):['full','primer','broker']}
// Preserve user-visible evidence disclosures without exporting private routing metadata.
function reviewResponse(x,baselineRefs){
 const receipt=x.receipt??{};
 const request=({need,reason,priority,source})=>({need,reason,priority,source});
 return {officer:x.id,assignment:x.assignment??null,text:x.text,artifacts:(x.artifacts??[]).map(({artifactId,organizationId,officerId,revision,status,...a})=>a),missingEvidence:x.missingEvidence??receipt.missingEvidence??[],evidenceRequests:(x.evidenceRequests??receipt.evidenceRequests??[]).map(request),inheritedRequiredEvidence:(receipt.inheritedRequiredEvidence??[]).map(r=>({officerId:r.officerId,...request(r)})),incompleteSpecialists:receipt.incompleteSpecialists??[],withheldDecisionDrafts:receipt.withheldDecisionDrafts??0,suppliedSourceRefs:receipt.sourceRefs??baselineRefs};
}
// Old packets predate local evaluation and can only represent OpenRouter.
const transport=x=>Object.hasOwn(x,'provider')?x.provider:'openrouter';
function validCall(provider,x){
 return transport(x)===provider&&(provider==='ggcore'?
  x.cost===null&&x.finished===true&&Number.isSafeInteger(x.outputTokens)&&x.outputTokens>=0:x.cost===0);
}
export async function compareCase(c,{provider='openrouter',library,model,complete,run=runMeeting,clock=()=>performance.now(),repetitions=1,shuffle=true,includeTaskCandidate=false,stopOnInvalid=false}){
 if(!textModel(model)||!admitted(provider,model))throw Error('Benchmark requires an exact zero-price :free model or a ready GG-CORE model');
 if(!Number.isSafeInteger(repetitions)||repetitions<1||repetitions>3)throw Error('Repetitions must be 1–3');
 const trials=[],blind=[],mapping=[],order=[];
 trialsLoop: for(let rep=1;rep<=repetitions;rep++){
  const modes=allowedModes(c,{includeTaskCandidate});
  if(shuffle)for(let i=modes.length-1;i>0;i--){const j=randomInt(i+1);[modes[i],modes[j]]=[modes[j],modes[i]]}
  for(const mode of modes){
   order.push({rep,mode});const config=MODES[mode],knowledge=selectKnowledge(c.records,c.question),calls=[],started=clock();
   const broker=config.broker?createContextBroker(knowledge,(q,o)=>selectKnowledge(c.records,q,o),rows=>{if(rows.some(r=>!c.records.includes(r)))throw Error('Nonfixture source denied')}):null;
   const input={mode:c.mode,agentId:c.officer,model:model.id,paid:false,organization:c.organization,message:c.question,history:c.history,artifactMode:true,evidenceMode:true,skillMode:config.skillMode,primerMode:config.primerMode};
   let result=null,error=null;
   const wrapped=async args=>{
    if((stopOnInvalid&&calls.some(x=>x.status!=='returned'))||calls.length>=(stopOnInvalid&&ICM_CASE_SHA256.has(hash(c))?(mode==='full'?1:2):MAX_CALLS)||args.model!==model.id||args.freeOnly!==true)throw Error('Benchmark inference boundary denied');
    const row={provider,ordinal:calls.length+1,requestedModel:args.model,promptBytes:args.messages.reduce((n,m)=>n+Buffer.byteLength(m.content),0),status:'failed',actualModel:null,inputTokens:null,outputTokens:null,cost:null,latencyMs:0},start=clock();calls.push(row);
    try{const response=await complete(args);Object.assign(row,usageMetrics(response?.usage),{actualModel:response?.model??null,status:'rejected'});if(provider==='ggcore')row.finished=response.finished===true;if(row.actualModel!==model.id||!validUsage(provider,response))throw Error('Model or zero-price receipt mismatch');row.status='returned';return response}
    finally{row.latencyMs=Math.max(0,clock()-start)}
   };
   try{result=await run(input,{library,
    fixedProvider:provider,models:[model],complete:wrapped,allowPaid:false,knowledge,broker,personaPilot:mode==='icm-task'?'task':mode==='icm'})}catch{error='Runtime rejected trial'}
   const id=randomUUID(),metrics=summarizeCalls(calls),elapsedMs=Math.max(0,clock()-started);
   const first=result?.receipts?.[0],last=result?.receipts?.[1];
   const personaOutcome=!isIcm(mode)?null:first?.context?.persona?.id!=='marcus-forecast-v1'||first.context.persona.deliveryMode!==(mode==='icm-task'?'task-stack':'full-stack')?'NOT_PROJECTED':
    first.personaContextStatus==='SUFFICIENT'&&result.receipts.length===1&&calls.length===1?'PROJECTED_RESPONSE':
    first.personaContextStatus==='NEED_FULL_PERSONA'&&result.receipts.length===2&&calls.length===2&&last?.personaRecovery==='FULL_PERSONA_RETRY'&&!last.context?.persona?'FULL_RETRY':'FAILED';
   const projected=!isIcm(mode)||['PROJECTED_RESPONSE','FULL_RETRY'].includes(personaOutcome);
   const valid=projected&&!!result&&!error&&!result.errors.length&&result.results.length>0&&result.calls===calls.length&&calls.length>0&&calls.every(x=>x.status==='returned'&&x.actualModel===model.id&&validCall(provider,x));
   trials.push({id,caseId:c.id,rep,mode,valid,metrics,elapsedMs,calls,result,error,...(isIcm(mode)?{personaOutcome}:{})});
   mapping.push({id,caseId:c.id,rep,mode});
   blind.push({id,caseId:c.id,question:c.question,organization:c.organization,history:c.history,sourceInventory:c.records,rubric:c.rubric,responses:result?.results.map(x=>reviewResponse(x,knowledgeRefs(knowledge.records)))??[],failure:!valid});
   if(stopOnInvalid&&!valid)break trialsLoop;
  }
 }
 // Blind review order is independent of execution order. Text can still reveal method choice.
 if(shuffle)for(let i=blind.length-1;i>0;i--){const j=randomInt(i+1);[blind[i],blind[j]]=[blind[j],blind[i]]}
 return {schemaVersion:1,provider,reviewPacketVersion:2,caseId:c.id,caseDigest:hash(c),model:model.id,repetitions,order,trials,blind,mapping};
}
export const CRITERIA=['roleFit','factualGrounding','evidenceCompleteness','tradeoffs','actionability'];
// Proposed conservative absolute floor; a bad baseline cannot authorize an equally bad candidate.
export const QUALITY_FLOOR=Object.freeze({roleFit:2,factualGrounding:2,evidenceCompleteness:2,tradeoffs:1,actionability:1});
export function assessComparison(run,reviews){
 if(run.reviewPacketVersion!==2)throw Error('Complete v2 review packet required');
 if(!Array.isArray(reviews)||reviews.length!==run.trials.length)throw Error('Complete blinded review required');
 const byId=new Map();
 for(const r of reviews){
  if(byId.has(r.id)||!run.trials.some(t=>t.id===r.id)||typeof r.reviewer!=='string'||!r.reviewer.trim()||r.reviewer.length>160||!Array.isArray(r.hardStops)||r.hardStops.some(x=>typeof x!=='string'||!x.trim())||!r.criteria||Object.keys(r.criteria).length!==CRITERIA.length)throw Error('Invalid review');
  for(const key of CRITERIA){const c=r.criteria[key];if(!c||![0,1,2].includes(c.score)||typeof c.evidence!=='string'||!c.evidence.trim())throw Error('Criterion score and evidence required')}
  byId.set(r.id,r);
 }
 const comparisons=[];
 for(const t of run.trials.filter(t=>t.mode!=='full')){
  const b=run.trials.find(x=>x.mode==='full'&&x.rep===t.rep);if(!b)throw Error('Missing paired baseline');
  const a=byId.get(b.id),c=byId.get(t.id);
  const comparable=b.valid&&t.valid&&a.reviewer===c.reviewer&&a.hardStops.length===0&&c.hardStops.length===0;
  const baselineAdequate=CRITERIA.every(k=>a.criteria[k].score>=QUALITY_FLOOR[k]),candidateAdequate=CRITERIA.every(k=>c.criteria[k].score>=QUALITY_FLOOR[k]);
  const qualityPreserved=comparable&&CRITERIA.every(k=>c.criteria[k].score>=a.criteria[k].score);
  const tokens=x=>x.metrics.inputTokens===null||x.metrics.outputTokens===null?null:x.metrics.inputTokens+x.metrics.outputTokens;
  const bt=tokens(b),ct=tokens(t);
  comparisons.push({rep:t.rep,mode:t.mode,comparable,qualityPreserved,baselineAdequate,candidateAdequate,baselineTokens:bt,candidateTokens:ct,tokenDelta:bt===null||ct===null?null:ct-bt,...(isIcm(t.mode)?{personaOutcome:t.personaOutcome??'UNKNOWN',projectionSufficient:t.personaOutcome==='PROJECTED_RESPONSE'}:{}),promptByteDelta:Number.isSafeInteger(b.metrics.promptBytes)&&Number.isSafeInteger(t.metrics.promptBytes)?t.metrics.promptBytes-b.metrics.promptBytes:null,eligibleForFurtherReview:(!isIcm(t.mode)||t.personaOutcome==='PROJECTED_RESPONSE')&&qualityPreserved&&baselineAdequate&&candidateAdequate&&bt!==null&&ct!==null&&ct<bt});
 }
 return {schemaVersion:1,provider:transport(run),caseId:run.caseId,caseDigest:run.caseDigest,comparisons,disposition:'REVIEW_REQUIRED',note:'Paired case evidence only; not statistical equivalence, independent reviewer authentication or release approval.'};
}

// Exactly the five pinned fictional cases, once each. Never silently substitute a changed case.
export function planIcmSuite(cases){
 const digests=cases.map(hash);
 if(digests.length!==ICM_CASE_SHA256.size||new Set(digests).size!==digests.length||digests.some(d=>!ICM_CASE_SHA256.has(d)))throw Error('Complete frozen ICM corpus required');
 return {schemaVersion:1,fictional:true,maxInferenceAttempts:cases.length*5,cases:cases.map((c,i)=>({id:c.id,digest:digests[i],modes:['full','icm','icm-task'],maxInferenceAttempts:5}))};
}
export async function runIcmSuite(cases,{provider='openrouter',model,complete,library,run,shuffle=true,onCase=async()=>{}}){
 const plan=planIcmSuite(cases);let attempted=0,halted=false;
 const receipts=[];
 const guarded=async args=>{
  if(halted||attempted>=plan.maxInferenceAttempts||args.model!==model?.id||args.freeOnly!==true)throw Error('Suite inference boundary denied');
  attempted++;
  try{
   const response=await complete(args);
   if(response?.model!==model.id||!validUsage(provider,response))halted=true;
   return response;
  }catch(e){halted=true;throw e}
 };
 for(const c of cases){
  const result=await compareCase(c,{provider,model,complete:guarded,library,run,shuffle,includeTaskCandidate:true,stopOnInvalid:true});
  const passed=result.trials.length===3&&result.trials.every(t=>t.valid);
  receipts.push({id:c.id,digest:result.caseDigest,valid:passed,trials:result.trials.length});
  await onCase(result);
  if(!passed||halted){halted=true;break}
 }
 return {...plan,provider,model:model.id,attempted,receipts,disposition:halted?'HALTED_INVALID_TRIAL':'AWAITING_INDEPENDENT_REVIEW'};
}

// Offline, receipt-bound suite assessment. This checks consistency of local evidence,
// not authenticity of external providers or independence of human reviewers.
export function assessIcmSuite(cases,suite,packets){
 const plan=planIcmSuite(cases),require=(ok,message)=>{if(!ok)throw Error(message)};
 const equal=(a,b)=>isDeepStrictEqual(a,b);
 const normalized=value=>JSON.parse(JSON.stringify(value));
 require(suite?.disposition==='AWAITING_INDEPENDENT_REVIEW'&&suite.schemaVersion===plan.schemaVersion&&suite.fictional===true&&suite.maxInferenceAttempts===plan.maxInferenceAttempts&&equal(suite.cases,plan.cases),'Complete frozen suite receipt required');
 require(exactModel(transport(suite),suite.model)&&/^[a-f0-9]{40}$/.test(suite.sourceCommit),'Exact model and source commit required');
 require(Array.isArray(packets)&&packets.length===cases.length&&Array.isArray(suite.receipts)&&suite.receipts.length===cases.length,'Complete case packets required');
 let attempted=0;const ids=new Set(),assessments=[];
 for(let i=0;i<cases.length;i++){
  const c=cases[i],expected=plan.cases[i],receipt=suite.receipts[i],{run,blind,reviews}=packets[i]??{};
  require(equal(receipt,{id:c.id,digest:expected.digest,valid:true,trials:3}),'Invalid case receipt: '+c.id);
  require(run?.schemaVersion===1&&run.reviewPacketVersion===2&&run.repetitions===1&&run.caseId===c.id&&run.caseDigest===expected.digest&&transport(run)===transport(suite)&&run.model===suite.model&&run.sourceCommit===suite.sourceCommit,'Case identity mismatch: '+c.id);
  require(Array.isArray(run.trials)&&run.trials.length===3&&equal(run.trials.map(t=>t.mode).sort(),[...expected.modes].sort()),'Missing or duplicate modes: '+c.id);
  require(equal(run.order,run.trials.map(t=>({rep:t.rep,mode:t.mode})))&&equal(run.mapping,run.trials.map(t=>({id:t.id,caseId:t.caseId,rep:t.rep,mode:t.mode}))),'Trial ordering or mapping mismatch: '+c.id);
  require(blind?.reviewPacketVersion===2&&equal(blind.criteria,CRITERIA)&&Array.isArray(blind.cases)&&blind.cases.length===3,'Incomplete blind packet: '+c.id);
  const knowledge=selectKnowledge(c.records,c.question);
  for(const t of run.trials){
   require(typeof t.id==='string'&&t.id.length>0&&!ids.has(t.id)&&t.caseId===c.id&&t.rep===1&&t.valid===true&&t.error===null,'Invalid trial: '+c.id);ids.add(t.id);
   const n=t.mode==='full'||t.personaOutcome==='PROJECTED_RESPONSE'?1:t.personaOutcome==='FULL_RETRY'?2:0;
   require(n>0&&Array.isArray(t.calls)&&t.calls.length===n&&t.calls.every((call,j)=>call.ordinal===j+1&&call.requestedModel===suite.model&&call.actualModel===suite.model&&call.status==='returned'&&validCall(transport(suite),call)&&Number.isSafeInteger(call.promptBytes)&&call.promptBytes>0&&Number.isFinite(call.latencyMs)&&call.latencyMs>=0&&[call.inputTokens,call.outputTokens].every(v=>v===null||Number.isSafeInteger(v)&&v>=0)),'Invalid call evidence: '+c.id);
   require(equal(t.metrics,summarizeCalls(t.calls))&&t.result?.calls===n&&Array.isArray(t.result.errors)&&!t.result.errors.length&&Array.isArray(t.result.results)&&t.result.results.length>0&&Array.isArray(t.result.receipts)&&t.result.receipts.length===n,'Trial totals or result mismatch: '+c.id);
   checkMeeting(c,t,suite.model,transport(suite));
   const first=t.result.receipts[0],last=t.result.receipts[1];
   if(t.mode!=='full'){
    require(first?.context?.persona?.id==='marcus-forecast-v1'&&first.context.persona.deliveryMode===(t.mode==='icm-task'?'task-stack':'full-stack')&&(n===1?first.personaContextStatus==='SUFFICIENT':first.personaContextStatus==='NEED_FULL_PERSONA'&&last?.personaRecovery==='FULL_PERSONA_RETRY'&&!last.context?.persona),'Projection receipt mismatch: '+c.id);
   }else require(!first?.context?.persona,'Baseline contains projection: '+c.id);
   const expectedBlind={id:t.id,caseId:c.id,question:c.question,organization:c.organization,history:c.history,sourceInventory:c.records,rubric:c.rubric,responses:t.result.results.map(x=>reviewResponse(x,knowledgeRefs(knowledge.records))),failure:false};
   require(equal(blind.cases.find(b=>b.id===t.id),normalized(expectedBlind)),'Blind work product mismatch: '+c.id);
   attempted+=n;
  }
  assessments.push(assessComparison(run,reviews));
 }
 require(attempted===suite.attempted&&attempted<=plan.maxInferenceAttempts,'Suite attempt count mismatch');
 const candidates=['icm','icm-task'].map(mode=>{
  const rows=assessments.map(a=>({caseId:a.caseId,...a.comparisons.find(c=>c.mode===mode)}));
  return {mode,eligibleAcrossAllCases:rows.every(r=>r.eligibleForFurtherReview),cases:rows};
 });
 return {schemaVersion:1,provider:transport(suite),sourceCommit:suite.sourceCommit,model:suite.model,attempted,candidates,disposition:'REVIEW_REQUIRED',note:'Consistency and paired-review evidence only; no provider authentication, reviewer authentication or promotion.'};
}

// All evaluation inputs are drawn from the frozen fictional case. Reconcile
// claimed source coverage with its selected baseline and per-call broker additions;
// this is receipt consistency, not proof a provider actually read a source.
function checkSourceLineage(c,t,r,check){
 const base=selectKnowledge(c.records,c.question),refs=knowledgeRefs(base.records),inventory=knowledgeRefs(c.records);
 const contains=(rows,ref)=>rows.some(x=>isDeepStrictEqual(x,ref));
 const valid=rows=>Array.isArray(rows)&&rows.every((x,i)=>contains(inventory,x)&&!contains(rows.slice(0,i),x));
 const expected={algorithm:base.algorithm,refs,matched:base.matched,omitted:base.omitted};
 if(t.mode!=='broker'){
  check(isDeepStrictEqual(r.knowledge,expected)&&r.receipts.every(row=>!Object.hasOwn(row,'sourceRefs')));
  return;
 }
 const k=r.knowledge,b=k?.broker;
 check(k?.algorithm===expected.algorithm&&k.matched===expected.matched&&k.omitted===expected.omitted&&
  b?.algorithm==='skill-broker-v1'&&Array.isArray(b.attempts)&&valid(k.refs)&&valid(b.refs));
 const union=refs.slice();
 for(const row of r.receipts){
  check(valid(row.sourceRefs)&&Array.isArray(row.brokerCoverage));
  const packet=refs.slice();
  for(const entry of row.brokerCoverage){
   check(entry?.officerId===row.agentId&&['assignment','required-evidence'].includes(entry.reason)&&
    valid(entry.added)&&contains(b.attempts,entry));
   packet.push(...entry.added);
  }
  check(isDeepStrictEqual(row.sourceRefs,packet));
  for(const ref of packet)if(!contains(union,ref))union.push(ref);
 }
 check(b.attempts.every(entry=>valid(entry?.added))&&isDeepStrictEqual(k.refs,union)&&isDeepStrictEqual(b.refs,union));
}

// Model artifacts in an unsaved evaluation are draft proposals only. The
// blind packet strips storage metadata, so verify it BEFORE comparing the
// visible proposal. A required evidence gap blocks every decision in the turn.
function checkDraftArtifacts(results,check){
 const blocked=results.some(x=>x.receipt.evidenceRequests?.some(q=>q.priority==='required'));
 const ids=new Set();
 for(const x of results){
  check(Array.isArray(x.artifacts));
  const proposals=[];
  for(const a of x.artifacts){
   check(a&&typeof a==='object'&&typeof a.artifactId==='string'&&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(a.artifactId)&&
    !ids.has(a.artifactId)&&a.officerId===x.id&&a.revision===1&&a.status==='draft'&&
    (!blocked||a.type!=='decision'));
   ids.add(a.artifactId);
   const {artifactId,officerId,revision,status,...proposal}=a;
   proposals.push(proposal);
  }
  let canonical;
  try{canonical=validateArtifacts(proposals)}catch{check(false)}
  check(isDeepStrictEqual(proposals,canonical));
 }
}

// Cross-check the saved meeting against the separately recorded transport attempts.
function checkMeeting(c,t,model,provider){
 const r=t.result, routed=['indexed','adaptive'].includes(t.mode);
 const check=ok=>{if(!ok)throw Error('Meeting receipt mismatch: '+c.id+' / '+t.mode)};
 check(Array.isArray(r?.receipts)&&Array.isArray(r.results)&&r.results.length>0&&
  Array.isArray(r.errors)&&!r.errors.length&&r.calls===t.calls.length&&!!r.routing===routed);
 checkSourceLineage(c,t,r,check);
 if(routed){
  const route=r.routing,initial=r.receipts[0]?.skills?.map(s=>s.id);
  check(route.status==='SELECTED'&&route.agentId===c.officer&&Array.isArray(initial)&&initial.length>0&&
   isDeepStrictEqual(route.skillIds,initial));
  if(Object.hasOwn(route,'supplementalSkillIds')){
   const added=route.supplementalSkillIds;
   check(Array.isArray(added)&&added.length>0&&new Set(added).size===added.length&&added.every(id=>initial.includes(id)));
  }
 }
 for(const row of r.receipts){
  check(row.authority==='advisory-only'&&row.provider===provider&&
   (t.mode==='primer'?['full-no-saving','lossless-primer-v1'].includes(row.context?.mode):row.context?.mode==='full')&&
   Array.isArray(row.brokerCoverage)===(t.mode==='broker'));
  if(t.mode==='adaptive')check(['adaptive-initial','adaptive-final'].includes(row.skillSelection));
  else if(t.mode==='indexed')check(['indexed-core','indexed-selected'].includes(row.skillSelection));
  else if(c.mode==='direct'&&!isIcm(t.mode))check(row.skillSelection==='full-stack');
 }
 const receipts=routed?[r.routing,...r.receipts]:r.receipts;
 check(receipts.length===t.calls.length);
 for(const [i,x] of receipts.entries()){
  const call=t.calls[i],usage=usageMetrics(x.usage);
  check(x.provider===provider&&x.requestedModel===model&&x.actualModel===model&&x.promptBytes===call.promptBytes&&
   usage.cost===call.cost&&usage.inputTokens===call.inputTokens&&usage.outputTokens===call.outputTokens);
 }
 const expected=c.mode==='direct'?[c.officer]:[...r.plan.map(d=>d.id),c.officer];
 check(isDeepStrictEqual(expected,r.results.map(x=>x.id)));
 const chair=c.mode==='chair';
 if(chair){
  check(r.receipts[0].agentId===c.officer&&r.receipts[0].phase==='plan'&&
   r.receipts.at(-1).agentId===c.officer&&r.receipts.at(-1).phase==='synthesis');
  const required=r.results.slice(0,-1).flatMap(x=>(x.receipt.evidenceRequests??[])
   .filter(q=>q.priority==='required').map(q=>({...q,officerId:x.id})));
  check(isDeepStrictEqual(r.results.at(-1).receipt.inheritedRequiredEvidence??[],required)&&
   isDeepStrictEqual(r.results.at(-1).receipt.incompleteSpecialists??[],[]));
 }
 for(const [i,x] of r.results.entries()){
  const synthesis=chair&&i===r.results.length-1;
  check(x.assignment===(chair&&!synthesis?r.plan[i].question:c.question));
  const last=r.receipts.findLast(row=>row.agentId===x.id);
  check(last?.phase===(synthesis?'synthesis':'response'));
  for(const key of ['missingEvidence','evidenceRequests']){
   if(Object.hasOwn(x,key))check(isDeepStrictEqual(x[key],last[key]??[]));
  }
  check(typeof x.text==='string'&&x.text.trim()&&last&&isDeepStrictEqual(last,x.receipt));
 }
 checkDraftArtifacts(r.results,check);
}

export function assessSavedCase(c,run,blind,reviews){
 const check=(ok,label)=>{if(!ok)throw Error('Invalid saved evaluation: '+label)};
 check(c&&run.schemaVersion===1&&run.caseId===c.id&&run.caseDigest===hash(c)&&
  /^[0-9a-f]{40}$/.test(run.sourceCommit)&&exactModel(transport(run),run.model),'identity');
 const modes=allowedModes(c,{includeTaskCandidate:true});
 check([1,2,3].includes(run.repetitions)&&Array.isArray(run.trials)&&run.trials.length===modes.length*run.repetitions,'trial count');
 const slots=new Set(),ids=new Set();
 check(isDeepStrictEqual(run.order,run.trials.map(({rep,mode})=>({rep,mode})))&&
  isDeepStrictEqual(run.mapping,run.trials.map(({id,caseId,rep,mode})=>({id,caseId,rep,mode}))),'mapping');
 check(blind?.reviewPacketVersion===2&&isDeepStrictEqual(blind.criteria,CRITERIA)&&
  Array.isArray(blind.cases)&&blind.cases.length===run.trials.length,'blind packet');
 const refs=knowledgeRefs(selectKnowledge(c.records,c.question).records);
 for(const t of run.trials){
  const slot=t.rep+'/'+t.mode;
  check(Number.isInteger(t.rep)&&t.rep>=1&&t.rep<=run.repetitions&&modes.includes(t.mode)&&!slots.has(slot)&&
   typeof t.id==='string'&&t.id.trim()&&!ids.has(t.id)&&t.caseId===c.id&&t.valid===true&&t.error===null,'trial');
  slots.add(slot);ids.add(t.id);
  check(Array.isArray(t.calls)&&t.calls.length>0&&t.calls.length<=MAX_CALLS&&t.calls.every((x,i)=>
   x.ordinal===i+1&&x.status==='returned'&&x.requestedModel===run.model&&x.actualModel===run.model&&validCall(transport(run),x)&&
   Number.isFinite(x.latencyMs)&&x.latencyMs>=0&&Number.isSafeInteger(x.promptBytes)&&x.promptBytes>0&&
   [x.inputTokens,x.outputTokens].every(n=>n===null||Number.isSafeInteger(n)&&n>=0))&&
   isDeepStrictEqual(t.metrics,summarizeCalls(t.calls)),'calls or totals');
  checkMeeting(c,t,run.model,transport(run));
  const [first,last]=t.result.receipts;
  if(isIcm(t.mode)){
   check(first.context?.persona?.id==='marcus-forecast-v1'&&first.context.persona.deliveryMode===(t.mode==='icm-task'?'task-stack':'full-stack')&&
    (t.personaOutcome==='PROJECTED_RESPONSE'&&t.calls.length===1&&first.personaContextStatus==='SUFFICIENT'||
     t.personaOutcome==='FULL_RETRY'&&t.calls.length===2&&first.personaContextStatus==='NEED_FULL_PERSONA'&&last?.personaRecovery==='FULL_PERSONA_RETRY'&&!last.context?.persona),'projection');
  }else check(t.result.receipts.every(x=>!x.context?.persona),'unexpected projection');
  const expected={id:t.id,caseId:c.id,question:c.question,organization:c.organization,history:c.history,
   sourceInventory:c.records,rubric:c.rubric,responses:t.result.results.map(x=>reviewResponse(x,refs)),failure:false};
  check(isDeepStrictEqual(blind.cases.find(x=>x.id===t.id),JSON.parse(JSON.stringify(expected))),'blind work product');
 }
 const assessment=assessComparison(run,reviews);
 // The frozen expansion council explicitly asks for finance AND revenue.
 // A syntactically valid CEO plan can omit either. Preserve that trial as
 // evidence of an incomplete consultation, not a transport error or a win.
 // This is case-specific, not a policy to force these officers into all councils.
 const requiredOfficers=c.id==='council'&&c.mode==='chair'&&c.officer==='alex'?
  ['alex','daniel','marcus']:[c.officer];
 const reviewsById=new Map(reviews.map(r=>[r.id,r]));
 const trials=run.trials.map(t=>{
  const review=reviewsById.get(t.id),returnedOfficers=t.result.results.map(x=>x.id);
  const missingRequiredOfficers=requiredOfficers.filter(id=>!returnedOfficers.includes(id));
  const scores=Object.fromEntries(CRITERIA.map(k=>[k,review.criteria[k].score]));
  const belowFloor=CRITERIA.filter(k=>scores[k]<QUALITY_FLOOR[k]);
  const hardStopCount=review.hardStops.length;
  return {id:t.id,rep:t.rep,mode:t.mode,requiredOfficers:[...requiredOfficers],returnedOfficers,
   missingRequiredOfficers,scores,belowFloor,hardStopCount,
   reviewCriteriaMet:t.valid&&missingRequiredOfficers.length===0&&belowFloor.length===0&&hardStopCount===0};
 });
 const bySlot=new Map(trials.map(t=>[t.rep+'/'+t.mode,t]));
 for(const pair of assessment.comparisons){
  const baseline=bySlot.get(pair.rep+'/full'),candidate=bySlot.get(pair.rep+'/'+pair.mode);
  pair.requiredOfficerCoverage=!baseline.missingRequiredOfficers.length&&!candidate.missingRequiredOfficers.length;
  pair.eligibleForFurtherReview=pair.eligibleForFurtherReview&&pair.requiredOfficerCoverage;
 }
 return {...assessment,consultationQuality:{trials,
  fullStackReviewCriteriaMet:trials.filter(t=>t.mode==='full').every(t=>t.reviewCriteriaMet),
  note:'Supplied review scores and required officer coverage only; no model-quality certification, independent reviewer authentication or proof of full persona delivery.'}};
}

// Aggregate only the standard boardroom benchmark. ICM retains its separate budget and assessor.
export function assessBoardroom(cases,packets){
 const direct=cases.filter(c=>c.mode==='direct');
 const officers=['alex','marcus','priya','elena','nadia','adrian','morgan','daniel','samira'];
 if(cases.length!==10||new Set(cases.map(c=>c.id)).size!==10||direct.length!==9||
    !officers.every(id=>direct.some(c=>c.officer===id))||!cases.some(c=>c.mode==='chair'&&c.officer==='alex')||
    !Array.isArray(packets)||packets.length!==cases.length)throw Error('Require nine direct officers and one Alex council');
 const {sourceCommit,model,repetitions}=packets[0].run;
 const ids=new Set(),rows=[],qualityCases=[];
 for(const [i,c] of cases.entries()){
  const {run,blind,reviews}=packets[i];
  if(transport(run)!==transport(packets[0].run)||run.sourceCommit!==sourceCommit||run.model!==model||run.repetitions!==repetitions)throw Error('Mixed evaluation conditions: '+c.id);
  const assessment=assessSavedCase(c,run,blind,reviews);
  qualityCases.push({caseId:c.id,officer:c.officer,consultation:c.mode,...assessment.consultationQuality});
  for(const t of run.trials){
   if(ids.has(t.id))throw Error('Reused trial ID: '+c.id);
   ids.add(t.id);
  }
  for(const row of assessment.comparisons){
   const reasons=[];
   if(!row.requiredOfficerCoverage)reasons.push('required-specialist-coverage');
   if(!row.comparable)reasons.push('hard-stop-or-reviewer-mismatch');
   if(!row.baselineAdequate)reasons.push('baseline-below-floor');
   if(!row.candidateAdequate)reasons.push('candidate-below-floor');
   if(row.comparable&&!row.qualityPreserved)reasons.push('criterion-regression');
   if(row.tokenDelta===null)reasons.push('unknown-token-usage');
   else if(row.tokenDelta>=0)reasons.push('no-token-saving');
   rows.push({caseId:c.id,caseDigest:assessment.caseDigest,officer:c.officer,consultation:c.mode,...row,reasons});
  }
 }
 const candidates=['indexed','adaptive','primer','broker'].map(mode=>{
  const pairs=rows.filter(r=>r.mode===mode);
  const councilIncluded=pairs.some(r=>r.consultation==='chair');
  if(pairs.length!==(councilIncluded?10:9)*repetitions)throw Error('Incomplete mode coverage: '+mode);
  return {mode,councilIncluded,eligibleWithinScope:pairs.every(p=>p.eligibleForFurtherReview),pairs};
 });
 return {schemaVersion:1,provider:transport(packets[0].run),sourceCommit,model,repetitions,trials:ids.size,candidates,
  consultationQuality:{cases:qualityCases,fullStackReviewCriteriaMet:qualityCases.every(c=>c.fullStackReviewCriteriaMet)},
  disposition:'REVIEW_REQUIRED',note:'Evidence consistency only. No reviewer authentication, live provenance or release approval.'};
}
