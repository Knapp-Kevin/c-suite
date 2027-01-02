import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {qualifyExecutiveCapacity,checkCapacityReply} from '../tools/executive-context-capacity.mjs';
import {memoryCorpus} from '../tools/executive-memory-evaluation.mjs';
import {expandPrimer} from '../src/context-primer.mjs';
import {budget} from '../src/local-context.mjs';
const model={id:'fixture-only-local',priceSource:'local-ipc',context_length:120000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const study=await qualifyExecutiveCapacity({model}),r=study.results;
const key=t=>JSON.stringify([t.caseId,t.officer,t.phase,t.scored,t.arm]);
const full=t=>r.full.trials.find(v=>key(t)===key(v));
const data=t=>{const p=JSON.parse(t.messages[1].content);return p.schema==='executive-context-v1'?expandPrimer(p):p};
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const sample=r['task-stack'].trials.find(t=>t.caseId==='marcus-pipeline'&&t.arm==='memory');
const fallback=JSON.stringify({answer:'',artifacts:[],evidenceRequests:[],personaContextStatus:'NEED_FULL_PERSONA'});
test('fixed 12 cases and all 4 prerequisite phases, both arms; actual reference and compact budget',()=>{
 assert.equal(study.quality,'NOT_MEASURED_LIVE');assert.equal(study.candidate,'task-stack');assert.equal(study.referenceContext,1000000);
 assert.equal(r.full.total,32);assert.equal(r.full.fitCount,26);assert.equal(r['task-stack'].fitCount,32);
 assert.equal(r.full.requiredContext,162885);assert.equal(r['task-stack'].requiredContext,119743);
 assert.equal(new Set(r.full.trials.filter(t=>t.scored).map(t=>t.caseId)).size,12);
 assert.equal(new Set(r.full.trials.map(t=>t.officer)).size,9);assert.equal(r.full.trials.filter(t=>!t.scored).length,8);
 assert.equal(r.full.trials.reduce((a,b)=>a.wire.wireBytes>b.wire.wireBytes?a:b).scored,false);
 for(const lane of Object.values(r))for(const t of lane.trials){assert.deepEqual(t.wire,budget(model,t.messages,3000));assert.equal(t.promptSha256,digest(t.messages));assert.equal(t.fullPromptSha256,digest(full(t).messages))}
});
test('every protected task packet is identical, including fixed peers, gaps, stale records and negative control',()=>{
 for(const lane of Object.values(r))for(const t of lane.trials){
  assert.deepEqual(data(t),data(full(t)));
  assert.doesNotMatch(JSON.stringify(t.messages),/OUT_OF_SCOPE_SECRET_|INTERRUPTED_UNSAVED_SECRET/);
  if(t.arm==='memory')assert.ok(Object.hasOwn(data(t),'institutionalMemory'));
 }
 for(const c of memoryCorpus().cases){const pair=r['task-stack'].trials.filter(t=>t.caseId===c.id&&t.scored);const {institutionalMemory,...shared}=data(pair.find(t=>t.arm==='memory'));assert.deepEqual(shared,data(pair.find(t=>t.arm==='baseline')));assert.deepEqual(shared.peerReturns,c.currentPeers??[]);if(c.negativeControl)assert.equal(institutionalMemory.counts.meetings,0)}
});
test('skills are deferred only as whole reviewed task-inactive packages; active methods, evidence inputs and authority unchanged',()=>{
 for(const t of r['task-stack'].trials){
  const s=t.messages[0].content,orig=full(t).messages[0].content;
  for(const pin of t.deferredSkills){assert.equal(s.includes('PINNED SKILL '+pin.id+'@'),false);assert.ok(s.includes(pin.id+'@'+pin.version))}
  const expected=['marcus','nadia','samira'].includes(t.officer)?1:0;assert.equal(t.deferredSkills.length,expected);
  assert.ok(s.includes('Active method input cards:'));const marker='Active method input cards: ';
  assert.ok(s.includes(orig.slice(orig.indexOf(marker))));
  assert.ok(s.includes('The human retains all decision authority.')||t.arm==='baseline');
  assert.ok(s.includes('PINNED SKILL '));
  if(t.requiresStatus)assert.ok(s.includes('NEED_FULL_PERSONA'));
 }
 assert.ok(sample.messages[0].content.includes('PINNED SKILL meddpicc-opportunity-assurance'));
 assert.ok(r['task-stack'].trials.find(t=>t.officer==='nadia').messages[0].content.includes('PINNED SKILL decision-tradeoff-workbench'));
});
test('largest prerequisite controls boundary and no cherry-picking',async()=>{
 for(const [limit,count] of [[r['task-stack'].requiredContext,32],[r['task-stack'].requiredContext-1,31]]){
  const s=await qualifyExecutiveCapacity({model:{...model,context_length:limit}});
  assert.equal(s.results['task-stack'].fitCount,count);assert.equal(s.candidate,count===32?'task-stack':null);
 }
});
test('required full fallback at small context is blocked; no advisory or artifact emitted',async()=>{
 const reply=await checkCapacityReply({model,trial:sample,fullTrial:full(sample),raw:fallback});
 assert.equal(reply.disposition,'BLOCKED_FULL_FALLBACK_CONTEXT');assert.equal(reply.answer,null);assert.deepEqual(reply.artifacts,[]);
 await assert.rejects(checkCapacityReply({model,trial:sample,fullTrial:full(sample),raw:fallback,fullRaw:'{}'}),/cannot fit/);
});
test('one exact full retry at larger budget, preserves early required evidence; legacy full parser unchanged',async()=>{
 const large={...model,context_length:200000};
 const rebudget=t=>({...t,wire:budget(large,t.messages,3000)}),trial=rebudget(sample),fullTrial=rebudget(full(sample));
 const gap={skillId:'meddpicc-opportunity-assurance',need:'Buyer-confirmed procurement intent',reason:'Required before treating pipeline as reliable.',priority:'required',source:'principal'};
 const withGap=JSON.stringify({...JSON.parse(fallback),evidenceRequests:[gap]});
 const first=await checkCapacityReply({model:large,trial,fullTrial,raw:withGap});assert.equal(first.disposition,'ONE_FULL_RETRY_REQUIRED');assert.deepEqual(first.messages,fullTrial.messages);
 const raw=JSON.stringify({answer:'Provisional pipeline advice; procurement intent remains unverified.',artifacts:[],evidenceRequests:[]});
 const reply=await checkCapacityReply({model:large,trial,fullTrial,raw:withGap,fullRaw:raw});assert.deepEqual(reply.evidenceRequests,[gap]);assert.equal(reply.disposition,'SYNTHETIC_FULL_REPLY_CHECKED');
 assert.equal(reply.answer,JSON.parse(raw).answer);
 const sufficient=JSON.stringify({...JSON.parse(raw),personaContextStatus:'SUFFICIENT'});
 assert.equal((await checkCapacityReply({model:large,trial,fullTrial,raw:sufficient})).disposition,'SYNTHETIC_REPLY_CHECKED');
 const deferred=JSON.stringify({...JSON.parse(sufficient),evidenceRequests:[{...gap,skillId:'sandler-conversation-strategist'}]});
 const needDeferred=await checkCapacityReply({model:large,trial,fullTrial,raw:deferred});assert.equal(needDeferred.disposition,'ONE_FULL_RETRY_REQUIRED');assert.equal(needDeferred.answer,null);
 await assert.rejects(checkCapacityReply({model:large,trial,fullTrial,raw:JSON.stringify({...JSON.parse(fallback),answer:'Unsafe partial draft'})}),/cannot include a draft/);
 await assert.rejects(checkCapacityReply({model:large,trial,fullTrial,raw:sufficient,fullRaw:raw}),/Unsolicited/);
});
test('wrong prompt and forged budget cannot authorize fallback; paid catalog refused',async()=>{
 const altered=structuredClone(full(sample));altered.messages[1].content+=' ';
 await assert.rejects(checkCapacityReply({model,trial:sample,fullTrial:altered,raw:fallback}),/Foreign fallback/);
 const forged=structuredClone(full(sample));forged.wire.remaining=10000;
 await assert.rejects(checkCapacityReply({model,trial:sample,fullTrial:forged,raw:fallback}),/Invalid fallback budget/);
 await assert.rejects(qualifyExecutiveCapacity({model:{...model,pricing:{prompt:'0.01',completion:'0'}}}),/zero-cost/);
});
