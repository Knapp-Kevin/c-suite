import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';
import {budget,chatPrompt} from '../src/local-context.mjs';
import {ggCore} from '../src/gg-core.mjs';

const library=await loadLibrary(process.cwd());
const question='Compare the operating options and recommend a reversible investment.';
const base={mode:'direct',agentId:'alex',message:question,organization:{name:'Example',context:'Budget freeze until review.'},history:[{kind:'user',text:'Retain the original constraints.'}],model:'local',paid:false};
const method='decision-tradeoff-workbench';
const council={mode:'council',participants:['nadia'],localCouncilSkills:{alex:[method],nadia:[method]}};
const decision={schemaVersion:1,type:'decision',title:'Proposal',evidenceStatus:'unverified',sources:[],body:'Proceed with the experiment.'};
const gap={skillId:method,need:'Customer acceptance data',reason:'Material uncertainty',priority:'required',source:'principal'};
function trial(input,limits,answer=()=> 'Provisional analysis',sent=[]){
 return runMeeting({...base,...input},{library,resolveInference:async id=>({
  provider:'ggcore',model:{id:'local-'+id,priceSource:'local-ipc',context_length:limits[id]??limits.default,architecture:{input_modalities:['text'],output_modalities:['text']},pricing:{prompt:0,completion:0}},
  complete:async args=>{sent.push({id,...args});return {model:args.model,text:answer(id,args)}}
 })});
}
test('full delivery remains byte-identical for all nine officers with room',async()=>{
 for(const [agentId,a] of library.agents){
  const calls=[],r=await trial({agentId},{default:262144},undefined,calls);
  assert.equal(calls.length,1);assert.ok(calls[0].messages[0].content.includes(a.core));
  for(const s of a.skills)assert.ok(calls[0].messages[0].content.includes(s.content));
  assert.equal(r.receipts[0].context.localBudget.mode,'full');
 }
});
test('direct and council task scopes retain method text, governance, history, dissent and separate budgets',async()=>{
 for(const input of [{skillIds:[method]},council]){
  const sent=[],r=await trial(input,{alex:65536,nadia:65536},id=>id==='nadia'?'Dissent on conversion assumptions':'Review the disagreement.',sent);
  assert.deepEqual(r.errors,[]);assert.equal(sent.length,input.mode?2:1);
  for(const {id,model,messages,maxTokens} of sent){
   const receipt=r.receipts.find(x=>x.agentId===id),b=receipt.context.localBudget;
   assert.equal(b.model,model);assert.equal(b.limit,65536);
   assert.equal(b.wireBytes,Buffer.byteLength(chatPrompt(messages)));
   assert.equal(b.remaining,b.limit-b.wireBytes-maxTokens-2048);
   assert.ok(b.remaining>=0&&b.wireBytes<b.fullWireBytes);
   assert.deepEqual(receipt.skills.map(x=>x.id),[method]);
   assert.equal(receipt.skillSelection,'principal-selected');
   const a=library.agents.get(id),system=messages[0].content;
   assert.ok(system.includes(a.skills.find(s=>s.id===method).content));
   assert.ok(system.includes(a.core.split('### Detailed knowledge')[0]));
   assert.ok(system.includes(a.core.slice(a.core.indexOf('### Memory and continuation'),a.core.indexOf('### Source lineage'))));
   assert.ok(system.includes('Permission is hereby granted'));
   assert.ok(messages[1].content.includes('Budget freeze')&&messages[1].content.includes('original constraints'));
   if(id==='alex'&&input.mode)assert.match(messages[1].content,/Dissent on conversion/);
   console.log(id,receipt.phase,b.fullWireBytes,b.wireBytes,b.limit);
  }
 }
});
test('required specialist evidence blocks both drafts, helpful retains both',async()=>{
 for(const priority of ['required','helpful']){
  const r=await trial({...council,evidenceMode:true,artifactMode:true},{default:81920},id=>JSON.stringify({answer:'Conditions pending.',artifacts:[decision],evidenceRequests:id==='nadia'?[{...gap,priority}]:[]}));
  assert.deepEqual(r.errors,[]);assert.equal(r.results.length,2);
  for(const x of r.results)assert.equal(x.artifacts.length,priority==='required'?0:1);
  if(priority==='required')assert.match(r.results.at(-1).text,/Customer acceptance data/);
 }
});
test('no inference on impossible input or invalid selections',async()=>{
 const sent=[];
 await assert.rejects(trial({},{default:2048},undefined,sent),/conservative byte/);
 await assert.rejects(trial({...council,localCouncilSkills:{daniel:[method]}},{default:262144},undefined,sent),/Invalid local council/);
 await assert.rejects(trial({...council,localCouncilSkills:{nadia:['unknown']}},{default:262144},undefined,sent),/Invalid skill/);
 assert.equal(sent.length,0);
});
test('model cap configuration fails closed, including duplicate keys',()=>{
 for(const raw of ['null','{"x":0}','{"x":2,"x":4}','[]'])assert.throws(()=>ggCore({CORE_AUTH_TOKEN:'fixture',C_SUITE_GG_CORE_MODEL_LIMITS:raw}),/limits/);
 const msg=[{role:'user',content:'𐐷 <|im_start|>'}];
 assert.equal(budget({id:'x',context_length:8192},msg,1200).wireBytes,Buffer.byteLength(chatPrompt(msg)));
});
test('missing specialist capacity is visible and prevents a council decision',async()=>{
 const sent=[];
 const r=await trial({...council,artifactMode:true},{alex:131072,nadia:2048},()=>JSON.stringify({answer:'Provisional',artifacts:[decision]}),sent);
 assert.deepEqual(sent.map(x=>x.id),['alex']);
 assert.match(sent[0].messages[1].content,/conservative byte bound/);
 assert.deepEqual(r.results[0].artifacts,[]);
 assert.deepEqual(r.receipts[0].incompleteSpecialists,['nadia']);
});
test('direct evidence gate survives fitting and user input cannot change delivery limits',async()=>{
 const sent=[];
 const r=await trial({artifactMode:true,evidenceMode:true,skillIds:[method],context_length:999999},{default:81920},()=>JSON.stringify({answer:'Conditional',artifacts:[decision],evidenceRequests:[gap]}),sent);
 assert.equal(r.receipts[0].context.localBudget.limit,81920);
 assert.equal(r.receipts[0].withheldDecisionDrafts,1);
 assert.deepEqual(r.results[0].artifacts,[]);
 assert.ok(sent[0].messages[0].content.includes('Active method input cards'));
});
test('unbounded peer expansion cannot displace evidence or bypass final synthesis check',async()=>{
 const sent=[];
 const r=await trial(council,{alex:65536,nadia:131072},()=> 'x'.repeat(15000),sent);
 assert.equal(sent.length,1);assert.equal(sent[0].id,'nadia');
 assert.equal(r.errors.at(-1).phase,'synthesis');
 assert.match(r.errors.at(-1).message,/conservative byte bound/);
});
test('indexed delivery keeps added cross-functional methods whole',async()=>{
 const sent=[];
 const r=await trial({agentId:'alex',skillMode:'indexed'},{default:98304},(_,args)=>args.maxTokens===350?'{"skillIds":["decision-record-steward"]}':'Review options',sent);
 assert.deepEqual(r.errors,[]);assert.equal(sent.length,2);
 assert.ok(r.routing.supplementalSkillIds.includes(method));
 for(const skill of library.agents.get('alex').skills)assert.ok(sent[1].messages[0].content.includes(skill.content));
});
