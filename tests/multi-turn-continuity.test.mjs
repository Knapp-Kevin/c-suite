import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WorkspaceStore} from '../src/workspace-store.mjs';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';
import {expandPrimer} from '../src/context-primer.mjs';

const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const model={id:'continuity-fixture',priceSource:'local-ipc',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const finance='DANIEL: defer expansion; the reserve falls to 15 against a floor of 25. Cash receipts are unverified.';
const revenue='MARCUS: favor expansion based on prospective sales; the prospective sales are not receipts.';
const chair='ALEX: preserve Daniel’s dissent and Marcus’s competing recommendation. Propose a reversible pilot, subject to evidence and principal decision.';
const commitment='Record a reversible pilot with a reserve floor of 25; all commitments remain principal-controlled.';
const proposal=(type,body)=>({schemaVersion:1,type,title:'Reversible pilot commitment',body,evidenceStatus:'unverified',sources:[]});
const gap=(need='Verified cash receipts',priority='required')=>({skillId:null,need,reason:'Reassess before committing resources',priority,source:'principal'});
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'continuity-')),path=join(dir,'workspace.sqlite');
 let db=new WorkspaceStore(path);
 t.after(()=>{if(db.db.isOpen)db.close();rmSync(dir,{recursive:true,force:true})});
 const org=db.create('Fictional organization','Abstract reserve and prospective sales. No real business data.').organization;
 const other=db.create('Fictional organization','Unrelated organization.').organization;
 return {org,other,get db(){return db},restart(){db.close();db=new WorkspaceStore(path)}};
}
async function consult(f,{context=f.db.meetingContext(f.org.id,1,null,0),mode='direct',agentId='alex',message='Review the reversible pilot',answer=commitment,requests=[],knowledge={algorithm:'disabled',records:[],matched:0,omitted:0},selected=null,artifact=true,fail=false}={}){
 const captures=[];let active;
 const result=await runMeeting({mode,agentId,model:model.id,paid:false,organization:{name:f.org.name,context:f.org.context},message,history:context.history,evidenceMode:true,artifactMode:true,primerMode:true},
  {library,models:[model],fixedProvider:'ggcore',knowledge,reassessment:selected?.requirement??null,onProgress:(type,info)=>{if(type==='officer.started')active=info},complete:async({messages,freeOnly,model:requested})=>{
   assert.equal(requested,model.id);assert.equal(freeOnly,true);
   const {officerId:id,phase}=active,raw=JSON.parse(messages[1].content),ctx=raw.schema==='executive-context-v1'?expandPrimer(raw):raw;
   captures.push({id,phase,ctx});
   assert.ok(messages[0].content.includes(library.agents.get(id).core));
   if(fail)throw Error('Synthetic reassessment failure');
   const content=phase==='plan'?{delegates:[{id:'daniel',question:'Assess reserve'},{id:'marcus',question:'Assess sales'}]}:
    {answer:mode==='chair'?(id==='daniel'?finance:id==='marcus'?revenue:chair):answer,
     artifacts:artifact?[proposal('document',answer),proposal('decision',answer)]:[],
     evidenceRequests:mode==='chair'?(id==='daniel'?requests:[]):requests};
   return {model:model.id,finished:true,usage:{completion_tokens:10},text:JSON.stringify(content)};
  }});
 if(fail){assert.equal(result.errors.length,1);assert.deepEqual(result.results,[])}else assert.deepEqual(result.errors,[]);
 if(selected)result.reassessment=selected.requirement;
 const saved=f.db.save(f.org.id,1,result.results.flatMap(x=>x.artifacts??[]),library.agents,knowledge.records,{context,message,result});
 return {result,saved,captures,meetingId:context.meetingId,ordinal:context.expectedTurn+1,context};
}
const decisions=r=>r.saved.filter(a=>a.type==='decision');
const next=(f,r)=>f.db.meetingContext(f.org.id,1,r.meetingId,r.ordinal);
const find=(f,a)=>f.db.open(f.org.id).artifacts.find(x=>x.artifactId===a.artifactId);
const selectedKnowledge=s=>({algorithm:'lexical-v1',records:s.records,matched:s.records.length,omitted:0});
function accept(f,r,source){
 return f.db.disposeEvidence(f.org.id,r.id,r.revision,1,'accepted','Principal supplied the requested record',[{kind:'document',sourceId:source.id,revision:source.revision}]).evidenceRequirements.find(x=>x.id===r.id);
}
function blocked(f,a){
 assert.throws(()=>f.db.decide(f.org.id,a.artifactId,1,'principal-approved'),/stale or unknown/);
 assert.equal(a.approvalBlocked,true);assert.equal(find(f,a).approvalBlocked,true);
 assert.throws(()=>f.db.editDecision(f.org.id,a.artifactId,1,'Rewrite','Attempt to erase unresolved evidence'),/stale/);
}

