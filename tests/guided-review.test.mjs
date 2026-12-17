import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {WorkspaceStore} from '../src/workspace-store.mjs';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';
const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const model={id:'fixture:free',context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
test('pinned strategy and supplier council drafts retain exact source revision, separate replies and organization isolation',async()=>{
 const db=new WorkspaceStore(':memory:');try{
  const a=db.create('Fictional A','Fictional operating context').organization,b=db.create('Fictional B','Other context').organization;
  const first=db.addKnowledge(a.id,1,'Customer and continuity evidence','Fictional evidence A: onboarding issue and service gap.').knowledge[0];
  const other=db.addKnowledge(b.id,1,'Foreign source','Fictional evidence B').knowledge[0];
  db.addKnowledge(a.id,1,'Highly relevant distractor','Roadmap supplier continuity roadmap supplier continuity');
  const ref={kind:'document',sourceId:first.id,revision:first.revision};
  const packet=db.retrievePinned(a.id,1,ref);assert.equal(packet.algorithm,'pinned-v1');assert.equal(packet.records.length,1);assert.equal(packet.records[0].body,first.body);assert.equal(packet.records[0].evidenceStatus,'principal-supplied-unverified');
  assert.throws(()=>db.retrievePinned(b.id,1,ref),/missing, revoked or changed/);
  assert.throws(()=>db.retrievePinned(a.id,1,{...ref,sourceId:other.id}),/missing, revoked or changed/);
  assert.throws(()=>db.retrievePinned(a.id,1,{...ref,revision:2}),/missing, revoked or changed/);
  for(const invalid of [null,{...ref,kind:'decision'},{...ref,body:'forged'},{...ref,revision:'1'}])assert.throws(()=>db.retrievePinned(a.id,1,invalid));
  const saved=[];
  for(const [kind,participants] of [['strategy',['nadia']],['supplier',['adrian','samira','morgan']]]){
   const text='Fictional '+kind+' advisory brief; hold on unknowns; exact selected source '+first.id;
   const seen=[];const result=await runMeeting({mode:'council',agentId:'alex',participants,organization:{name:a.name,context:a.context},message:text,model:model.id,paid:false,artifactMode:true,history:[]},{library,models:[model],knowledge:packet,complete:async ({messages})=>{
    const role=participants[seen.length]??'alex',user=JSON.parse(messages[1].content);
    seen.push({role,user});
    const response='fictional '+role+' response';
    return {text:JSON.stringify({answer:response,artifacts:role==='alex'?[{schemaVersion:1,type:'document',title:kind+' brief',body:'Fictional HOLD recommendation',sources:[first.id+' revision 1'],evidenceStatus:'user-supplied'}]:[]})};
   }});
   assert.deepEqual(result.errors,[]);assert.equal(result.calls,participants.length+1);
   assert.deepEqual(result.knowledge.refs,[ref]);assert.equal(result.knowledge.algorithm,'pinned-v1');
   for(const {user} of seen){assert.deepEqual(user.retrievedKnowledge,packet.records);assert.equal(user.knowledgeCoverage.selection,'explicit single document; other sources not searched');assert.doesNotMatch(JSON.stringify(user),/Fictional evidence B|Highly relevant distractor/)}
   for(const role of participants)assert.ok(seen.at(-1).user.peerReturns.some(x=>x.text==='fictional '+role+' response'));
   const context=db.meetingContext(a.id,1,null,0);const records=db.save(a.id,1,result.results.flatMap(x=>x.artifacts??[]),library.agents,packet.records,{context,message:text,result});
   assert.equal(records.length,1);assert.equal(records[0].officerId,'alex');assert.equal(records[0].status,'draft');assert.deepEqual(records[0].sourceRefs,[ref]);assert.equal(db.meetingHistory(a.id,context.meetingId).turns[0].knowledge.algorithm,'pinned-v1');saved.push({context,artifact:records[0]});
  }
  assert.equal(db.open(b.id).artifacts.length,0);assert.equal(db.open(a.id).artifacts.length,2);
  db.reviseKnowledge(a.id,1,first.id,1,first.title,'Fictional revised evidence');
  assert.throws(()=>db.retrievePinned(a.id,1,ref),/missing, revoked or changed/);
  for(const {context,artifact} of saved){assert.deepEqual(db.open(a.id).artifacts.find(x=>x.artifactId===artifact.artifactId).sourceRefs,[ref]);assert.throws(()=>db.meetingContext(a.id,1,context.meetingId,1),/knowledge changed|evidence changed/)}
  const newRef={...ref,revision:2};assert.equal(db.retrievePinned(a.id,1,newRef).records[0].body,'Fictional revised evidence');db.revokeKnowledge(a.id,first.id,2);assert.throws(()=>db.retrievePinned(a.id,1,newRef),/missing, revoked or changed/);
 }finally{db.close()}
});
