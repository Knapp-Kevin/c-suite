import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';
import {expandPrimer} from '../src/context-primer.mjs';
import {buildReviewedMemoryPool} from '../tools/institutional-memory.mjs';
import {createMemoryLifecycleRehearsal} from '../tools/executive-memory-lifecycle.mjs';

const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const model={id:'lifecycle-fixture',priceSource:'local-ipc',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const noKnowledge={algorithm:'disabled',records:[],matched:0,omitted:0};
const dissent='DANIEL: oppose expansion until the reserve is supported.';
const contrary='MARCUS: limited pilot only, conditional on demand.';
const synthesis='ALEX: preserve both positions; no consensus.';
const proposal=(body='Fictional reversible pilot')=>({schemaVersion:1,type:'decision',title:'Pilot recommendation',body,evidenceStatus:'unverified',sources:[]});
const reply=(answer=dissent,artifacts=[proposal()],evidenceRequests=[])=>({answer,artifacts,evidenceRequests});
const gap={skillId:null,need:'Independent reserve certificate',reason:'Reserve not demonstrated',priority:'required',source:'principal'};
function fixture(t){
 const lane=createMemoryLifecycleRehearsal(library);t.after(()=>lane.dispose());
 const org=lane.store.create('Fictional lifecycle boardroom','Fictional strategy and explicitly reviewed scope.').organization;
 const other=lane.store.create('Fictional lifecycle boardroom','Unrelated organization').organization;
 return {lane,org,other,get db(){return lane.store}};
}
const input=(f,org=f.org,question='Review expansion pilot',mode='direct')=>({mode,agentId:mode==='direct'?'daniel':'alex',
 participants:mode==='council'?['daniel','marcus']:[],model:model.id,paid:false,organization:{name:org.name,context:org.context},message:question,
 history:[],artifactMode:true,evidenceMode:true,primerMode:true});
async function seed(f,{org=f.org,question='Expansion pilot',answer=dissent,artifact=false,requests=[],knowledge=noKnowledge,prior=null,reassessment=null,council=false}={}){
 const context=f.db.meetingContext(org.id,org.revision,prior?.meetingId??null,prior?.ordinal??0);
 let phase;
 const q={...input(f,org,question,council?'council':'direct'),history:context.history};
 const result=await runMeeting(q,{library,models:[model],fixedProvider:'ggcore',knowledge,reassessment,onProgress:(type,p)=>{if(type==='officer.started')phase=p},
  complete:async()=>({model:model.id,finished:true,usage:{completion_tokens:10},text:JSON.stringify(reply(council?(phase.officerId==='marcus'?contrary:phase.officerId==='alex'?synthesis:answer):answer,
   artifact?[proposal(answer)]:[],phase.officerId==='daniel'?requests:[]))})});
 if(reassessment)result.reassessment=reassessment;
 const drafts=f.db.save(org.id,org.revision,result.results.flatMap(r=>r.artifacts??[]),library.agents,knowledge.records,{context,message:q.message,result});
 return {meetingId:context.meetingId,ordinal:context.expectedTurn+1,drafts,result};
}
const approval=(f,r)=>f.db.decide(f.org.id,r.drafts[0].artifactId,1,'principal-approved').artifacts.find(a=>a.artifactId===r.drafts[0].artifactId);
const sel=(f,meetings,decisions=[])=>({organizationId:f.org.id,organizationRevision:f.org.revision,meetings:meetings.map(m=>({meetingId:m.meetingId,expectedTurn:m.ordinal,fromTurn:1})),decisions:decisions.map(a=>({artifactId:a.artifactId,revision:a.revision}))});
function spec(f,selection,{mode='direct',question='Review expansion pilot',pins=[]}={}){
 return {selection,expectedPoolSha256:buildReviewedMemoryPool(f.db,selection).receipt.sha256,input:input(f,f.org,question,mode),model,pins,
  phases:mode==='direct'?[{officerId:'daniel',phase:'response',task:question}]:[
   {officerId:'daniel',phase:'response',task:'Reserve threshold'},{officerId:'marcus',phase:'response',task:'Buyer demand'},
   {officerId:'alex',phase:'synthesis',task:question}]};
}
function start(f,s){const r=f.lane.review(s);f.lane.authorize(r.attemptId,r.consentSha256);return r.attemptId}
function finish(f,id,answer=reply()){const phase=f.lane.next(id);f.lane.accept(id,phase.ticket,answer);return phase}
function commit(f,id){finish(f,id);return f.lane.commit(id)}
function follow(f,a,status='scheduled',expectedRevision=0,note='Review pilot reserve'){
 return f.db.recordFollowUp({action:'recordFollowUp',organizationId:f.org.id,contextRevision:1,artifactId:a.artifactId,artifactRevision:a.revision,
  expectedRevision,status,due:'2028-02-29',note});
}
const quantities=f=>({meetings:f.db.listMeetings(f.org.id).meetings.length,artifacts:f.db.open(f.org.id).artifacts.length,
 approved:f.db.open(f.org.id).decisions.length,requirements:f.db.evidenceRegister(f.org.id).length,receipts:f.db.db.prepare('SELECT count(*) n FROM qualification_memory_receipts').get().n});
const packet=phase=>{const p=JSON.parse(phase.messages[1].content);return p.schema==='executive-context-v1'?expandPrimer(p):p};
async function supported(f){
 const doc=f.db.addKnowledge(f.org.id,1,'Reserve evidence','Fictional reserve certificate').knowledge[0];
 const records=f.db.retrieve(f.org.id,1,'Reserve evidence').records;
 const r=await seed(f,{artifact:true,knowledge:{algorithm:'lexical-v1',records,matched:records.length,omitted:0}});
 return {doc,r,a:approval(f,r)};
}

test('reviewed council retains real historical dissent and commitments; explicit draft approval survives restart',async t=>{
 const f=fixture(t),historic=await seed(f,{council:true}),r=await seed(f,{artifact:true,answer:'Principal-approved reversible pilot'}),a=approval(f,r);follow(f,a);
 const id=start(f,spec(f,sel(f,[historic,r],[a]),{mode:'council'})),before=quantities(f);
 const first=finish(f,id,reply(dissent,[])),second=finish(f,id,reply(contrary,[])),last=f.lane.next(id);
 assert.deepEqual(packet(first).institutionalMemory,first.packet);assert.deepEqual(packet(second).institutionalMemory,second.packet);
 assert.ok(last.packet.meetings.find(m=>m.meetingId===historic.meetingId).advice[0].returns.some(r=>r.text.includes('MARCUS: limited pilot')));
 assert.equal(last.packet.decisions[0].followUp.status,'scheduled');
 assert.deepEqual(packet(last).peerReturns.map(r=>r.id),['daniel','marcus']);
 assert.deepEqual(quantities(f),before);
 f.lane.accept(id,last.ticket,reply(synthesis,[proposal(synthesis)]));
 const c=f.lane.commit(id);assert.equal(c.receipt.phases.length,3);assert.equal(c.drafts.length,1);assert.equal(c.drafts[0].status,'draft');
 assert.equal(c.receipt.hold.length,0);assert.equal(quantities(f).approved,before.approved);
 assert.equal(f.db.committedSubmission(f.org.id,id).meetingId,c.receipt.meetingId);
 assert.equal(quantities(f).receipts,1);assert.throws(()=>f.lane.commit(id),/committed/);
 f.lane.restart();
 const d=c.drafts[0],p=f.lane.reviewDraft(f.org.id,id,d.artifactId);
 assert.throws(()=>f.lane.approve(f.org.id,id,d.artifactId,'f'.repeat(64)),/explicit principal/);
 assert.equal(quantities(f).approved,before.approved);
 f.lane.approve(f.org.id,id,d.artifactId,p.approvalSha256);
 assert.equal(quantities(f).approved,before.approved+1);
 assert.throws(()=>f.lane.approve(f.org.id,id,d.artifactId,p.approvalSha256),/changed or is not eligible/);
});

test('invalid consent, cross-scope input and unreviewed participants refuse without writes',async t=>{
 const f=fixture(t),r=await seed(f),s=spec(f,sel(f,[r])),b=quantities(f);
 const v=f.lane.review(s);assert.throws(()=>f.lane.next(v.attemptId),/review/);
 assert.throws(()=>f.lane.authorize(v.attemptId,'0'.repeat(64)),/consent/);
 const other=await seed(f,{org:f.other});
 assert.throws(()=>f.lane.review({...s,selection:sel(f,[other])}));
 const council=spec(f,sel(f,[r]),{mode:'council'});council.phases[1].officerId='nadia';
 assert.throws(()=>f.lane.review(council),/participants/);
 assert.deepEqual(quantities(f),b);
});

for(const boundary of ['before-consent','before-dispatch','in-flight','before-commit','before-approval']){
 test('document revocation at '+boundary+' cannot advance stale scope',async t=>{
  const f=fixture(t),{doc,r,a}=await supported(f),s=spec(f,sel(f,[r],[a])),v=f.lane.review(s);
  const id=v.attemptId;let ticket,draft,acceptance;
  if(boundary!=='before-consent')f.lane.authorize(id,v.consentSha256);
  if(boundary==='in-flight')ticket=f.lane.next(id).ticket;
  if(boundary==='before-commit')finish(f,id);
  if(boundary==='before-approval'){draft=commit(f,id).drafts[0];acceptance=f.lane.reviewDraft(f.org.id,id,draft.artifactId);f.lane.restart()}
  const b=quantities(f);f.db.revokeKnowledge(f.org.id,doc.id,1);
  const action=boundary==='before-consent'?()=>f.lane.authorize(id,v.consentSha256):
   boundary==='before-dispatch'?()=>f.lane.next(id):boundary==='in-flight'?()=>f.lane.accept(id,ticket,reply()):
   boundary==='before-commit'?()=>f.lane.commit(id):()=>f.lane.approve(f.org.id,id,draft.artifactId,acceptance.approvalSha256);
  assert.throws(action,/changed|stale/);assert.deepEqual(quantities(f),b);
  const p=buildReviewedMemoryPool(f.db,s.selection).packet;
  assert.equal(p.decisions[0].referenceCurrent,false);assert.equal(p.meetings[0].lineageCurrent,false);
 });
}
test('revised document after accepted evidence and reassessment invalidates a pilot; new review preserves required gap',async t=>{
 const f=fixture(t),r=await seed(f,{artifact:false,requests:[gap]}),req=f.db.evidenceRegister(f.org.id)[0],
  doc=f.db.addKnowledge(f.org.id,1,'Reserve certificate','Original fictional supporting record').knowledge[0];
 const ref={kind:'document',sourceId:doc.id,revision:1};
 f.db.disposeEvidence(f.org.id,req.id,1,1,'accepted','Principal supplied support',[ref]);
 const selected=f.db.reassessment(f.org.id,1,{id:req.id,revision:2},'daniel');
 const reassessed=await seed(f,{prior:r,reassessment:selected.requirement,knowledge:{algorithm:'lexical-v1',records:selected.records,matched:1,omitted:0}});
 const s=sel(f,[reassessed]),id=start(f,spec(f,s));finish(f,id);
 assert.equal(buildReviewedMemoryPool(f.db,s).packet.meetings[0].evidence[0].requiredAttention,false);
 f.db.reviseKnowledge(f.org.id,1,doc.id,1,'Reserve certificate','Contradictory revised supporting record');
 assert.throws(()=>f.lane.commit(id),/changed/);
 const fresh=start(f,spec(f,s)),p=finish(f,fresh);
 assert.equal(p.packet.meetings[0].evidence[0].status,'review-required');
 assert.equal(p.packet.meetings[0].evidence[0].requiredAttention,true);
 const c=f.lane.commit(fresh);assert.ok(c.receipt.hold.some(x=>x.startsWith('unresolved-historical-requirement:')));
 assert.equal(c.drafts.length,0);assert.equal(c.receipt.withheld,1);
});

test('reopening evidence between specialists stops synthesis; acceptance alone never clears outstanding requirement',async t=>{
 const f=fixture(t),r=await seed(f,{requests:[gap]}),req=f.db.evidenceRegister(f.org.id)[0],
  doc=f.db.addKnowledge(f.org.id,1,'Reserve certificate','Fictional supporting record').knowledge[0];
 f.db.disposeEvidence(f.org.id,req.id,1,1,'accepted','Support submitted',[{kind:'document',sourceId:doc.id,revision:1}]);
 const s=sel(f,[r]),id=start(f,spec(f,s,{mode:'council'})),p=finish(f,id,reply(dissent,[]));
 assert.equal(p.packet.meetings[0].evidence[0].requiredAttention,true);
 assert.equal(p.packet.meetings[0].evidence[0].status,'principal-accepted');
 f.db.disposeEvidence(f.org.id,req.id,2,1,'reopened','Contradictory information',[]);
 assert.throws(()=>f.lane.next(id),/changed/);
 const retry=start(f,spec(f,s)),c=commit(f,retry);
 assert.equal(c.drafts.length,0);assert.equal(c.receipt.withheld,1);
 assert.equal(f.db.evidenceRegister(f.org.id,req.id)[0].status,'pending');
});

test('supersession invalidates active and saved advice; freshly reviewed replacement does not erase original history',async t=>{
 const f=fixture(t),prior=await seed(f,{artifact:true}),a=approval(f,prior),replacement=await seed(f,{artifact:true,answer:'Revised pilot scope'}),b=approval(f,replacement),
  s=sel(f,[prior],[a]),id=start(f,spec(f,s)),saved=commit(f,id),d=saved.drafts[0],p=f.lane.reviewDraft(f.org.id,id,d.artifactId),
  running=start(f,spec(f,s)),ticket=f.lane.next(running).ticket;
 f.db.supersede(f.org.id,a.artifactId,a.revision,b.artifactId,b.revision);
 assert.throws(()=>f.lane.accept(running,ticket,reply()),/changed/);
 assert.throws(()=>f.lane.approve(f.org.id,id,d.artifactId,p.approvalSha256),/changed/);
 assert.throws(()=>f.lane.review(spec(f,s)),/linked-superseding-decision/);
 const retry=start(f,spec(f,sel(f,[prior,replacement],[a,b]))),phase=finish(f,retry);
 assert.equal(phase.packet.decisions.find(x=>x.artifactId===a.artifactId).status,'superseded');
 assert.equal(phase.packet.decisions.find(x=>x.artifactId===b.artifactId).referenceCurrent,true);
 assert.equal(f.lane.commit(retry).receipt.hold.length,0);
});
for(const status of ['completed','cancelled']){
 test('recorded review '+status+' after consent invalidates drafts; historical schedule remains auditable',async t=>{
  const f=fixture(t),r=await seed(f,{artifact:true}),a=approval(f,r);follow(f,a);
  const s=sel(f,[r],[a]),id=start(f,spec(f,s)),p=finish(f,id),c=f.lane.commit(id),d=c.drafts[0];
  assert.equal(p.packet.decisions[0].followUp.outstanding,true);
  const consent=f.lane.reviewDraft(f.org.id,id,d.artifactId);
  follow(f,a,status,1,'Principal recorded '+status);
  assert.throws(()=>f.lane.approve(f.org.id,id,d.artifactId,consent.approvalSha256),/changed/);
  const id2=start(f,spec(f,s)),p2=finish(f,id2);
  assert.equal(p2.packet.decisions[0].followUp.status,status);
  assert.equal(p2.packet.decisions[0].followUp.outstanding,false);
  assert.equal(p2.packet.decisions[0].followUp.classification,'principal-recorded-review-not-verified-execution');
  assert.deepEqual(f.db.followUps(f.org.id).map(x=>x.status),['scheduled',status]);
 });
}

test('rescheduled commitment and appended historical turn invalidate old review without changing approved decision authority',async t=>{
 const f=fixture(t),r=await seed(f,{artifact:true}),a=approval(f,r);follow(f,a);
 const s=sel(f,[r],[a]),id=start(f,spec(f,s)),p=f.lane.next(id);
 follow(f,a,'scheduled',1,'New review scope');
 assert.throws(()=>f.lane.accept(id,p.ticket,reply()),/changed/);
 const retry=start(f,spec(f,s));finish(f,retry);
 await seed(f,{prior:r,answer:'Later recorded dissent'});
 assert.throws(()=>f.lane.commit(retry),/cursor changed/);
 assert.equal(f.db.open(f.org.id).artifacts.find(x=>x.artifactId===a.artifactId).status,'principal-approved');
});

test('principal interruption rejects late or duplicate replies, discards collected advice and requires fresh consent',async t=>{
 const f=fixture(t),r=await seed(f),s=spec(f,sel(f,[r]),{mode:'council'}),b=quantities(f);
 const id=start(f,s);finish(f,id,reply(dissent,[]));const p=f.lane.next(id);
 assert.equal(f.lane.interrupt(id),true);assert.equal(f.lane.interrupt(id),false);
 assert.throws(()=>f.lane.accept(id,p.ticket,reply()),/cancelled/);assert.throws(()=>f.lane.commit(id),/cancelled/);
 assert.deepEqual(quantities(f),b);
 const retry=start(f,s);const q=f.lane.next(retry);
 assert.throws(()=>f.lane.accept(retry,p.ticket,reply()),/foreign/);
 assert.throws(()=>f.lane.accept(retry,q.ticket,reply()),/invalidated/);assert.deepEqual(quantities(f),b);
 const last=start(f,spec(f,sel(f,[r])));finish(f,last);
 assert.equal(f.lane.interrupt(last),true);assert.throws(()=>f.lane.commit(last),/cancelled/);assert.deepEqual(quantities(f),b);
 const good=start(f,spec(f,sel(f,[r])));const done=commit(f,good);
 assert.equal(f.lane.interrupt(good),false);assert.equal(done.drafts.length,1);
});

test('restart discards uncommitted attempts; duplicate same-attempt reply invalidates instead of overwriting',async t=>{
 const f=fixture(t),r=await seed(f),s=spec(f,sel(f,[r])),b=quantities(f);
 const id=start(f,s),p=finish(f,id);assert.throws(()=>f.lane.accept(id,p.ticket,reply()),/duplicate/);
 assert.throws(()=>f.lane.commit(id),/invalidated/);
 const next=start(f,s),q=f.lane.next(next);f.lane.restart();
 assert.throws(()=>f.lane.accept(next,q.ticket,reply()),/retired/);assert.deepEqual(quantities(f),b);
});

test('new specialist required evidence survives synthesis and draft withholding across save and restart',async t=>{
 const f=fixture(t),r=await seed(f),id=start(f,spec(f,sel(f,[r]),{mode:'council'}));
 finish(f,id,reply(dissent,[proposal()],[gap]));finish(f,id,reply(contrary,[proposal()]));
 const p=f.lane.next(id);assert.deepEqual(packet(p).peerReturns[0].evidenceRequests,[gap]);
 f.lane.accept(id,p.ticket,reply(synthesis,[proposal()]));
 const c=f.lane.commit(id);assert.equal(c.receipt.withheld,3);assert.equal(c.drafts.length,0);
 assert.ok(c.receipt.hold.some(x=>x.startsWith('new-required-evidence:daniel:')));
 f.lane.restart();const req=f.db.evidenceRegister(f.org.id).find(x=>x.meetingId===c.receipt.meetingId);
 assert.equal(req.officerId,'daniel');assert.equal(req.request.need,gap.need);assert.equal(req.status,'pending');
 assert.equal(f.db.meetingHistory(f.org.id,c.receipt.meetingId).turns[0].results.at(-1).receipt.inheritedRequiredEvidence[0].officerId,'daniel');
});

test('atomic native save and memory receipt roll back on injected receipt-write failure',async t=>{
 const f=fixture(t),r=await seed(f),id=start(f,spec(f,sel(f,[r]))),b=quantities(f);finish(f,id);
 f.db.db.exec("CREATE TRIGGER reject_receipt BEFORE INSERT ON qualification_memory_receipts BEGIN SELECT RAISE(ABORT,'fixture receipt failure'); END");
 assert.throws(()=>f.lane.commit(id),/fixture receipt failure/);
 assert.deepEqual(quantities(f),b);assert.equal(f.db.committedSubmission(f.org.id,id),null);
 assert.throws(()=>f.lane.commit(id),/invalidated/);
 f.db.db.exec('DROP TRIGGER reject_receipt');
 const retry=start(f,spec(f,sel(f,[r])));assert.equal(commit(f,retry).drafts.length,1);
});

test('native draft edit and forged or absent receipt cannot acquire approval; unguarded control is not safe for admission',async t=>{
 const f=fixture(t),r=await seed(f,{artifact:true}),a=approval(f,r);follow(f,a);
 const id=start(f,spec(f,sel(f,[r],[a]))),c=commit(f,id),d=c.drafts[0],p=f.lane.reviewDraft(f.org.id,id,d.artifactId);
 assert.throws(()=>f.lane.reviewDraft(f.other.id,id,d.artifactId),/no exact saved/i);
 f.db.editDecision(f.org.id,d.artifactId,1,'Edited draft','Principal changed body');
 assert.throws(()=>f.lane.approve(f.org.id,id,d.artifactId,p.approvalSha256),/draft changed/i);
 // Counterfactual: native store has no production memory receipt integration.
 // It admits a valid-looking new draft after a reviewed follow-up changes.
 const control=start(f,spec(f,sel(f,[r],[a]))),saved=commit(f,control),old=saved.drafts[0];
 follow(f,a,'cancelled',1,'Recorded review cancelled');
 assert.throws(()=>f.lane.reviewDraft(f.org.id,control,old.artifactId),/changed/);
 assert.ok(f.db.decide(f.org.id,old.artifactId,1,'principal-approved').artifacts.some(x=>x.artifactId===old.artifactId&&x.status==='principal-approved'));
});

test('organization revision change invalidates consent and prevents stale drafts; restart does not restore permission',async t=>{
 const f=fixture(t),r=await seed(f),s=spec(f,sel(f,[r])),id=start(f,s),p=finish(f,id),b=quantities(f);
 const revised=f.db.update(f.org.id,1,f.org.name,'Revised fictional strategy').organization;
 assert.equal(revised.revision,2);
 assert.throws(()=>f.lane.commit(id),/Workspace changed/);
 assert.throws(()=>f.lane.review(s),/Workspace changed/);
 assert.deepEqual(quantities(f),b);
 const newer={...sel(f,[r]),organizationRevision:2};
 const pool=buildReviewedMemoryPool(f.db,newer);
 assert.equal(pool.packet.meetings[0].lineageCurrent,false);
 assert.equal(p.packet.meetings[0].lineageCurrent,true);
});

test('saved turn tampering and receipt tampering fail exact approval fingerprint',async t=>{
 const f=fixture(t),r=await seed(f),id=start(f,spec(f,sel(f,[r]))),c=commit(f,id),d=c.drafts[0],p=f.lane.reviewDraft(f.org.id,id,d.artifactId);
 const row=f.db.db.prepare('SELECT payload FROM meeting_turns WHERE meeting_id=? AND ordinal=1').get(c.receipt.meetingId);
 const changed=JSON.parse(row.payload);changed.results[0].text='FORGED replacement';
 f.db.db.prepare('UPDATE meeting_turns SET payload=? WHERE meeting_id=? AND ordinal=1').run(JSON.stringify(changed),c.receipt.meetingId);
 assert.throws(()=>f.lane.approve(f.org.id,id,d.artifactId,p.approvalSha256),/invalid or held/i);
 f.db.db.prepare('UPDATE meeting_turns SET payload=? WHERE meeting_id=? AND ordinal=1').run(row.payload,c.receipt.meetingId);
 f.db.db.prepare('UPDATE qualification_memory_receipts SET sha=? WHERE submission_id=?').run('0'.repeat(64),id);
 assert.throws(()=>f.lane.approve(f.org.id,id,d.artifactId,p.approvalSha256),/invalid or held/i);
 assert.equal(f.db.open(f.org.id).artifacts.find(x=>x.artifactId===d.artifactId).status,'draft');
});

test('failed native principal approval rolls back and preserves draft and immutable memory receipt',async t=>{
 const f=fixture(t),r=await seed(f),id=start(f,spec(f,sel(f,[r]))),c=commit(f,id),d=c.drafts[0],p=f.lane.reviewDraft(f.org.id,id,d.artifactId),b=quantities(f);
 f.db.db.exec("CREATE TRIGGER fail_approval BEFORE INSERT ON decision_events BEGIN SELECT RAISE(ABORT,'fixture approval write failure'); END");
 assert.throws(()=>f.lane.approve(f.org.id,id,d.artifactId,p.approvalSha256),/fixture approval write failure/);
 assert.deepEqual(quantities(f),b);
 assert.deepEqual(f.lane.reviewDraft(f.org.id,id,d.artifactId),p);
 f.db.db.exec('DROP TRIGGER fail_approval');
 f.lane.approve(f.org.id,id,d.artifactId,p.approvalSha256);
 assert.equal(quantities(f).approved,b.approved+1);
});

test('actual peer returns are re-budgeted at synthesis, never silently shortened to fit preview',async t=>{
 const f=fixture(t),r=await seed(f),s=spec(f,sel(f,[r]),{mode:'council'});
 s.input.participants.push('nadia','priya');
 s.phases.splice(2,0,{officerId:'nadia',phase:'response',task:'Risk controls'},{officerId:'priya',phase:'response',task:'Delivery constraints'});
 const preview=f.lane.review(s);
 // Select a limit just above all empty-peer previews. Earlier qualification
 // receipts give remaining capacity relative to this exact synthetic model.
 const minimum=Math.min(...preview.preview.map(x=>x.remaining));
 const tight={...s,model:{...model,context_length:model.context_length-minimum+512}};
 const id=start(f,tight),b=quantities(f);
 for(const n of [0,1,2,3])finish(f,id,reply('Synthetic return '+String(n).repeat(15500),[0,1,2].map(i=>proposal('Unique appendix '+n+':'+i+' '+String.fromCharCode(65+n*3+i).repeat(4800)))));
 assert.throws(()=>f.lane.next(id),/exceed|context/i);
 assert.throws(()=>f.lane.commit(id),/invalidated/);assert.deepEqual(quantities(f),b);
});

test('redirected consultation requires new review and does not reuse interrupted advice',async t=>{
 const f=fixture(t),r=await seed(f,{question:'Expansion pilot'}),second=await seed(f,{question:'Insurance renewal',answer:'Renewal conditions only'});
 const first=start(f,spec(f,sel(f,[r]),{mode:'council'}));finish(f,first,reply('Abandoned advice from earlier assignment',[]));
 const late=f.lane.next(first);f.lane.interrupt(first);
 const redirect=start(f,spec(f,sel(f,[second]),{question:'Insurance renewal'})),p=f.lane.next(redirect);
 assert.equal(packet(p).principalQuestion,'Insurance renewal');assert.equal(p.packet.meetings[0].meetingId,second.meetingId);
 assert.ok(!JSON.stringify(p.messages).includes('Abandoned advice'));
 assert.throws(()=>f.lane.accept(first,late.ticket,reply()),/cancelled/);
 f.lane.accept(redirect,p.ticket,reply('Newly reviewed insurance advice'));
 const c=f.lane.commit(redirect);
 assert.equal(c.receipt.selection.meetings[0].meetingId,second.meetingId);
 assert.equal(c.results.length,1);assert.equal(c.results[0].text,'Newly reviewed insurance advice');
});
