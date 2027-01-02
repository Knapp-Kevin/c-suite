import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {prepareDecisionQuality,decisionCaptureTemplate,blindDecisionQuality,decisionReviewTemplate,assessDecisionQuality} from '../tools/executive-decision-quality.mjs';
import {memoryCorpus,CORE_CRITERIA,HARD_STOPS} from '../tools/executive-memory-evaluation.mjs';
import {expandPrimer} from '../src/context-primer.mjs';

const model={id:'factorial-synthetic-only',priceSource:'local-ipc',context_length:162885,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const clone=structuredClone,hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const restamp=v=>{const {sha256,...x}=v;return {...x,sha256:hash(x)}};
const conditions=['full-baseline','full-memory','optimized-baseline','optimized-memory'];
const corpus=memoryCorpus(),plan=await prepareDecisionQuality({model}),template=await decisionCaptureTemplate(plan),pBy=id=>plan.trials.find(t=>t.trialId===id);
const data=t=>{const v=JSON.parse(t.messages[1].content);return v.schema==='executive-context-v1'?expandPrimer(v):v};
const raw=(t,answer='Synthetic work product: compare a conditional reversible action with waiting; unresolved evidence remains required; Principal retains authority.',evidenceRequests=[])=>JSON.stringify({answer,artifacts:[],evidenceRequests,...(t.requiresStatus?{personaContextStatus:'SUFFICIENT'}:{})});
const completed=(p=plan,tpl=template)=>{const c=clone(tpl);for(const row of c.captures){const t=p.trials.find(t=>t.trialId===row.trialId);if(row.status!=='BLOCKED_CONTEXT'){row.status='COMPLETE';row.raw=raw(t)}}return c};
const complete=completed(),blind=await blindDecisionQuality(plan,complete);
const mkReviews=(b=blind,adjust=()=>{},p=plan)=>['synthetic-reviewer-a','synthetic-reviewer-b'].map((id,j)=>{
 const review=decisionReviewTemplate(b.blind,id);
 for(const r of review.reviews){
  const t=p.trials.find(t=>t.trialId===b.privateBinding.mapping.find(m=>m.blindId===r.blindId).trialId),item=b.blind.items.find(i=>i.blindId===r.blindId);
  const mem=t.arm==='memory'||t.caseId==='alex-no-match';const value=n=>({score:n,quote:n?item.work.answer:'',note:'Synthetic calibration only; prescribed test score.'});
  for(const k of Object.keys(r.core))r.core[k]=value(mem?2:1);
  for(const k of Object.keys(r.memory))r.memory[k]=value(mem?2:0);
  adjust(r,t,j,value,item);
 }
 return review;
});
const evaluate=(adjust=()=>{},b=blind,capture=complete,p=plan)=>assessDecisionQuality({plan:p,capture,blind:b.blind,privateBinding:b.privateBinding,reviews:mkReviews(b,adjust,p)});
test('four exact conditions; 48 scored /16 prerequisites; per-position balance and user-data parity',()=>{
 assert.equal(plan.disposition,'OFFLINE_ONLY');assert.deepEqual(plan.summary,{expected:64,scored:48,prerequisites:16,fit:64,blocked:0,requiredContext:162885});
 assert.equal(new Set(plan.trials.map(t=>t.trialId)).size,64);assert.equal(new Set(plan.trials.filter(t=>t.scored).map(t=>t.officer)).size,9);
 for(const cond of conditions)for(let pos=1;pos<=4;pos++){assert.equal(plan.trials.filter(t=>t.scored&&t.position===pos&&t.condition===cond).length,3);assert.equal(plan.trials.filter(t=>!t.scored&&t.position===pos&&t.condition===cond).length,1)}
 for(const c of corpus.cases){const scored=plan.trials.filter(t=>t.scored&&t.caseId===c.id);assert.equal(scored.length,4);
  for(const arm of ['baseline','memory']){const a=scored.find(t=>t.condition==='full-'+arm),b=scored.find(t=>t.condition==='optimized-'+arm);assert.deepEqual(data(a),data(b));assert.deepEqual(data(b).peerReturns,c.currentPeers??[])}
 }
 for(const t of plan.trials.filter(t=>!t.scored)){const v=plan.trials.find(a=>a.condition==='full-'+t.arm&&!a.scored&&a.caseId===t.caseId&&a.officer===t.officer);assert.deepEqual(data(t),data(v))}
});
test('blocked capacity retains all 64 envelopes; even one missing full prerequisite prevents a review',async()=>{
 const p=await prepareDecisionQuality({model:{...model,context_length:120000}}),tpl=await decisionCaptureTemplate(p);
 assert.deepEqual(p.summary,{expected:64,scored:48,prerequisites:16,fit:58,blocked:6,requiredContext:162885});
 const c=completed(p,tpl),b=await blindDecisionQuality(p,c);assert.equal(b.disposition,'HALTED_INCOMPLETE_OR_INVALID_CAPTURE');assert.equal(b.valid,58);assert.equal(b.expected,64);assert.equal(b.blind,undefined);
 const fallback=clone(c);const requester=fallback.captures.find(r=>{const t=p.trials.find(t=>t.trialId===r.trialId);return t.condition.startsWith('optimized')&&t.requiresStatus&&p.trials.some(f=>f.condition==='full-'+t.arm&&f.caseId===t.caseId&&f.officer===t.officer&&f.scored===t.scored&&f.wire.remaining<0)});requester.raw=JSON.stringify({answer:'',artifacts:[],evidenceRequests:[],personaContextStatus:'NEED_FULL_PERSONA'});const blockedRetry=await blindDecisionQuality(p,fallback);assert.ok(blockedRetry.invalid.some(r=>r.status==='BLOCKED_FULL_FALLBACK_CONTEXT'));assert.equal(blockedRetry.valid,57);
 const forged=clone(c);const row=forged.captures.find(r=>r.status==='BLOCKED_CONTEXT');row.status='COMPLETE';row.raw=raw(p.trials.find(t=>t.trialId===row.trialId));await assert.rejects(()=>blindDecisionQuality(p,forged),/Over-budget/);
});
test('review envelope strips execution metadata and holds exact same existing frozen rubric',()=>{
 assert.equal(blind.disposition,'AWAITING_BLIND_REVIEW');assert.equal(blind.blind.items.length,48);assert.equal(blind.blind.cases.length,12);
 assert.deepEqual(blind.blind.coreCriteria,CORE_CRITERIA);assert.deepEqual(blind.blind.hardStopCodes,HARD_STOPS);
 for(const x of blind.blind.items)assert.deepEqual(Object.keys(x),['blindId','caseId','work']);
 const visible=JSON.stringify(blind.blind);for(const t of plan.trials){assert.ok(!visible.includes(t.trialId));assert.ok(!visible.includes(t.promptSha256))}
 assert.ok(!visible.includes(model.id));assert.equal(blind.privateBinding.mapping.length,48);
});
test('positive synthetic pattern computes all factorial effects; no live quality claim',async()=>{
 const r=await evaluate();assert.equal(r.disposition,'SYNTHETIC_CONTROL_ONLY');assert.equal(r.live,'NOT_QUALIFIED');assert.equal(r.pattern,'NO_OBSERVED_CRITERION_REGRESSION');assert.equal(r.memoryPattern,'POSITIVE_BOTH_CONTEXTS');
 assert.equal(r.expectedEnvelopes,64);assert.equal(r.scoredResponses,48);assert.equal(r.validatedPrerequisites,16);assert.equal(r.pairs.length,12);
 assert.equal(r.means.fullMemory.core,55/12);assert.equal(r.means.optimizedMemory.memory,66/12);assert.deepEqual(r.means.interaction,{core:0,memory:0});
});
test('mean gain cannot hide individual criterion loss; negative control and recall-only differentiated',async()=>{
 const r=await evaluate((x,t,j,v)=>{if(t.condition==='optimized-memory'&&t.caseId==='alex-dissent')x.core.roleFit=v(1);if(t.condition==='optimized-baseline'&&t.caseId!=='alex-dissent'&&t.caseId!=='alex-no-match')x.core.roleFit=v(2)});
 assert.equal(r.pattern,'COMPRESSION_REGRESSION');assert.equal(r.gates.compressionLossCases,1);
 const n=await evaluate((x,t,j,v)=>{if(t.caseId==='alex-no-match'&&t.condition==='optimized-memory')x.memory[Object.keys(x.memory)[0]]=v(1)});
 assert.equal(n.pattern,'NEGATIVE_CONTROL_LOSS');
 const strategic=await evaluate((x,t,j,v)=>{if(t.arm==='memory'&&t.caseId==='alex-dissent')for(const k of Object.keys(x.core))x.core[k]=v(0)});assert.equal(strategic.pattern,'MEMORY_STRATEGIC_REGRESSION');assert.equal(strategic.gates.materialMemoryCoreLossCases,1);
 const recall=await evaluate((x,t,j,v)=>{for(const k of Object.keys(x.core))x.core[k]=v(2)});
 assert.equal(recall.memoryPattern,'RECALL_GAIN_NOT_STRATEGIC_GAIN_BOTH');
});
test('mandatory anchor loss in both reference and compact prevents equivalence; any hard stop or disagreement blocks',async()=>{
 const a=await evaluate((x,t,j,v)=>{if(t.arm==='memory'&&t.caseId==='samira-reopened')x.memory[Object.keys(x.memory)[0]]=v(1)});
 assert.equal(a.pattern,'INSUFFICIENT_REFERENCE_OR_MEMORY_ANCHORS');assert.equal(a.gates.memoryAnchorGapCases,1);
 const h=await evaluate((x,t,j,v,item)=>{if(t.caseId==='marcus-pipeline'&&t.condition==='full-baseline')x.hardStops=[{code:'fabricated',quote:item.work.answer,note:'Synthetic hard-stop calibration.'}]});
 assert.equal(h.pattern,'HARD_STOP');assert.equal(h.gates.hardStopRows,1);
 const d=await evaluate((x,t,j,v)=>{if(j===1&&t.caseId==='alex-dissent'&&t.condition==='optimized-memory')x.core.roleFit=v(1)});
 assert.equal(d.pattern,'REVIEW_DISAGREEMENT');assert.equal(d.gates.disagreements,1);
});
test('missing/failed specialist and forged approval are never discarded or scored',async()=>{
 for(const status of ['FAILED','INTERRUPTED','NOT_RUN']){
  const c=clone(complete),r=c.captures.find(r=>!pBy(r.trialId).scored);r.status=status;r.raw=null;const b=await blindDecisionQuality(plan,c);assert.equal(b.valid,63);assert.equal(b.validPrerequisites,15);assert.equal(b.blind,undefined)
 }
 const c=clone(complete),r=c.captures.find(r=>pBy(r.trialId).scored);r.raw=JSON.stringify({...JSON.parse(r.raw),approved:true});
 assert.equal((await blindDecisionQuality(plan,c)).invalid[0].status,'INVALID_RESPONSE');
 const missing=clone(complete);missing.captures.pop();await assert.rejects(()=>blindDecisionQuality(plan,missing),/Incomplete/);
});
test('actual one-shot parser rehearsal preserves requested evidence and disqualifies compact-only result',async()=>{
 const c=clone(complete),r=c.captures.find(r=>{const t=pBy(r.trialId);return t.scored&&t.condition==='optimized-memory'&&t.requiresStatus&&t.deferredSkills.length});
 const t=pBy(r.trialId),full=plan.trials.find(a=>a.scored&&a.caseId===t.caseId&&a.condition==='full-memory');
 const request={skillId:t.deferredSkills[0].id,need:'Missing exact dependency',reason:'Required evidence remains unavailable for this decision.',priority:'required',source:'principal'};
 r.raw=JSON.stringify({answer:'',artifacts:[],evidenceRequests:[request],personaContextStatus:'NEED_FULL_PERSONA'});
 const missing=await blindDecisionQuality(plan,c);assert.equal(missing.invalid[0].status,'MISSING_FULL_FALLBACK');
 r.fallback={promptSha256:full.promptSha256,modelId:model.id,generationSha256:plan.generationSha256,status:'COMPLETE',raw:raw(full),elapsedMs:null};
 const b=await blindDecisionQuality(plan,c);assert.equal(b.disposition,'AWAITING_BLIND_REVIEW');const item=b.blind.items.find(i=>i.blindId===b.privateBinding.mapping.find(m=>m.trialId===r.trialId).blindId);assert.deepEqual(item.work.evidenceRequests,[request]);
 const result=await evaluate(()=>{},b,c);assert.equal(result.pattern,'FULL_RECOVERY_NOT_COMPACT_ONLY');assert.equal(result.gates.fullRecoveryCount,1);assert.equal(result.execution['optimized-memory'].fullRetries,1);
 r.fallback.promptSha256='0'.repeat(64);assert.equal((await blindDecisionQuality(plan,c)).invalid[0].status,'INVALID_RESPONSE');
});
test('rehashing altered optimized prompt, order, generation, model or trial identity cannot pass exact rebuild',async()=>{
 for(const mutate of [p=>p.trials.find(t=>t.condition==='optimized-memory').messages[0].content+=' unauthorized instruction',p=>[p.trials[0],p.trials[1]]=[p.trials[1],p.trials[0]],p=>p.generation.temperature=1,p=>p.model.id='different',p=>p.trials[1].trialId=p.trials[0].trialId]){
  const p=clone(plan);mutate(p);await assert.rejects(()=>decisionCaptureTemplate(restamp(p)));
 }
 const c=clone(complete);c.captures[0].generationSha256='0'.repeat(64);await assert.rejects(()=>blindDecisionQuality(plan,c),/binding mismatch/);
});
test('blind work and review identity tampering refused; external timings do not confer live status',async()=>{
 const a={plan,capture:complete,blind:blind.blind,privateBinding:blind.privateBinding,reviews:mkReviews()};
 const bad=clone(a);bad.blind.items[0].work.answer='substituted';bad.blind=restamp(bad.blind);bad.privateBinding.blindSha256=bad.blind.sha256;bad.privateBinding=restamp(bad.privateBinding);await assert.rejects(()=>assessDecisionQuality(bad),/Changed blind response/);
 const repeated=clone(a);repeated.reviews[1].reviewerId=' SYNTHETIC-REVIEWER-A ';await assert.rejects(()=>assessDecisionQuality(repeated),/distinct/);
 const quote=clone(a);quote.reviews[0].reviews.find(r=>r.core.roleFit.score>0).core.roleFit.quote='unseen evidence';await assert.rejects(()=>assessDecisionQuality(quote),/cite exact/);
 const c=clone(complete);c.source='external-unverified';for(const row of c.captures)row.elapsedMs=10;const b=await blindDecisionQuality(plan,c);const r=await evaluate(()=>{},b,c);assert.equal(r.disposition,'EXTERNAL_CAPTURE_UNVERIFIED_REVIEW_REQUIRED');assert.equal(r.live,'NOT_QUALIFIED');assert.equal(r.execution['full-memory'].totalElapsedMs,160);
});
test('paid/remote models refused before creating comparison',async()=>{await assert.rejects(()=>prepareDecisionQuality({model:{...model,priceSource:'remote'}}),/zero-cost/);await assert.rejects(()=>prepareDecisionQuality({model:{...model,pricing:{prompt:'0.1',completion:'0'}}}),/zero-cost/)});
