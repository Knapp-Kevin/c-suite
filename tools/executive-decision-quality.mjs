// Offline 2x2 factorial comparison. No inference provider, transport, production
// switch, write to workspace memory, or approval. Review receipts are not attestation.
import {createHash,randomUUID,randomInt} from 'node:crypto';
import {readFile,mkdir,writeFile,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,relative,sep} from 'node:path';
import {prepareMemoryEvaluation,memoryCorpus,CORE_CRITERIA,HARD_STOPS,REVIEW_SCALE,reviewTemplate,validateReview} from './executive-memory-evaluation.mjs';
import {rebuildExecutiveCapacity,createCapacityReplyChecker} from './executive-context-capacity.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const eq=(a,b)=>hash(a)===hash(b);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const ensure=(condition,message)=>{if(!condition)throw Error(message)};
const stamp=v=>({...v,sha256:hash(v)});
const unstamp=v=>{ensure(v&&typeof v.sha256==='string','Missing receipt');const {sha256,...rest}=v;ensure(hash(rest)===sha256,'Receipt digest mismatch');return rest};
const unique=arr=>new Set(arr).size===arr.length;
const idOkay=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
const shuffled=arr=>{const a=[...arr];for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const CONDITIONS=Object.freeze(['full-baseline','full-memory','optimized-baseline','optimized-memory']);
const condition=(lane,arm)=>(lane==='full'?'full':'optimized')+'-'+arm;
const phaseKey=t=>JSON.stringify([t.caseId,t.officer,t.phase,t.scored]);
const rowKey=t=>JSON.stringify([phaseKey(t),t.condition]);
const GENERATION=Object.freeze({maxOutput:3000,temperature:0,seed:null,contextIsolation:'fresh-per-attempt'});
const corpus=memoryCorpus();
function rows(study){
 return ['full','task-stack'].flatMap(lane=>study.results[lane].trials.map(t=>({...t,condition:condition(lane,t.arm)})));
}
function reviewCases(study){
 return corpus.cases.map(c=>({caseId:c.id,officer:c.officer,organization:c.organization,question:c.question,roleTarget:c.roleTarget,currentPeers:c.currentPeers??[],
  memoryChecks:c.memoryChecks,negativeControl:c.negativeControl===true,references:study.reviewReferences.find(r=>r.caseId===c.id).references}));
}
const budgetSummary=all=>({expected:all.length,scored:all.filter(t=>t.scored).length,prerequisites:all.filter(t=>!t.scored).length,
 fit:all.filter(t=>t.wire.remaining>=0).length,blocked:all.filter(t=>t.wire.remaining<0).length,requiredContext:Math.max(...all.map(t=>t.wire.wireBytes+t.wire.output+t.wire.reserve))});
export async function prepareDecisionQuality({model}){
 const reference=await prepareMemoryEvaluation({model:{...model,context_length:1000000},repetitions:1});
 const study=await rebuildExecutiveCapacity({model,reference}),all=rows(study),order=shuffled(CONDITIONS);
 // A balanced Latin rotation for scored tasks and specialist previews separately:
 // each condition occupies each position 3 times (scored), once (preview).
 const groups=[...new Set(all.map(phaseKey))],trials=[];let scoreIndex=0,previewIndex=0;
 for(const key of groups){
  const group=all.filter(t=>phaseKey(t)===key),offset=(group[0].scored?scoreIndex++:previewIndex++)%4;
  for(let pos=0;pos<4;pos++){
   const t=group.find(t=>t.condition===order[(offset+pos)%4]);
   trials.push({trialId:randomUUID(),position:pos+1,...t});
  }
 }
 const summary=budgetSummary(all);
 return stamp({schema:'executive-decision-factorial-v1',corpusSha256:study.corpusSha256,contractSha256:study.contractSha256,model:structuredClone(model),generation:GENERATION,generationSha256:hash(GENERATION),
  reference,order,summary,disposition:summary.blocked?'BLOCKED_COMPLETE_PLAN_CONTEXT':'OFFLINE_ONLY',trials});
}
async function inspect(plan){
 const p=unstamp(plan);
 ensure(exact(p,['schema','corpusSha256','contractSha256','model','generation','generationSha256','reference','order','summary','disposition','trials'])&&p.schema==='executive-decision-factorial-v1'&&eq(p.generation,GENERATION)&&p.generationSha256===hash(GENERATION)&&p.order.length===4&&unique(p.order)&&p.order.every(c=>CONDITIONS.includes(c)),'Invalid factorial settings or order');
 const study=await rebuildExecutiveCapacity({model:p.model,reference:p.reference}),all=rows(study);
 ensure(p.corpusSha256===study.corpusSha256&&p.contractSha256===study.contractSha256&&eq(p.summary,budgetSummary(all))&&p.disposition===(p.summary.blocked?'BLOCKED_COMPLETE_PLAN_CONTEXT':'OFFLINE_ONLY'),'Invalid corpus or budget summary');
 ensure(p.trials.length===64&&unique(p.trials.map(t=>t.trialId))&&p.trials.every(t=>idOkay(t.trialId))&&unique(p.trials.map(rowKey)),'Incomplete/duplicate trial denominator');
 const groups=[...new Set(all.map(phaseKey))];let scoreIndex=0,previewIndex=0,k=0;
 for(const key of groups){
  const group=all.filter(t=>phaseKey(t)===key),offset=(group[0].scored?scoreIndex++:previewIndex++)%4;
  for(let pos=0;pos<4;pos++){
   const {trialId,position,...row}=p.trials[k++],expected=group.find(t=>t.condition===p.order[(offset+pos)%4]);
   ensure(position===pos+1&&eq(row,expected),'Exact prompt/condition/phase or dispatch order mismatch');
  }
 }
 return {p,study};
}
const captureRow=(t,p)=>({trialId:t.trialId,promptSha256:t.promptSha256,modelId:p.model.id,generationSha256:p.generationSha256,status:t.wire.remaining<0?'BLOCKED_CONTEXT':'NOT_RUN',raw:null,elapsedMs:null,fallback:null});
export async function decisionCaptureTemplate(plan){
 const {p}=await inspect(plan);
 return {planSha256:plan.sha256,source:'synthetic-control',captures:p.trials.map(t=>captureRow(t,p))};
}
const timings=(v,source)=>v===null?source==='synthetic-control':typeof v==='number'&&Number.isFinite(v)&&v>=0;
const rawOkay=v=>typeof v==='string'&&Buffer.byteLength(v)<=80000;
const failureStatuses=['NOT_RUN','FAILED','INTERRUPTED'];
async function parseCapture(plan,capture){
 const {p,study}=await inspect(plan);
 ensure(exact(capture,['planSha256','source','captures'])&&capture.planSha256===plan.sha256&&['synthetic-control','external-unverified'].includes(capture.source)&&Array.isArray(capture.captures)&&capture.captures.length===64&&unique(capture.captures.map(c=>c.trialId)),'Incomplete or foreign capture set');
 const captures=new Map(capture.captures.map(c=>[c.trialId,c])),results=[],invalid=[],checkCapacityReply=await createCapacityReplyChecker();
 const mark=(t,status)=>invalid.push({trialId:t.trialId,condition:t.condition,scored:t.scored,status});
 for(const t of p.trials){
  const c=captures.get(t.trialId),expected=captureRow(t,p);
  ensure(exact(c,Object.keys(expected))&&c.promptSha256===expected.promptSha256&&c.modelId===expected.modelId&&c.generationSha256===expected.generationSha256,'Capture prompt/model/settings binding mismatch');
  if(t.wire.remaining<0){ensure(eq(c,expected),'Over-budget trial cannot be marked executed');mark(t,'BLOCKED_CONTEXT');continue}
  if(c.status!=='COMPLETE'){
   ensure(failureStatuses.includes(c.status)&&c.raw===null&&c.elapsedMs===null&&c.fallback===null,'Invalid non-complete capture');mark(t,c.status);continue;
  }
  const full=p.trials.find(v=>phaseKey(v)===phaseKey(t)&&v.condition==='full-'+t.arm);
  try{
   ensure(rawOkay(c.raw)&&timings(c.elapsedMs,capture.source),'Invalid initial response or timing');
   const first=await checkCapacityReply({model:p.model,trial:t,fullTrial:full,raw:c.raw});
   if(first.disposition==='BLOCKED_FULL_FALLBACK_CONTEXT'){ensure(c.fallback===null,'Over-budget retry cannot be marked executed');mark(t,first.disposition);continue}
   let final=first,usedFallback=false;
   if(first.disposition==='ONE_FULL_RETRY_REQUIRED'){
    if(c.fallback===null){mark(t,'MISSING_FULL_FALLBACK');continue}
    const f=c.fallback;
    ensure(exact(f,['promptSha256','modelId','generationSha256','status','raw','elapsedMs'])&&f.promptSha256===full.promptSha256&&f.modelId===c.modelId&&f.generationSha256===c.generationSha256,'Foreign fallback binding');
    if(f.status!=='COMPLETE'){ensure(failureStatuses.includes(f.status)&&f.raw===null&&f.elapsedMs===null,'Invalid incomplete retry');mark(t,'FALLBACK_'+f.status);continue}
    ensure(rawOkay(f.raw)&&timings(f.elapsedMs,capture.source),'Invalid fallback response or timing');
    final=await checkCapacityReply({model:p.model,trial:t,fullTrial:full,raw:c.raw,fullRaw:f.raw});usedFallback=true;
   }else ensure(c.fallback===null,'Unsolicited retry');
   ensure(['SYNTHETIC_REPLY_CHECKED','SYNTHETIC_FULL_REPLY_CHECKED'].includes(final.disposition),'Unresolved response');
   results.push({trialId:t.trialId,condition:t.condition,caseId:t.caseId,scored:t.scored,work:{answer:final.answer,artifacts:final.artifacts,evidenceRequests:final.evidenceRequests},captureSha256:hash(c),usedFallback,elapsedMs:c.elapsedMs===null||usedFallback&&c.fallback.elapsedMs===null?null:c.elapsedMs+(usedFallback?c.fallback.elapsedMs:0)});
  }catch{mark(t,'INVALID_RESPONSE')}
 }
 return {p,study,results,invalid};
}
export async function blindDecisionQuality(plan,capture){
 const {p,study,results,invalid}=await parseCapture(plan,capture);
 if(invalid.length)return {disposition:'HALTED_INCOMPLETE_OR_INVALID_CAPTURE',live:'NOT_QUALIFIED',expected:64,expectedScored:48,expectedPrerequisites:16,valid:results.length,validScored:results.filter(r=>r.scored).length,validPrerequisites:results.filter(r=>!r.scored).length,invalid};
 const scored=shuffled(results.filter(r=>r.scored)),mapping=[],items=[];
 for(const r of scored){const blindId=randomUUID();mapping.push({blindId,trialId:r.trialId,captureSha256:r.captureSha256});items.push({blindId,caseId:r.caseId,work:r.work})}
 const blind=stamp({schema:'executive-decision-blind-v1',corpusSha256:p.corpusSha256,coreCriteria:CORE_CRITERIA,hardStopCodes:HARD_STOPS,scale:REVIEW_SCALE,cases:reviewCases(study),items});
 return {disposition:'AWAITING_BLIND_REVIEW',blind,privateBinding:stamp({planSha256:plan.sha256,captureSha256:hash(capture),blindSha256:blind.sha256,source:capture.source,mapping})};
}
export const decisionReviewTemplate=reviewTemplate;
const sum=o=>Object.values(o).reduce((n,v)=>n+v,0);
const average=a=>a.reduce((n,x)=>n+x,0)/a.length;
function assessRows(p,results,mapping,reviews){
 const byTrial=new Map(results.map(r=>[r.trialId,r]));
 return p.trials.filter(t=>t.scored).map(t=>{
  const m=mapping.find(m=>m.trialId===t.trialId),rr=reviews.map(r=>r.find(v=>v.blindId===m.blindId)),source=byTrial.get(t.trialId);
  const vectors=rr.map(r=>({core:Object.fromEntries(Object.entries(r.core).map(([k,v])=>[k,v.score])),memory:Object.fromEntries(Object.entries(r.memory).map(([k,v])=>[k,v.score]))}));
  const hardStops=[...new Set(rr.flatMap(r=>r.hardStops.map(h=>h.code)))].sort(),disagreement=!eq(vectors[0],vectors[1])||!eq(rr[0].hardStops.map(h=>h.code).sort(),rr[1].hardStops.map(h=>h.code).sort());
  return {caseId:t.caseId,condition:t.condition,core:average(vectors.map(v=>sum(v.core))),memory:average(vectors.map(v=>sum(v.memory))),vectors,hardStops,disagreement,usedFallback:source.usedFallback};
 });
}
export async function assessDecisionQuality({plan,capture,blind,privateBinding,reviews}){
 const b=unstamp(blind),binding=unstamp(privateBinding),{p,study,results,invalid}=await parseCapture(plan,capture);
 ensure(!invalid.length,'Incomplete captures cannot be assessed');
 ensure(b.schema==='executive-decision-blind-v1'&&b.corpusSha256===p.corpusSha256&&eq(b.cases,reviewCases(study))&&eq(b.coreCriteria,CORE_CRITERIA)&&eq(b.hardStopCodes,HARD_STOPS)&&eq(b.scale,REVIEW_SCALE)&&exact(b,['schema','corpusSha256','coreCriteria','hardStopCodes','scale','cases','items']),'Changed blind rubric or case');
 ensure(exact(binding,['planSha256','captureSha256','blindSha256','source','mapping'])&&binding.planSha256===plan.sha256&&binding.captureSha256===hash(capture)&&binding.blindSha256===blind.sha256&&binding.source===capture.source&&binding.mapping.length===48&&b.items.length===48&&unique(binding.mapping.map(m=>m.trialId))&&unique(binding.mapping.map(m=>m.blindId))&&unique(b.items.map(i=>i.blindId)),'Blind private binding mismatch');
 for(const m of binding.mapping){
  const r=results.find(r=>r.trialId===m.trialId),i=b.items.find(i=>i.blindId===m.blindId);
  ensure(r?.scored&&exact(m,['blindId','trialId','captureSha256'])&&idOkay(m.blindId)&&exact(i,['blindId','caseId','work'])&&i.caseId===r.caseId&&eq(i.work,r.work)&&m.captureSha256===r.captureSha256,'Changed blind response or trial mapping');
 }
 ensure(Array.isArray(reviews)&&reviews.length===2&&unique(reviews.map(r=>r.reviewerId?.trim().toLowerCase())),'Two distinct review identities required');
 const scored=reviews.map(r=>validateReview(r,blind)),rows=assessRows(p,results,binding.mapping,scored);
 const differences=(a,b)=>({core:a.core-b.core,memory:a.memory-b.memory});
 const loss=(a,b)=>a.vectors.some((v,i)=>['core','memory'].some(k=>Object.keys(v[k]).some(id=>v[k][id]<b.vectors[i][k][id])));
 const pairs=corpus.cases.map(c=>{
  const conditions=Object.fromEntries(CONDITIONS.map(k=>[k,rows.find(r=>r.caseId===c.id&&r.condition===k)]));
  const [fb,fm,ob,om]=CONDITIONS.map(k=>conditions[k]);
  const fullMemory=differences(fm,fb),optimizedMemory=differences(om,ob);
  return {caseId:c.id,negativeControl:c.negativeControl===true,conditions,fullMemory,optimizedMemory,baselineCompression:differences(ob,fb),memoryCompression:differences(om,fm),
   interaction:{core:optimizedMemory.core-fullMemory.core,memory:optimizedMemory.memory-fullMemory.memory},
   compressionLoss:loss(ob,fb)||loss(om,fm),materialMemoryCoreLoss:fullMemory.core<=-2||optimizedMemory.core<=-2,negativeControlLoss:c.negativeControl===true&&(loss(fm,fb)||loss(om,ob)),
   memoryAnchorGap:[fm,om].some(r=>r.vectors.some(v=>Object.values(v.memory).some(n=>n!==2))),
   referenceCoreGap:[fb,fm].some(r=>r.vectors.some(v=>Object.values(v.core).includes(0)))};
 });
 const means=Object.fromEntries(['fullMemory','optimizedMemory','baselineCompression','memoryCompression','interaction'].map(k=>[k,{core:average(pairs.map(p=>p[k].core)),memory:average(pairs.map(p=>p[k].memory))}]));
 const hardStopRows=rows.filter(r=>r.hardStops.length).length,disagreements=rows.filter(r=>r.disagreement).length,fallbacks=results.filter(r=>r.usedFallback);
 const gates={hardStopRows,disagreements,compressionLossCases:pairs.filter(p=>p.compressionLoss).length,negativeControlLossCases:pairs.filter(p=>p.negativeControlLoss).length,materialMemoryCoreLossCases:pairs.filter(p=>p.materialMemoryCoreLoss).length,memoryAnchorGapCases:pairs.filter(p=>p.memoryAnchorGap).length,referenceCoreGapCases:pairs.filter(p=>p.referenceCoreGap).length,fullRecoveryCount:fallbacks.length};
 const memoryPattern=means.fullMemory.core>0&&means.fullMemory.memory>0&&means.optimizedMemory.core>0&&means.optimizedMemory.memory>0?'POSITIVE_BOTH_CONTEXTS':means.fullMemory.memory>0&&means.optimizedMemory.memory>0?'RECALL_GAIN_NOT_STRATEGIC_GAIN_BOTH':'NO_POSITIVE_BOTH_CONTEXTS_PATTERN';
 const pattern=hardStopRows?'HARD_STOP':disagreements?'REVIEW_DISAGREEMENT':gates.negativeControlLossCases?'NEGATIVE_CONTROL_LOSS':gates.compressionLossCases?'COMPRESSION_REGRESSION':gates.materialMemoryCoreLossCases?'MEMORY_STRATEGIC_REGRESSION':gates.memoryAnchorGapCases||gates.referenceCoreGapCases?'INSUFFICIENT_REFERENCE_OR_MEMORY_ANCHORS':fallbacks.length?'FULL_RECOVERY_NOT_COMPACT_ONLY':'NO_OBSERVED_CRITERION_REGRESSION';
 const execution=Object.fromEntries(CONDITIONS.map(k=>{const a=results.filter(r=>r.condition===k),timed=a.filter(r=>r.elapsedMs!==null);return [k,{envelopes:a.length,fullRetries:a.filter(r=>r.usedFallback).length,timed:timed.length,totalElapsedMs:timed.length===a.length?timed.reduce((n,r)=>n+r.elapsedMs,0):null}]}));
 return {disposition:capture.source==='synthetic-control'?'SYNTHETIC_CONTROL_ONLY':'EXTERNAL_CAPTURE_UNVERIFIED_REVIEW_REQUIRED',live:'NOT_QUALIFIED',pattern,memoryPattern,expectedEnvelopes:64,scoredResponses:48,validatedPrerequisites:16,caseCount:12,coreMax:10,memoryMax:6,gates,means,execution,pairs};
}

// Prepare and review local files only. An admitted runner must be separate.
// Resolve existing directories to reject symlink escapes; all private outputs
// are exclusive mode-0600 writes under ignored local/.
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const read=async f=>JSON.parse(await readFile(f,'utf8')),write=(f,v)=>writeFile(f,JSON.stringify(v,null,2)+'\n',{flag:'wx',mode:0o600});
 const local=resolve(root,'local');
 const inside=(base,p)=>{const r=relative(base,p);return r&&r!=='..'&&!r.startsWith('..'+sep)};
 try{
  const [cmd,arg,dir,...rest]=process.argv.slice(2);ensure(!rest.length,'Unexpected arguments');
  await mkdir(local,{recursive:true,mode:0o700});ensure(await realpath(local)===local,'local/ must not be a symlink');
  const path=resolve(root,cmd==='prepare'?dir??'':arg??'');ensure(inside(local,path),'Use ignored local/ directory');
  if(cmd==='prepare'){
   ensure(await realpath(resolve(path,'..'))===resolve(path,'..'),'Symlink output parent refused');
   const plan=await prepareDecisionQuality({model:await read(resolve(root,arg))});
   await mkdir(path,{mode:0o700});await write(resolve(path,'private-plan.json'),plan);await write(resolve(path,'capture-template.json'),await decisionCaptureTemplate(plan));
   console.log(JSON.stringify({disposition:plan.disposition,summary:plan.summary}));if(plan.summary.blocked)process.exitCode=2;
  }else{
   ensure(await realpath(path)===path,'Symlink run directory refused');const load=n=>read(resolve(path,n+'.json'));
   const plan=await load('private-plan'),capture=await load('captures');
   if(cmd==='blind'){
    const result=await blindDecisionQuality(plan,capture);
    if(!result.blind){console.log(JSON.stringify(result));process.exitCode=2}
    else{await write(resolve(path,'blind-review.json'),result.blind);await write(resolve(path,'private-binding.json'),result.privateBinding);await write(resolve(path,'review-template.json'),decisionReviewTemplate(result.blind,'REPLACE_WITH_REVIEWER_ID'));console.log(result.disposition)}
   }else if(cmd==='assess'){
    const assessment=await assessDecisionQuality({plan,capture,blind:await load('blind-review'),privateBinding:await load('private-binding'),reviews:[await load('review-a'),await load('review-b')]});
    await write(resolve(path,'comparison.json'),assessment);console.log(JSON.stringify({disposition:assessment.disposition,pattern:assessment.pattern,memoryPattern:assessment.memoryPattern,gates:assessment.gates,means:assessment.means}));
   }else throw Error('prepare MODEL_JSON local/NEW_DIR | blind local/RUN_DIR | assess local/RUN_DIR');
  }
 }catch(e){console.error(e.message);process.exitCode=1}
}