test('saved dissent survives restart; a subsequent decision cannot escape the previous required gap',async t=>{
 const f=fixture(t),first=await consult(f,{mode:'chair',requests:[gap()]});
 assert.equal(library.agents.size,9);
 assert.deepEqual(first.captures.map(x=>[x.id,x.phase]),[['alex','plan'],['daniel','response'],['marcus','response'],['alex','synthesis']]);
 assert.equal(decisions(first).length,0);
 const transcript=f.db.meetingHistory(f.org.id,first.meetingId);
 assert.deepEqual(transcript.turns[0].results.map(x=>x.text),first.result.results.map(x=>x.text));
 f.restart();
 const c=next(f,first);
 assert.deepEqual(c.history.slice(1).map(x=>x.text),first.result.results.map(x=>x.text));
 assert.ok(c.history[1].text.includes(finance));assert.ok(c.history[2].text.includes(revenue));assert.ok(c.history[3].text.includes(chair));
 assert.deepEqual(f.db.meetingHistory(f.org.id,first.meetingId),transcript);
 assert.throws(()=>f.db.meetingContext(f.other.id,1,first.meetingId,1),/missing/);
 const r=await consult(f,{context:c});
 assert.deepEqual(r.captures[0].ctx.history,c.history);
 assert.equal(f.db.evidenceRegister(f.org.id)[0].status,'pending');
 assert.equal(decisions(r).length,1);blocked(f,decisions(r)[0]);
 assert.equal(f.db.retrieve(f.org.id,1,'Reversible pilot commitment').records.length,0);
 assert.throws(()=>f.db.meetingContext(f.org.id,1,first.meetingId,1),/changed/);
 // An independent meeting is not automatically subject to unrelated meeting gaps.
 const independent=await consult(f);
 assert.equal(decisions(independent)[0].approvalBlocked,false);
});

