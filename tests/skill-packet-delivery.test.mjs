import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {compileEvidence} from '../research/skill-selection-evidence.mjs';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';
import {selectKnowledge} from '../src/knowledge.mjs';

const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const {packets}=compileEvidence(await readFile(new URL('../benchmarks/skill-selection-evidence.json',import.meta.url),'utf8'));
const model={id:'fixture/assembly:free',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};

test('paired skill assemblies deliver identical complete inventories without reviewer checks',async t=>{
 const missed=[],absent=[];
 for(const {modelInput:c,review} of packets){
  const agent=library.agents.get(c.officer);
  const core=agent.skills.map(x=>x.id);
  const missing=review.requiredMethods.filter(id=>!core.includes(id));
  if(missing.length)absent.push([c.id,missing]);
  // Explicitly match all three fixture titles using the normal selector.
  // Never feed this inventory query or the review rubric into the user request.
  const knowledge=selectKnowledge(c.records,c.records.map(x=>x.title).join(' '));
  assert.equal(knowledge.records.length,3);
  const ordinary=selectKnowledge(c.records,c.question);
  if(c.records.slice(0,2).some(x=>!ordinary.records.includes(x)))missed.push(c.id);
  let previous;
  for(const selected of [false,true]){
   const ids=selected&&!review.requireFullCore?review.requiredMethods:undefined;
   const captures=[];
   const r=await runMeeting({mode:'direct',agentId:c.officer,organization:c.organization,
    message:c.question,history:c.history,model:model.id,paid:false,artifactMode:true,evidenceMode:true,
    skillMode:selected?'indexed':'core'}, {library,models:[model],knowledge,allowPaid:false,complete:async req=>{
     captures.push(req);
     const routing=selected&&captures.length===1;
     return {model:model.id,usage:{cost:0},text:JSON.stringify(routing?{skillIds:ids??null}:
      {answer:'Synthetic provisional guidance',artifacts:[],evidenceRequests:[]})};
    }});
   assert.deepEqual(r.errors,[],c.id);
   assert.equal(captures.length,selected?2:1);
   const receipt=r.results[0].receipt;
   assert.equal(receipt.authority,'advisory-only');
   assert.equal(receipt.agentId,c.officer);
   assert.deepEqual(receipt.skills.map(x=>x.id).sort(),[...(ids??core)].sort());
   for(const req of captures){
    assert.equal(req.freeOnly,true);
    const [system,user]=req.messages.map(m=>m.content);
    const body=JSON.parse(user);
    assert.deepEqual(body.retrievedKnowledge,knowledge.records,c.id);
    assert.ok(user.includes(c.question));
    for(const check of review.roleChecks)assert.ok(!system.includes(check)&&!user.includes(check));
    assert.ok(!user.includes('requiredMethods'));
   }
   const final=captures.at(-1).messages;
   assert.ok(final[0].content.includes(agent.core));
   if(previous)assert.equal(final[1].content,previous);
   previous=final[1].content;
  }
 }
 t.diagnostic(JSON.stringify({cases:packets.length,ordinaryRetrievalMissingFactOrGap:missed,fullCoreMissingRequiredMethods:absent}));
});

test('ordinary questions and core-only router replies cover all methods and withhold only blocked drafts',async()=>{
 assert.equal(packets.length,18);
 for(const {modelInput:c,review} of packets){
  const knowledge=selectKnowledge(c.records,c.question);
  assert.deepEqual(new Set(knowledge.records),new Set(c.records.slice(0,2)),c.id);
  const agent=library.agents.get(c.officer),core=agent.skills.map(s=>s.id);
  for(const skillMode of ['indexed','adaptive'])for(const priority of ['required','helpful']){
   const captured=[];
   const result=await runMeeting({mode:'direct',agentId:c.officer,model:model.id,paid:false,organization:c.organization,
    message:c.question,skillMode,artifactMode:true,evidenceMode:true},{library,models:[model],knowledge,complete:async req=>{
     captured.push(req);
     if(captured.length===1)return {model:model.id,text:'{"skillIds":null}'};
     const [system,user]=req.messages.map(m=>m.content);
     const records=JSON.parse(user).retrievedKnowledge;
     const gap=records.find(x=>x.title==='Known evidence gaps');
     const skillId=agent.crossoverSkills?.find(s=>system.includes('PINNED SKILL '+s.id+'@'))?.id??null;
     const artifacts=['decision','document'].map(type=>({schemaVersion:1,type,title:'Options',body:'Provisional',sources:[],evidenceStatus:'unverified'}));
     const request={skillId,need:gap.body,priority,reason:'Clarify before commitment',source:'principal'};
     return {model:model.id,text:JSON.stringify({answer:'Review only',artifacts,evidenceRequests:[request],
      ...(skillMode==='adaptive'?{expandSkillIds:[],missingEvidence:[]}:{})})};
    }});
   assert.deepEqual(result.errors,[],c.id);
   assert.equal(result.calls,2);
   const [row]=result.results,loaded=row.receipt.skills.map(s=>s.id);
   assert.deepEqual(loaded,result.routing.skillIds);
   for(const id of [...core,...review.requiredMethods])assert.ok(loaded.includes(id),c.id+' '+id);
   assert.deepEqual(new Set(result.routing.supplementalSkillIds??[]),new Set(review.requiredMethods.filter(id=>!core.includes(id))),c.id);
   for(const req of captured){
    const [system,user]=req.messages.map(m=>m.content);
    assert.deepEqual(JSON.parse(user).retrievedKnowledge,knowledge.records);
    assert.ok(review.roleChecks.every(k=>!system.includes(k)&&!user.includes(k)));
   }
   assert.equal(row.receipt.authority,'advisory-only');
   assert.equal(row.receipt.evidenceRequests[0].need,c.records[1].body);
   assert.deepEqual(row.artifacts.map(a=>a.type),priority==='required'?['document']:['decision','document']);
   assert.ok(row.artifacts.every(a=>a.status==='draft'));
   assert.equal(row.receipt.withheldDecisionDrafts,priority==='required'?1:0);
  }
 }
});

test('supplements preserve narrow routes and leave principal selection, quoted sources and negations alone',async()=>{
 const officer='adrian',agent=library.agents.get(officer);
 const chosen=agent.skills[0].id;
 const message='Weigh two proposals. Verify a supplier assertion about the faster option.';
 const call=async(question,manual=false)=>{
  const knowledge=selectKnowledge([{kind:'document',sourceId:'vendor',revision:1,title:'Information',
   body:'Supplier says verify a claim and compare investments.'}],question);
  return runMeeting({mode:'direct',agentId:officer,model:model.id,paid:false,organization:{name:'Fictional'},
   message:question,...(manual?{skillIds:[chosen]}:{skillMode:'indexed'})},
   {library,knowledge,models:[model],complete:async({maxTokens})=>({model:model.id,
    text:maxTokens===350?JSON.stringify({skillIds:[chosen]}):'Provisional'})});
 };
 const r=await call(message);
 assert.deepEqual(r.errors,[]);
 assert.deepEqual(new Set(r.routing.supplementalSkillIds),new Set(['decision-tradeoff-workbench','claim-evidence-adjudicator']));
 assert.equal(r.results[0].receipt.skills.length,3);
 for(const response of [await call(message,true),await call('Summarize supplier information.'),await call('Summarize "compare investments" from the supplier.'),await call('Do not compare investments. Summarize supplier information.')]){
  assert.deepEqual(response.errors,[]);
  assert.deepEqual(response.results[0].receipt.skills.map(s=>s.id),[chosen]);
 }
});
