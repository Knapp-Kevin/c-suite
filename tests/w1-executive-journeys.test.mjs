import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';
import {WorkspaceStore} from '../src/workspace-store.mjs';

const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const officers=new Set(library.agents.keys());
const model={id:'fixture:free',context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const cases=[
 ['Runway crisis','Six months of cash','daniel','morgan','Freeze hiring','Protect support capacity','Monthly net burn','20k per month','Pause two vacancies'],
 ['Positioning','One product team','elena','nadia','Target agencies','Validate enterprise fit','Buyer interviews','Six agencies requested trials','Pilot the agency offer'],
 ['Retention','Renewals are falling','marcus','priya','Offer annual discounts','Repair activation first','Cohort churn','First month churn doubled','Fund onboarding'],
 ['Capital allocation','Two competing investments','daniel','adrian','Preserve cash','Replace aging infrastructure','Outage cost','Two outages cost 40k','Stage the upgrade'],
 ['Expansion','New regional opportunity','samira','marcus','Delay market entry','Secure early buyers','Local review','Pilot limited to one region','Limit the pilot']
];

for(const [title,context,lead,peer,left,right,need,fact,proposal] of cases){
 test('W1 scripted executive journey: '+title,async t=>{
  const dir=mkdtempSync(join(tmpdir(),'w1-journey-'));
  const path=join(dir,'workspace.sqlite');
  let db=new WorkspaceStore(path);
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true})});
  const org=db.create('Fictional',context).organization;
  const other=db.create('Fictional','Separate').organization;
  const input={mode:'chair',agentId:'alex',organization:{name:org.name,context},message:title,
   history:[],model:model.id,paid:false,artifactMode:true,evidenceMode:true};
  const draft={schemaVersion:1,type:'decision',title,body:proposal,evidenceStatus:'hypothetical',sources:[]};
  const reply=(answer,artifacts=[],evidenceRequests=[])=>({text:JSON.stringify({answer,artifacts,evidenceRequests})});
  const calls=[];
  const meeting=await runMeeting(input,{library,models:[model],complete:async ({messages})=>{
   calls.push(messages);
   switch(calls.length){
    case 1:return {text:JSON.stringify({delegates:[{id:lead,question:'Assess '+need},{id:peer,question:'Challenge the proposal'}]})};
    case 2:return reply(left,[],[{skillId:null,need,reason:context,source:'workspace',priority:'required'}]);
    case 3:return reply(right);
    case 4:return reply('Conflicting options require principal review',[draft]);
    default:throw Error('Unexpected call');
   }
  }});
  assert.deepEqual(meeting.errors,[]);
  assert.deepEqual(meeting.results.map(x=>x.id),[lead,peer,'alex']);
  assert.equal(calls.length,4);
  assert.ok(!calls[2][1].content.includes(left));
  for(const value of [left,right,need])assert.ok(calls[3][1].content.includes(value));
  assert.equal(meeting.results.at(-1).receipt.withheldDecisionDrafts,1);
  assert.equal(meeting.results.flatMap(x=>x.artifacts).length,0);
  const first=db.meetingContext(org.id,1,null,0);
  db.save(org.id,1,[],officers,[],{context:first,message:title,result:meeting});
  const [request]=db.evidenceRegister(org.id);
  assert.equal(request.officerId,lead);
  const source=db.addKnowledge(org.id,1,need,fact).knowledge[0];
  db.disposeEvidence(org.id,request.id,1,1,'accepted','Reviewed for this exercise',[{kind:'document',sourceId:source.id,revision:1}]);
  const selection={id:request.id,revision:2};
  assert.throws(()=>db.reassessment(other.id,1,selection,lead),/missing/);
  assert.throws(()=>db.reassessment(org.id,1,selection,peer),/assigned/);
  const {requirement,records}=db.reassessment(org.id,1,selection,lead);
  let prompt;
  const result=await runMeeting({...input,mode:'direct',agentId:lead},{library,models:[model],
   reassessment:requirement,knowledge:{algorithm:'lexical-v1',records,matched:1,omitted:0},
   complete:async ({messages})=>{prompt=messages[1].content;return reply('Reassessed '+need,[draft])}});
  assert.deepEqual(result.errors,[]);
  assert.ok(prompt.includes(fact));
  result.reassessment=requirement;
  function save(){
   const turn=db.meetingContext(org.id,1,null,0);
   return db.save(org.id,1,result.results[0].artifacts,officers,records,{context:turn,message:title,result})[0];
  }
  const proposed=save();
  assert.equal(proposed.status,'draft');
  assert.equal(proposed.officerId,lead);
  assert.equal(proposed.sourceRefs[0].sourceId,source.id);
  assert.throws(()=>db.decide(other.id,proposed.artifactId,1,'principal-approved'),/not found/);
  db.editDecision(org.id,proposed.artifactId,1,title,proposal+' with review');
  assert.throws(()=>db.decide(org.id,proposed.artifactId,1,'principal-approved'),/eligible/);
  db.decide(org.id,proposed.artifactId,2,'principal-approved');
  assert.equal(db.decisionHistory(org.id,proposed.artifactId).versions[0].document.body,proposal);
  const independent=body=>({...draft,body,artifactId:randomUUID(),revision:1,status:'draft',officerId:peer});
  // A separate meeting can use the approved principal revision with explicit knowledge sharing.
  const packet=db.retrieve(org.id,1,title);
  const carried=packet.records.find(x=>x.sourceId===proposed.artifactId);
  assert.equal(carried.body,proposal+' with review');
  assert.equal(carried.revision,3);
  assert.equal(carried.evidenceStatus,'historical-principal-decision-not-verified-fact');
  assert.deepEqual(db.retrieve(other.id,1,title).records,[]);
  const follow=db.meetingContext(org.id,1,null,0);
  assert.deepEqual(follow.history,[]);
  let followPrompt;
  const review=await runMeeting({...input,mode:'direct',agentId:peer},{library,models:[model],knowledge:packet,
   complete:async ({messages})=>{followPrompt=JSON.parse(messages[1].content);return reply('Review the approved alternative')}});
  assert.deepEqual(review.errors,[]);
  assert.deepEqual(followPrompt.history,[]);
  assert.ok(followPrompt.retrievedKnowledge.some(x=>x.sourceId===proposed.artifactId&&x.body===carried.body));
  const later=db.meetingContext(org.id,1,proposed.meetingId,1);
  const [inherited]=db.save(org.id,1,[independent('Same meeting follow-up')],officers,[],
   {context:later,message:title,result:review});
  const [dependent,pending]=db.save(org.id,1,[independent('Dependent plan'),independent('Await review')],
   officers,packet.records,{context:follow,message:title,result:review});
  db.decide(org.id,dependent.artifactId,1,'principal-approved');
  assert.ok(db.retrieve(org.id,1,title).records.some(x=>x.sourceId===dependent.artifactId));
  const [prior,declined]=db.save(org.id,1,[independent(right),independent(left)],officers);
  db.decide(org.id,declined.artifactId,1,'rejected');
  assert.throws(()=>db.decide(org.id,declined.artifactId,2,'principal-approved'),/eligible/);
  db.decide(org.id,prior.artifactId,1,'principal-approved');
  const replace=()=>db.supersede(org.id,prior.artifactId,2,proposed.artifactId,3);
  db.disposeEvidence(org.id,request.id,2,1,'reopened','Source needs another review',[]);
  db.close();
  db=new WorkspaceStore(path);
  const available=db.retrieve(org.id,1,title).records.map(x=>x.sourceId);
  assert.ok(available.includes(prior.artifactId));
  assert.ok(!available.includes(proposed.artifactId),'reopened evidence returned to new meeting');
  assert.ok(!available.includes(dependent.artifactId),'indirect dependency returned to new meeting');
  assert.throws(()=>db.meetingContext(org.id,1,follow.meetingId,1),/changed/);
  assert.throws(()=>db.meetingContext(org.id,1,proposed.meetingId,2),/evidence changed/);
  assert.throws(()=>db.decide(org.id,inherited.artifactId,1,'principal-approved'),/stale/);
  assert.throws(()=>db.decide(org.id,pending.artifactId,1,'principal-approved'),/stale/);
  assert.equal(db.meetingHistory(org.id,follow.meetingId).turns.length,1);
  assert.throws(replace,e=>e.status===409&&/stale/.test(e.message));
  const unchanged=db.open(org.id);
  assert.equal(unchanged.supersessions.length,0);
  assert.equal(unchanged.artifacts.find(x=>x.artifactId===prior.artifactId).status,'principal-approved');
  assert.equal(unchanged.decisions.find(x=>x.artifactId===declined.artifactId).action,'rejected');
  const [fresh]=db.save(org.id,1,[independent('Retain the current plan pending review')],officers);
  db.decide(org.id,fresh.artifactId,1,'principal-approved');
  db.supersede(org.id,prior.artifactId,2,fresh.artifactId,2);
  db.close();
  db=new WorkspaceStore(path);
  const restored=db.open(org.id);
  assert.equal(restored.supersessions.length,1);
  assert.equal(restored.supersessions[0].replacementId,fresh.artifactId);
  assert.equal(restored.artifacts.find(x=>x.artifactId===prior.artifactId).status,'superseded');
  const next=db.retrieve(org.id,1,title).records.filter(x=>x.kind==='decision');
  assert.deepEqual(next.map(x=>x.sourceId),[fresh.artifactId]);
  db.disposeEvidence(org.id,request.id,3,1,'accepted','Second review',[{kind:'document',sourceId:source.id,revision:1}]);
  assert.ok(!db.retrieve(org.id,1,title).records.some(x=>x.sourceId===proposed.artifactId));
  assert.equal(db.meetingHistory(org.id,proposed.meetingId).turns.length,2);
  assert.deepEqual(db.open(other.id).artifacts,[]);
 });
}