test('acceptance alone does not unblock a draft; exact reassessment creates a new eligible decision, preserves follow-up and blocks stale reuse',async t=>{
 const f=fixture(t),first=await consult(f,{agentId:'daniel',requests:[gap()]}),pending=f.db.evidenceRegister(f.org.id)[0];
 const premature=await consult(f,{context:next(f,first)});blocked(f,decisions(premature)[0]);
 const source=f.db.addKnowledge(f.org.id,1,'Verified cash receipts fixture','Fictional receipts evidence: reserve 30.').knowledge[0];
 const accepted=accept(f,pending,source);assert.equal(accepted.status,'principal-accepted');
 const noReassessment=await consult(f,{context:next(f,premature)});blocked(f,decisions(noReassessment)[0]);
 const selected=f.db.reassessment(f.org.id,1,{id:accepted.id,revision:accepted.revision},'daniel');
 const assessed=await consult(f,{context:next(f,noReassessment),agentId:'daniel',selected,knowledge:selectedKnowledge(selected)});
 const decision=decisions(assessed)[0];assert.equal(decision.approvalBlocked,false);
 const ctx=assessed.captures[0].ctx;
 assert.deepEqual(ctx.retrievedKnowledge,selected.records);
 assert.equal(ctx.peerReturns[0].record.id,accepted.id);
 assert.equal(ctx.peerReturns[0].record.revision,accepted.revision);
 assert.deepEqual(decision.sourceRefs,selected.requirement.sourceRefs);
 const approved=f.db.decide(f.org.id,decision.artifactId,1,'principal-approved').artifacts.find(x=>x.artifactId===decision.artifactId);
 assert.equal(approved.revision,2);assert.equal(approved.status,'principal-approved');
 f.db.recordFollowUp({action:'recordFollowUp',organizationId:f.org.id,contextRevision:1,artifactId:decision.artifactId,artifactRevision:2,expectedRevision:0,status:'scheduled',due:'2028-02-29',note:'Recheck reserve before expanding'});
 f.restart();
 const memory=f.db.retrieve(f.org.id,1,'Reversible pilot commitment');
 const historical=memory.records.find(x=>x.sourceId===decision.artifactId);
 assert.equal(historical.revision,2);assert.equal(historical.body,commitment);assert.equal(historical.evidenceStatus,'historical-principal-decision-not-verified-fact');
 assert.equal(f.db.open(f.org.id).followUps[0].note,'Recheck reserve before expanding');
 assert.equal(f.db.open(f.org.id).followUps[0].status,'scheduled');
 // Approval cannot rewrite the draft made before the explicit reassessment.
 blocked(f,decisions(premature)[0]);blocked(f,decisions(noReassessment)[0]);
 const later=await consult(f,{context:next(f,assessed),knowledge:memory});
 const laterDecision=decisions(later)[0];assert.equal(laterDecision.approvalBlocked,false);
 assert.ok(later.captures[0].ctx.retrievedKnowledge.some(x=>x.sourceId===decision.artifactId&&x.revision===2));
 assert.ok(laterDecision.sourceRefs.some(r=>r.kind==='decision'&&r.sourceId===decision.artifactId));
 f.db.disposeEvidence(f.org.id,accepted.id,accepted.revision,1,'reopened','New receipts discrepancy',[]);
 assert.equal(find(f,laterDecision).approvalBlocked,true);
 assert.throws(()=>f.db.decide(f.org.id,laterDecision.artifactId,1,'principal-approved'),/stale/);
 assert.throws(()=>next(f,later),/Meeting evidence changed/);
 assert.equal(f.db.retrieve(f.org.id,1,'Reversible pilot commitment').records.some(x=>x.sourceId===decision.artifactId),false);
 assert.equal(f.db.open(f.org.id).followUps[0].status,'scheduled');
 assert.equal(find(f,decision).status,'principal-approved'); // never rewrite historical authority
});

test('each required gap needs its own current reassessment; helpful gaps do not gate approval',async t=>{
 const f=fixture(t),first=await consult(f,{agentId:'daniel',requests:[gap(),gap('Buyer confirmation'),gap('Optional benchmark','helpful')]});
 const req=f.db.evidenceRegister(f.org.id),source=f.db.addKnowledge(f.org.id,1,'Fixture supporting evidence','Cash receipts and buyer confirmation, fictional.').knowledge[0];
 const a=accept(f,req.find(x=>x.request.need==='Verified cash receipts'),source);
 const b=accept(f,req.find(x=>x.request.need==='Buyer confirmation'),source);
 const select=r=>f.db.reassessment(f.org.id,1,{id:r.id,revision:r.revision},'daniel');
 const sa=select(a),r=await consult(f,{context:next(f,first),agentId:'daniel',selected:sa,knowledge:selectedKnowledge(sa)});
 blocked(f,decisions(r)[0]);
 const sb=select(b),final=await consult(f,{context:next(f,r),agentId:'daniel',selected:sb,knowledge:selectedKnowledge(sb)});
 assert.equal(decisions(final)[0].approvalBlocked,false);
 assert.equal(f.db.evidenceRegister(f.org.id).find(x=>x.request.priority==='helpful').status,'pending');
 blocked(f,decisions(r)[0]);
 f.db.reviseKnowledge(f.org.id,1,source.id,1,'Fixture supporting evidence revised','Fictional correction to buyer evidence');
 assert.equal(find(f,decisions(final)[0]).approvalBlocked,true);
 assert.throws(()=>next(f,final),/Meeting knowledge changed/);
});

