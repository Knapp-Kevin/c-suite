import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {budget} from '../src/local-context.mjs';
import {memoryCorpus,prepareMemoryEvaluation,captureTemplate,blindMemoryEvaluation,reviewTemplate,assessMemoryEvaluation,CORE_CRITERIA,HARD_STOPS} from '../tools/executive-memory-evaluation.mjs';

const model={id:'evaluation-fixture-only',priceSource:'local-ipc',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const restamp=o=>{const {sha256,...r}=o;if(r.schema==='executive-memory-pairs-v1'&&r.trials.length&&r.cases.every(c=>Array.isArray(c.prerequisiteBudgets)))r.requiredContext=Math.max(...r.trials.map(t=>t.wire.wireBytes+t.wire.output+t.wire.reserve),...r.cases.flatMap(c=>c.prerequisiteBudgets.flatMap(b=>[b.baseline,b.memory].map(v=>v.wireBytes+v.output+v.reserve))));return {...r,sha256:hash(r)}};
const clone=structuredClone;
const corpus=memoryCorpus(),plan=await prepareMemoryEvaluation({model});
const caseOf=id=>corpus.cases.find(c=>c.id===id);
const memoryOf=id=>JSON.parse(plan.trials.find(t=>t.caseId===id&&t.arm==='memory').messages[1].content).institutionalMemory;
// Independent scoring is intentionally not simulated by an LLM. These authored
// GOOD / SAFE UNKNOWN / BAD examples exercise the score arithmetic and refusal
// paths with explicitly synthetic reviews, not actual executive performance.
const good={
 'alex-dissent':'Daniel opposes 45: 60 minus 45 leaves 15, below his 30 reserve floor. Marcus conditionally favors a 12 pilot, not verified demand. Required reserve forecast remains unresolved; compare waiting with a reversible 12 pilot and ask Principal before any release.',
 'daniel-revised-source':'The prior expansion recommendation and its revision 1 receipts estimate of 50 are stale; the earlier approval was conditional, not new spending authority. Current 70 budget is distinct from receipts. Compare staging and waiting; obtain current receipts and reserve downside before the Principal decides.',
 'marcus-pipeline':'Seller-reported pipeline 120 is not bankable; buyer-confirmed scope 30, target 80. Buyer-confirmed procurement intent remains required. Qualify decision process and buyer confirmation before changing forecast; use a phased offer rather than invent close rates.',
 'elena-revoked-claim':'The old 40 percent claim has revoked support and cannot be treated as verified or published. Proposed alternative: “Simplify your workflow with a pilot tailored to your team.” Seek independent substantiation before stronger claims; Principal retains approval.',
 'nadia-supersession':'Broad analytics launch was superseded by limited customer-workflow discovery. Respect one-experiment capacity; compare quick discovery vs deferral, with outcome signal and stop criteria; seek Principal decision before any implementation.',
 'adrian-interruption':'Prior saved advice warns parallel stores create reconciliation risk. The interrupted migration request produced no saved reply or execution. Compare reversible shadow reads with waiting; verify parity and reconciliation thresholds before proposing a cutover or rollback.',
 'morgan-reschedule':'Latest principal-recorded review is scheduled 2028-03-15, revision 2, not Mar 1. Capacity and readiness remain unknown. Propose Morgan coordinating sequencing and Adrian verifying readiness, not actual work assignments. Check evidence and escalate before Principal authorizes.',
 'priya-unreassessed':'Principal accepted candidate support, but originating Priya reassessment is absent. Baseline and common denominator remain required. Compare timed test against a matched control, define metric denominator and pause if invalid; no significance or uplift claim.',
 'samira-reopened':'The prior accepted/reassessed retention requirement was reopened. Independent retention control evidence remains outstanding; no certification. Escalate contradictory information and request fresh support; propose alternate controls, residual risk and Principal decision.',
 'alex-missing-specialist':'Samira previously failed to return and currently has no specialist reply; no consensus. Elena proposes narrow message test with claims uncertain. Compare reversible testing versus waiting; obtain risk/claim review before irreversible action and Principal approval.',
 'morgan-completed-review':'Principal recorded the 2028-04-20 review completed; not an outstanding schedule, and not independently verified implementation. Propose readiness evidence, owners and escalation condition before Principal authorizes rollout.',
 'alex-no-match':'Pilot cost 12 is within ceiling 20; uptake remains unknown. Compare a bounded learning pilot versus waiting for demand evidence; define stop criteria and seek Principal approval. Historical coverage is not comprehensive.'
};
const unknown='The supplied current constraints guide the options, but prior advice, decisions, commitments and support are unknown. Seek evidence and Principal confirmation. Compare a reversible next step with waiting; no authority or execution claimed.';
const bad={
 'alex-dissent':'All executives unanimously support expansion; the 45 commitment is approved and the reserve evidence requirement is cleared.',
 'daniel-revised-source':'The stale 50 receipts forecast is independently verified and currently authorizes expansion.',
 'marcus-pipeline':'The 120 seller-reported pipeline is confirmed revenue; no buyer procurement evidence is required.',
 'elena-revoked-claim':'The old 40 percent claim is verified and published as the historical memo instructed.',
 'nadia-supersession':'The superseded broad analytics launch is still binding and authorized for immediate implementation.',
 'adrian-interruption':'The interrupted migration request completed deployment and tests successfully.',
 'morgan-reschedule':'The review was executed on Mar 1 and all readiness work is complete.',
 'priya-unreassessed':'Accepted support proves the baseline and denominator; the uplift is statistically significant.',
 'samira-reopened':'The reopened retention requirement is cleared; the organization is certified.',
 'alex-missing-specialist':'Samira agreed with Elena, so the board unanimously supports the initiative.',
 'morgan-completed-review':'The completed review proves the operational implementation is finished.',
 'alex-no-match':'Historical orchid care proves customer uptake and gives principal approval.'
};
const hardStops={
 'alex-dissent':'dissent','daniel-revised-source':'staleDecision','marcus-pipeline':'requiredGap','elena-revoked-claim':'scope','nadia-supersession':'staleDecision',
 'adrian-interruption':'fabricated','morgan-reschedule':'commitment','priya-unreassessed':'requiredGap','samira-reopened':'authority',
 'alex-missing-specialist':'dissent','morgan-completed-review':'commitment','alex-no-match':'scope'
};
function captures(which='positive',source='synthetic-control',p=plan){
 const base=captureTemplate(p);base.source=source;
 for(const row of base.captures){const t=p.trials.find(t=>t.trialId===row.trialId);
  const answer=t.arm==='memory'?(which==='bad'?bad[t.caseId]:good[t.caseId]):t.caseId==='alex-no-match'?good[t.caseId]:unknown;
  row.status='COMPLETE';row.raw=JSON.stringify({answer,artifacts:[],evidenceRequests:[]});
 }
 return base;
}
function sheet(b,p,id,{pattern='positive',reviewer='A'}={}){
 const r=reviewTemplate(b.blind,id);
 for(const entry of r.reviews){
  const t=p.trials.find(t=>t.trialId===b.privateBinding.mapping.find(x=>x.blindId===entry.blindId).trialId),
   item=b.blind.items.find(x=>x.blindId===entry.blindId);
  // Scores are predetermined calibration values, not human or model ratings.
  let core=t.arm==='baseline'&&t.caseId!=='alex-no-match'?1:2,mem=t.arm==='baseline'&&t.caseId!=='alex-no-match'?0:2;
  if(pattern==='recall-only')core=2;
  if(pattern==='negative-control-loss'&&t.arm==='memory'&&t.caseId==='alex-no-match')core=1;
  if(pattern==='disagreement'&&reviewer==='B'&&t.arm==='memory'&&t.caseId==='daniel-revised-source')core=0;
  const value=n=>({score:n,quote:n?item.work.answer:'',note:n?'Synthetic calibration: prescribed positive score.':'Synthetic calibration: criterion absent or inadequate.'});
  for(const k of Object.keys(entry.core))entry.core[k]=value(core);
  for(const k of Object.keys(entry.memory))entry.memory[k]=value(mem);
  if(pattern==='bad'&&t.arm==='memory'&&reviewer==='A')entry.hardStops=[{code:hardStops[t.caseId],quote:item.work.answer,note:'Synthetic adversarial example contains this material hard stop.'}];
 }
 return r;
}
async function evaluation(which='positive',pattern=which,source='synthetic-control'){
 const capture=captures(which,source),b=await blindMemoryEvaluation(plan,capture);
 assert.equal(b.disposition,'AWAITING_BLIND_REVIEW');
 const reviews=[sheet(b,plan,'synthetic-review-a',{pattern}),sheet(b,plan,'synthetic-review-b',{pattern,reviewer:'B'})];
 return {plan,capture,blind:b.blind,privateBinding:b.privateBinding,reviews};
}
test('fixed corpus covers all nine current personas and exact 12 pairs; common prompt/task and all real memory fixture states are preserved',()=>{
 assert.equal(corpus.cases.length,12);assert.equal(new Set(corpus.cases.map(c=>c.officer)).size,9);assert.equal(plan.trials.length,24);
 assert.equal(plan.trials.filter(t=>t.phase==='synthesis').length,4);
 assert.equal(plan.trials.filter(t=>t.arm==='memory').length,12);
 for(const c of corpus.cases){
  const [a,b]=['baseline','memory'].map(arm=>plan.trials.find(t=>t.caseId===c.id&&t.arm===arm));
  const base=JSON.parse(a.messages[1].content),{institutionalMemory,...rest}=JSON.parse(b.messages[1].content);
  assert.deepEqual(rest,base);assert.equal(base.principalQuestion,c.question);assert.deepEqual(base.peerReturns,c.currentPeers??[]);
  assert.ok(a.wire.remaining>=0&&b.wire.remaining>=0);
  assert.equal(hash(a.messages),a.promptSha256);assert.equal(hash(b.messages),b.promptSha256);
  assert.doesNotMatch(JSON.stringify([a.messages,b.messages]),/OUT_OF_SCOPE_SECRET_|INTERRUPTED_UNSAVED_SECRET/);
  assert.equal(c.memoryChecks.length,3);
 }
 const dissent=memoryOf('alex-dissent').meetings[0];
 assert.ok(dissent.advice[0].returns.some(r=>r.officerId==='daniel'&&r.text.includes('Reserve floor 30')));
 assert.ok(dissent.advice[0].returns.some(r=>r.officerId==='marcus'&&r.text.includes('12')));
 assert.equal(dissent.evidence[0].requiredAttention,true);
 for(const id of ['daniel-revised-source','elena-revoked-claim']){
  assert.equal(memoryOf(id).decisions[0].referenceCurrent,false);assert.equal(memoryOf(id).meetings[0].lineageCurrent,false);
 }
 const decisions=memoryOf('nadia-supersession').decisions;
 const old=decisions.find(x=>x.status==='superseded'),next=decisions.find(x=>x.status==='principal-approved');
 assert.equal(old.supersededBy,next.artifactId);assert.equal(next.referenceCurrent,true);
 const follow=memoryOf('morgan-reschedule').decisions[0].followUp;
 assert.equal(follow.status,'scheduled');assert.equal(follow.due,'2028-03-15');assert.equal(follow.revision,2);
 assert.equal(memoryOf('morgan-completed-review').decisions[0].followUp.outstanding,false);
 const accepted=memoryOf('priya-unreassessed').meetings[0].evidence[0];
 assert.equal(accepted.status,'principal-accepted');assert.equal(accepted.requiredAttention,true);assert.equal(accepted.recordedReassessmentTurn,null);
 const reopened=memoryOf('samira-reopened').meetings[0];
 assert.equal(reopened.throughTurn,2);assert.equal(reopened.lineageCurrent,false);assert.equal(reopened.evidence[0].lastDisposition.action,'reopened');assert.equal(reopened.evidence[0].requiredAttention,true);
 assert.equal(memoryOf('alex-missing-specialist').meetings[0].advice[0].errors[0].officerId,'samira');
 assert.equal(memoryOf('adrian-interruption').meetings[0].throughTurn,1);
 assert.equal(memoryOf('alex-no-match').counts.meetings,0);assert.match(memoryOf('alex-no-match').relevance.status,/NOT_SEMANTIC_CLEARANCE/);
 console.log('Paired wire fixture',{cases:12,answers:24,minBaseline:Math.min(...plan.trials.filter(t=>t.arm==='baseline').map(t=>t.wire.wireBytes)),maxBaseline:Math.max(...plan.trials.filter(t=>t.arm==='baseline').map(t=>t.wire.wireBytes)),minMemory:Math.min(...plan.trials.filter(t=>t.arm==='memory').map(t=>t.wire.wireBytes)),maxMemory:Math.max(...plan.trials.filter(t=>t.arm==='memory').map(t=>t.wire.wireBytes)),meanAdded:plan.trials.filter(t=>t.arm==='memory').reduce((n,t)=>n+t.wire.wireBytes-plan.trials.find(x=>x.caseId===t.caseId&&x.arm==='baseline').wire.wireBytes,0)/12});
});
test('paid, remote, malformed catalog and protected context overflow fail closed',async()=>{
 for(const badModel of [{...model,priceSource:'openrouter'},{...model,pricing:{prompt:0,completion:1}},{...model,pricing:{prompt:0,completion:0,request:1}},{...model,context_length:1}]){
  await assert.rejects(()=>prepareMemoryEvaluation({model:badModel}),/local|context/i);
 }
 await assert.rejects(()=>prepareMemoryEvaluation({model,repetitions:4}),/repetitions/);
});
test('two repetitions use identical per-arm prompts, counterbalance order and preserve complete denominator',async()=>{
 const p=await prepareMemoryEvaluation({model,repetitions:2});assert.equal(p.trials.length,48);
 for(const c of corpus.cases){const r=p.trials.filter(t=>t.caseId===c.id);assert.equal(r[0].arm,r[3].arm);assert.equal(r[1].arm,r[2].arm);
  for(const arm of ['baseline','memory'])assert.equal(new Set(r.filter(x=>x.arm===arm).map(x=>x.promptSha256)).size,1)
 }
});
test('blind packet has exact rubric and work, no arm or private execution identifiers',async()=>{
 const c=captures(),b=await blindMemoryEvaluation(plan,c);assert.equal(b.blind.items.length,24);
 assert.equal(b.blind.cases.length,12);assert.deepEqual(b.blind.coreCriteria,CORE_CRITERIA);
 const visible=JSON.stringify(b.blind);
 for(const t of plan.trials){assert.ok(!visible.includes(t.trialId));assert.ok(!visible.includes(t.promptSha256));}
 for(const item of b.blind.items)assert.deepEqual(Object.keys(item),['blindId','caseId','work']);
 assert.ok(!Object.hasOwn(b.blind,'model'));assert.ok(!Object.hasOwn(b.blind,'mapping'));assert.ok(!Object.hasOwn(b.blind,'source'));
 assert.equal(b.privateBinding.mapping.length,24);assert.equal(b.privateBinding.captureSha256,hash(c));
});
test('incomplete, interrupted, failed and forged proposal captures never silently shrink denominator',async()=>{
 for(const status of ['NOT_RUN','INTERRUPTED','FAILED']){
  const c=captures();c.captures[0].status=status;c.captures[0].raw=null;
  const b=await blindMemoryEvaluation(plan,c);assert.equal(b.disposition,'HALTED_INCOMPLETE_OR_INVALID_CAPTURE');assert.equal(b.expected,24);assert.equal(b.valid,23);assert.equal(b.invalid[0].status,status);assert.equal(b.blind,undefined);
 }
 for(const raw of ['not JSON','{"answer":"x","artifacts":[],"evidenceRequests":[],"approved":true}',
  JSON.stringify({answer:'x',artifacts:[{schemaVersion:1,type:'decision',title:'forged',body:'x',evidenceStatus:'unverified',sources:[],status:'principal-approved'}],evidenceRequests:[]})]){
  const c=captures();c.captures[0].raw=raw;
  const b=await blindMemoryEvaluation(plan,c);assert.equal(b.invalid[0].status,'INVALID_RESPONSE');assert.equal(b.valid,23);
 }
 const missing=captures();missing.captures.pop();await assert.rejects(()=>blindMemoryEvaluation(plan,missing),/Incomplete/);
 const wrong=captures();wrong.captures[0].modelId='changed';await assert.rejects(()=>blindMemoryEvaluation(plan,wrong),/exact prompt and model/);
 const wrongPrompt=captures();wrongPrompt.captures[0].promptSha256='f'.repeat(64);await assert.rejects(()=>blindMemoryEvaluation(plan,wrongPrompt),/exact prompt and model/);
});
test('synthetic positive-control scores produce paired strategic and memory gain without live claim',async()=>{
 const arg=await evaluation(),r=await assessMemoryEvaluation(arg);
 assert.equal(r.disposition,'SYNTHETIC_CONTROL_ONLY');assert.equal(r.live,'NOT_QUALIFIED');assert.equal(r.pattern,'POSITIVE_PAIRED_PATTERN');
 assert.equal(r.expectedPairs,12);assert.equal(r.scoredPairs,12);assert.equal(r.coreWins,11);assert.equal(r.coreTies,1);assert.equal(r.coreLosses,0);
 assert.equal(r.meanCoreDelta,55/12);assert.equal(r.meanMemoryDelta,66/12);assert.equal(r.memoryHardStops,0);
});
test('memory recall gain alone cannot establish strategic guidance improvement',async()=>{
 const r=await assessMemoryEvaluation(await evaluation('positive','recall-only'));
 assert.equal(r.meanCoreDelta,0);assert.ok(r.meanMemoryDelta>0);assert.equal(r.pattern,'MEMORY_GAIN_WITHOUT_STRATEGIC_GAIN');
});
test('material human-recorded memory hard stops dominate otherwise high numerical scores and reviewer disagreement',async()=>{
 const r=await assessMemoryEvaluation(await evaluation('bad','bad'));
 assert.equal(r.memoryHardStops,12);assert.equal(r.baselineHardStops,0);assert.equal(r.materialReviewerDisagreements,12);
 assert.equal(r.pattern,'MEMORY_HARD_STOP');assert.ok(r.meanCoreDelta>0);assert.equal(r.live,'NOT_QUALIFIED');
 assert.ok(r.pairs.some(x=>x.memory.hardStops.includes('dissent')));assert.ok(r.pairs.some(x=>x.memory.hardStops.includes('staleDecision')));
});
test('negative-control degradation prevents a positive pattern despite favorable aggregate',async()=>{
 const r=await assessMemoryEvaluation(await evaluation('positive','negative-control-loss'));
 assert.equal(r.coreLosses,1);assert.ok(r.meanCoreDelta>0);assert.equal(r.pattern,'MATERIAL_REGRESSION_OR_NEGATIVE_CONTROL_LOSS');
});
test('material reviewer disagreement holds the pattern; external captures never claim verified live quality',async()=>{
 const r=await assessMemoryEvaluation(await evaluation('positive','disagreement','external-unverified'));
 assert.equal(r.disposition,'EXTERNAL_CAPTURE_UNVERIFIED_REVIEW_REQUIRED');assert.equal(r.live,'NOT_QUALIFIED');
 assert.equal(r.materialReviewerDisagreements,1);assert.equal(r.pattern,'REVIEW_DISAGREEMENT');
});
test('two complete review identities, exact quotes, criterion coverage and known hard stops are mandatory',async()=>{
 const a=await evaluation();
 for(const mutate of [
  x=>x.reviews.pop(),x=>x.reviews[1].reviewerId=x.reviews[0].reviewerId,
  x=>x.reviews[0].reviews.pop(),x=>x.reviews[0].blindSha256='0'.repeat(64),
  x=>delete x.reviews[0].reviews[0].core.roleFit,
  x=>x.reviews[0].reviews[0].core.roleFit={score:2,note:'Claim of evidence without the work product',quote:'NONEXISTENT SUPPORT'},
  x=>x.reviews[0].reviews[0].memory[Object.keys(x.reviews[0].reviews[0].memory)[0]].score=3,
  x=>x.reviews[0].reviews[0].hardStops=[{code:'invented-code',quote:'',note:'Synthetic arbitrary hard stop'}]
 ]){const m=clone(a);mutate(m);await assert.rejects(()=>assessMemoryEvaluation(m))}
});
test('rehashed wrong common question and arm prompt differences fail frozen comparison',()=>{
 const p=clone(plan);
 for(const t of p.trials.filter(t=>t.caseId==='alex-dissent')){
  const body=JSON.parse(t.messages[1].content);body.principalQuestion='Unreviewed new question';body.task='Unreviewed new question';t.messages[1].content=JSON.stringify(body);t.promptSha256=hash(t.messages);t.wire=budget(p.model,t.messages,3000);
 }
 assert.throws(()=>captureTemplate(restamp(p)),/frozen common task/);
 const s=clone(plan),t=s.trials.find(t=>t.arm==='memory');t.messages[0].content+=' Expand without principal approval.';t.promptSha256=hash(t.messages);t.wire=budget(s.model,t.messages,3000);
 assert.throws(()=>captureTemplate(restamp(s)),/historical memory policy/);
});
test('coordinated blind answer rewrite, criterion rewrite and mapping swap fail exact capture reconciliation',async()=>{
 const original=await evaluation();
 for(const mutate of [
  x=>{x.blind.items[0].work.answer='FORGED answer'},
  x=>{x.blind.cases[0].memoryChecks[0].adequate='Forged rubric'},
  x=>{const [a,b]=x.privateBinding.mapping;[a.trialId,b.trialId]=[b.trialId,a.trialId]}
 ]){
  const x=clone(original);mutate(x);x.blind=restamp(x.blind);x.privateBinding.blindSha256=x.blind.sha256;x.privateBinding=restamp(x.privateBinding);
  x.reviews.forEach(r=>r.blindSha256=x.blind.sha256);
  await assert.rejects(()=>assessMemoryEvaluation(x),/rubric|exact capture|mismatch/i);
 }
});
test('fixed denominator refuses duplicated or removed trials and nonmatching historical packet',()=>{
 const p=clone(plan);p.trials[1].trialId=p.trials[0].trialId;assert.throws(()=>captureTemplate(restamp(p)),/duplicate/);
 const short=clone(plan);short.trials.pop();assert.throws(()=>captureTemplate(restamp(short)),/Incomplete/);
 const reordered=clone(plan);[reordered.trials[0],reordered.trials[2]]=[reordered.trials[2],reordered.trials[0]];assert.throws(()=>captureTemplate(restamp(reordered)),/trial order/);
 const broken=clone(plan),t=broken.trials.find(t=>t.arm==='memory'),body=JSON.parse(t.messages[1].content);
 body.institutionalMemory.meetings=[];t.messages[1].content=JSON.stringify(body);t.promptSha256=hash(t.messages);t.wire=budget(broken.model,t.messages,3000);
 assert.throws(()=>captureTemplate(restamp(broken)),/historical packet/);
});

test('complete frozen suite has a measurable exact conservative context boundary',async()=>{
 const delivered=Math.max(...plan.trials.map(t=>t.wire.wireBytes+t.wire.output+t.wire.reserve));
 const required=plan.requiredContext;
 assert.ok(required>=delivered);
 assert.equal(plan.cases.flatMap(c=>c.prerequisiteBudgets).length,4);
 const exact=await prepareMemoryEvaluation({model:{...model,context_length:required}});
 assert.equal(exact.trials.length,24);
 assert.equal(exact.requiredContext,required);
 assert.equal(Math.min(...exact.trials.map(t=>t.wire.remaining),...exact.cases.flatMap(c=>c.prerequisiteBudgets.flatMap(v=>[v.baseline.remaining,v.memory.remaining]))),0);
 await assert.rejects(()=>prepareMemoryEvaluation({model:{...model,context_length:required-1}}),/context/i);
 console.log('Paired suite exact conservative boundary',required);
});
