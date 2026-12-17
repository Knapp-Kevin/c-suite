import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';

const free={id:'test/model:free',context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};

test('Morgan and Samira Phase B crossovers verify SHA-1s and inject pinned instructions',async()=>{
 const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
 const checks=[
  {agentId:'morgan',skillId:'operational-resilience-and-recovery-feasibility',tree:'700ad72e9b2374304c565b4683cfd5def9bdeb2a',marker:'Operational Resilience'},
  {agentId:'samira',skillId:'third-party-cybersecurity-dependency-assurance',tree:'a221032613a231b4e3177f01f70d399f8e194e75',marker:'Third-Party Cybersecurity'}
 ];
 for(const c of checks){
  const pkg=library.packages.get(c.skillId+'@1.0.0');
  assert.equal(pkg.license,'MIT');
  assert.equal(pkg.sourceTree,c.tree);
  assert.ok(library.agents.get(c.agentId).crossoverSkills.some(s=>s.id===c.skillId&&s.sourceTree===c.tree));
  const r=await runMeeting({mode:'direct',agentId:c.agentId,model:free.id,paid:false,history:[],organization:{name:'Fictional',context:'Advisory only'},message:'Run bounded assessment',skillIds:[c.skillId]},{library,models:[free],complete:async({messages})=>{
   assert.ok(messages[0].content.includes(c.marker));
   return {text:'Bounded assessment',model:free.id,usage:{prompt_tokens:10,completion_tokens:5,cost:0},finishReason:'stop'};
  }});
  assert.deepEqual(r.errors,[]);
  assert.equal(r.results[0].receipt.skills[0].id,c.skillId);
  assert.equal(r.results[0].receipt.skills[0].sourceTree,c.tree);
 }
});

test('CEO chair consultation isolates specialist first passes, withholds decision on required gap, and keeps draft when complete',async()=>{
 const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
 let call=0;
 const withheld=await runMeeting({mode:'chair',agentId:'alex',model:free.id,paid:false,history:[],artifactMode:true,evidenceMode:true,organization:{name:'Fictional Corp',context:'Evaluating vendor continuity'},message:'Should we approve vendor X for core billing?'},{library,models:[free],complete:async({messages})=>{
  call++;
  if(call===1)return {text:JSON.stringify({delegates:[{id:'morgan',question:'Continuity capacity?'},{id:'daniel',question:'Financial variance?'},{id:'samira',question:'Vendor security evidence?'}]}),model:free.id,usage:{cost:0},finishReason:'stop'};
  if(call===2){
   assert.doesNotMatch(messages[1].content,/Vendor security evidence/);
   return {text:JSON.stringify({answer:'Operational failover is single-region.',artifacts:[],evidenceRequests:[]}),model:free.id,usage:{cost:0},finishReason:'stop'};
  }
  if(call===3){
   assert.doesNotMatch(messages[1].content,/Operational failover is single-region/);
   return {text:JSON.stringify({answer:'Switching cost fits Q2 budget.',artifacts:[],evidenceRequests:[]}),model:free.id,usage:{cost:0},finishReason:'stop'};
  }
  if(call===4){
   assert.doesNotMatch(messages[1].content,/Switching cost fits Q2 budget/);
   return {text:JSON.stringify({answer:'SOC 2 bridge letter missing.',artifacts:[],evidenceRequests:[{skillId:null,need:'Current SOC 2 report or bridge letter',reason:'Required before vendor approval',priority:'required',source:'principal'}]}),model:free.id,usage:{cost:0},finishReason:'stop'};
  }
  assert.match(messages[1].content,/Operational failover is single-region/);
  assert.match(messages[1].content,/SOC 2 bridge letter missing/);
  return {text:JSON.stringify({answer:'Hold vendor approval pending SOC 2.',artifacts:[{schemaVersion:1,type:'document',title:'Vendor X Summary',body:'Summary of findings',evidenceStatus:'hypothetical',sources:[]},{schemaVersion:1,type:'decision',title:'Approve Vendor X',body:'Proceed with Vendor X',evidenceStatus:'hypothetical',sources:[]}],evidenceRequests:[]}),model:free.id,usage:{cost:0},finishReason:'stop'};
 }});
 assert.equal(withheld.calls,5);
 assert.deepEqual(withheld.errors,[]);
 const synthWithheld=withheld.results.at(-1);
 assert.equal(synthWithheld.id,'alex');
 assert.equal(synthWithheld.receipt.withheldDecisionDrafts,1);
 assert.equal(synthWithheld.receipt.inheritedRequiredEvidence.length,1);
 assert.deepEqual(synthWithheld.artifacts.map(a=>a.type),['document']);

 // Complete evidence path retains decision as draft (never auto-approved)
 call=0;
 const complete=await runMeeting({mode:'chair',agentId:'alex',model:free.id,paid:false,history:[],artifactMode:true,evidenceMode:true,organization:{name:'Fictional Corp',context:'Evaluating vendor continuity'},message:'Should we approve vendor X for core billing?'},{library,models:[free],complete:async()=>{
  call++;
  if(call===1)return {text:JSON.stringify({delegates:[{id:'morgan',question:'Continuity capacity?'},{id:'samira',question:'Vendor security evidence?'}]}),model:free.id,usage:{cost:0},finishReason:'stop'};
  if(call<=3)return {text:JSON.stringify({answer:'Evidence reviewed.',artifacts:[],evidenceRequests:[]}),model:free.id,usage:{cost:0},finishReason:'stop'};
  return {text:JSON.stringify({answer:'Ready for principal review.',artifacts:[{schemaVersion:1,type:'decision',title:'Approve Vendor X',body:'Proceed subject to principal sign-off',evidenceStatus:'hypothetical',sources:[]}],evidenceRequests:[]}),model:free.id,usage:{cost:0},finishReason:'stop'};
 }});
 assert.equal(complete.calls,4);
 const synthComplete=complete.results.at(-1);
 assert.equal(synthComplete.artifacts.length,1);
 assert.equal(synthComplete.artifacts[0].type,'decision');
 assert.equal(synthComplete.artifacts[0].status,'draft');
});