test('a dismissed required gap cannot silently become accepted and cross-meeting evidence cannot clear it',async t=>{
 const f=fixture(t),first=await consult(f,{agentId:'daniel',requests:[gap()]});
 const p=f.db.evidenceRegister(f.org.id)[0];
 f.db.disposeEvidence(f.org.id,p.id,1,1,'dismissed','Principal chose not to supply evidence',[]);
 const later=await consult(f,{context:next(f,first)});
 blocked(f,decisions(later)[0]);
 assert.equal(f.db.evidenceRegister(f.org.id)[0].status,'dismissed');
 assert.throws(()=>f.db.reassessment(f.other.id,1,{id:p.id,revision:2},'daniel'),/missing/);
 // A separate meeting's same-named gap is not a match by identity.
 const unrelated=await consult(f,{agentId:'daniel',requests:[gap()]});
 const q=f.db.evidenceRegister(f.org.id).find(x=>x.meetingId===unrelated.meetingId);
 const source=f.db.addKnowledge(f.org.id,1,'Other source','Unrelated fictional evidence').knowledge[0],a=accept(f,q,source);
 const selected=f.db.reassessment(f.org.id,1,{id:a.id,revision:a.revision},'daniel');
 const attempted=await consult(f,{context:next(f,later),agentId:'daniel',selected,knowledge:selectedKnowledge(selected)});
 blocked(f,decisions(attempted)[0]);
});

test('a failed reassessment does not clear a required gap or authorize legacy decision reuse',async t=>{
 const f=fixture(t),first=await consult(f,{agentId:'daniel',requests:[gap()]});
 const p=f.db.evidenceRegister(f.org.id)[0],source=f.db.addKnowledge(f.org.id,1,'Fixture receipts','Fictional support').knowledge[0];
 const a=accept(f,p,source),selected=f.db.reassessment(f.org.id,1,{id:a.id,revision:a.revision},'daniel');
 const failed=await consult(f,{context:next(f,first),agentId:'daniel',selected,knowledge:selectedKnowledge(selected),fail:true});
 assert.equal(failed.saved.length,0);
 const later=await consult(f,{context:next(f,failed)});
 const draft=decisions(later)[0];blocked(f,draft);
 // Simulate an existing approval written by the former single-turn gate.
 // This is a legacy-state fixture, never a production write path.
 f.db.db.prepare("UPDATE artifacts SET status='principal-approved',revision=2 WHERE org_id=? AND id=?").run(f.org.id,draft.artifactId);
 f.db.db.prepare("INSERT INTO decision_events VALUES(?,?,2,'principal-approved',?)").run(f.org.id,draft.artifactId,new Date().toISOString());
 f.restart();
 assert.equal(find(f,draft).status,'principal-approved');
 assert.equal(f.db.retrieve(f.org.id,1,'Reversible pilot commitment').records.some(x=>x.sourceId===draft.artifactId),false);
 assert.equal(f.db.refsCurrent(f.org.id,[{kind:'decision',sourceId:draft.artifactId,revision:2}]),false);
 const successful=await consult(f,{context:next(f,later),agentId:'daniel',selected,knowledge:selectedKnowledge(selected)});
 assert.equal(decisions(successful)[0].approvalBlocked,false);
 assert.equal(f.db.retrieve(f.org.id,1,'Reversible pilot commitment').records.some(x=>x.sourceId===draft.artifactId),false);
});
