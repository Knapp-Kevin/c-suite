import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';
import {WorkspaceStore} from '../src/workspace-store.mjs';

const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const model={id:'fixture:free',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const message='Should we commit the entire fictional launch budget?';
async function consult(t,owner,priority,participants=['marcus','daniel'],mode='council'){
 const db=new WorkspaceStore(':memory:');
 t.after(()=>db.close());
 const org=db.create('Synthetic board','Fictional launch').organization;
 const context=db.meetingContext(org.id,org.revision,null,0);
 const order=[...participants,'alex'];
 let n=0,planning=mode==='chair';
 const inputs=[];
 const complete=async({messages})=>{
  inputs.push(messages[1].content);
  if(planning){
   planning=false;
   return {model:model.id,text:JSON.stringify({delegates:participants.map(id=>({id,question:message}))}),usage:{cost:0}};
  }
  const id=order[n++];
  if(id===owner&&priority==='failure')throw Error('Fixture unavailable');
  const artifacts=['decision','document'].map(type=>({schemaVersion:1,type,title:'Launch budget',evidenceStatus:'hypothetical',sources:[],body:'Commit the entire launch budget.'}));
  const evidenceRequests=id===owner?[{skillId:library.agents.get(id).skills[0].id,priority,need:'Approved spending limit',reason:'Verify budget authority',source:'principal'}]:[];
  return {model:model.id,text:JSON.stringify({answer:'Review the launch budget.',artifacts,evidenceRequests}),usage:{cost:0}};
 };
 const result=await runMeeting({mode,agentId:'alex',participants:mode==='chair'?[]:participants,model:model.id,paid:false,organization:org,message,artifactMode:true,evidenceMode:true},{library,models:[model],complete});
 assert.equal(result.errors.length,priority==='failure'?1:0,JSON.stringify(result.errors));
 if(owner!=='alex' && priority!=='failure'){
  for(const input of inputs.slice(0,-1))assert.doesNotMatch(input,/Approved spending limit/);
  const peers=JSON.parse(inputs.at(-1)).peerReturns;
  const requests=peers.filter(p=>p.evidenceRequests?.length);
  assert.deepEqual(requests.map(p=>p.id),[owner]);
  assert.equal(requests[0].evidenceRequests[0].priority,priority);
  assert.equal(requests[0].evidenceRequests[0].need,'Approved spending limit');
 }
 const drafts=db.save(org.id,org.revision,result.results.flatMap(x=>x.artifacts),library.agents,[],{context,message,result});
 const saved=db.open(org.id);
 assert.equal(saved.artifacts.filter(a=>a.type==='document').length,result.results.length);
 return {db,org,result,saved,decisions:drafts.filter(d=>d.type==='decision')};
}
for(const owner of ['daniel','alex','marcus']){
 test(owner+' required gap blocks competing drafts for the council decision',async t=>{
  const {result,saved,decisions}=await consult(t,owner,'required');
  assert.deepEqual(decisions.map(d=>d.officerId),[]);
  assert.equal(saved.evidenceRequirements.length,1);
  assert.equal(saved.evidenceRequirements[0].officerId,owner);
  for(const x of result.results)assert.equal(x.receipt.withheldDecisionDrafts,1);
 });
}
test('helpful gaps preserve the three drafts and principal approval',async t=>{
 const {decisions,db,org}=await consult(t,'daniel','helpful');
 assert.equal(decisions.length,3);
 assert.equal(db.decide(org.id,decisions[0].artifactId,1,'principal-approved').decisions.length,1);
});
for(const owner of ['daniel','alex']){
 test(owner+' failure keeps provisional documents but no actionable drafts',async t=>{
  const {decisions,result}=await consult(t,owner,'failure');
  assert.equal(result.results.length,2);
  assert.equal(decisions.length,0);
 });
}
test('legacy peer draft from an incomplete turn cannot be approved or reused',async t=>{
 const {db,org,decisions}=await consult(t,'daniel','helpful');
 // Reproduce the old database state without relying on a now-invalid new meeting.
 const change=db.db.prepare("UPDATE evidence_requirements SET request=json_set(request,'$.priority','required') WHERE org_id=?");
 const [approved,draft]=decisions;
 db.decide(org.id,approved.artifactId,1,'principal-approved');
 assert.equal(db.retrieve(org.id,org.revision,'Launch budget').records.length,1);
 assert.equal(change.run(org.id).changes,1);
 assert.equal(db.open(org.id).artifacts.find(a=>a.artifactId===draft.artifactId).approvalBlocked,true);
 assert.throws(()=>db.decide(org.id,draft.artifactId,1,'principal-approved'),/stale/);
 assert.equal(db.retrieve(org.id,org.revision,'Launch budget').records.length,0);
 assert.equal(db.open(org.id).decisions.length,1);
});

for(const id of library.agents.keys()){
 if(id==='alex')continue;
 test('chair delegation retains '+id+' evidence across mixed recommendations',async t=>{
  const peer=id==='daniel'?'marcus':'daniel';
  const {result,decisions,saved}=await consult(t,id,'required',[peer,id],'chair');
  assert.equal(result.calls,4);
  assert.deepEqual(result.results.map(x=>x.id),[peer,id,'alex']);
  assert.equal(decisions.length,0);
  assert.equal(saved.evidenceRequirements[0].officerId,id);
  assert.equal(result.results.at(-1).receipt.inheritedRequiredEvidence[0].officerId,id);
 });
}
test('older incomplete council cannot approve a peer draft, unrelated turn remains eligible',async t=>{
 const {db,org,decisions}=await consult(t,'daniel','helpful');
 const draft=decisions[0];
 db.db.prepare("UPDATE meeting_turns SET payload=json_set(payload,'$.errors',json(?)) WHERE org_id=?")
  .run(JSON.stringify([{id:'daniel',phase:'response',message:'Missing specialist'}]),org.id);
 assert.throws(()=>db.decide(org.id,draft.artifactId,1,'principal-approved'),/stale/);
 const clean=db.create('Independent company','Other fictional launch').organization;
 const copy={schemaVersion:1,type:'decision',title:draft.title,evidenceStatus:'hypothetical',sources:[],body:draft.body,
  artifactId:draft.artifactId,officerId:draft.officerId,status:'draft',revision:1};
 db.save(clean.id,clean.revision,[copy],library.agents,[]);
 assert.equal(db.decide(clean.id,copy.artifactId,1,'principal-approved').decisions.length,1);
});
