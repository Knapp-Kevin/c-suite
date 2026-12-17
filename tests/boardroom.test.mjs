import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary,preference,preferenceSet,validateTrial} from '../src/library.mjs';
import {runMeeting,isFree,parsePlan,messages} from '../src/meeting.mjs';
import {openRouter} from '../src/openrouter.mjs';
import {createContextBroker} from '../src/context-broker.mjs';
import {selectKnowledge} from '../src/knowledge.mjs';
const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const free={id:'test/model:free',context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const input={mode:'direct',agentId:'elena',model:free.id,paid:false,organization:{name:'Example Company',context:'Fictional business'},message:'Help with a strategy',history:[]};
const invoke=(i,complete,extra={})=>runMeeting(i,{library,models:[free],complete,...extra});
test('nine full cores, complete pinned package, no company assignment',()=>{assert.equal(library.agents.size,9);for(const a of library.agents.values()){assert.ok(a.core.length>10000);assert.match(a.core,/^BEGIN AGENT CONFIGURATION/);assert.doesNotMatch(a.core,/Qortara|MythologIQ Labs/i)}assert.equal(library.packages.size,17);assert.ok([...library.agents.values()].every(a=>a.skills.length>=1))});
test('direct message executes only selected officer',async()=>{let n=0;const r=await invoke(input,async x=>{n++;assert.match(x.messages[0].content,/You are Elena Brooks/);assert.equal(x.freeOnly,true);return {text:'Marketing recommendation'}});assert.equal(n,1);assert.equal(r.results[0].id,'elena')});
test('chair uses bounded separate contexts and actual returns',async()=>{let calls=[];const r=await invoke({...input,mode:'chair'},async x=>{calls.push(x);if(calls.length===1)return {text:JSON.stringify({delegates:[{id:'marcus',question:'Buyer?'},{id:'daniel',question:'Costs?'}]})};if(calls.length===2)return {text:'revenue evidence unavailable'};if(calls.length===3){assert.doesNotMatch(x.messages[1].content,/revenue evidence unavailable/);return {text:'cost evidence unavailable'}}assert.match(x.messages[1].content,/revenue evidence unavailable/);assert.match(x.messages[1].content,/cost evidence unavailable/);return {text:'synthesis'}});assert.equal(r.calls,4);assert.deepEqual(r.results.map(x=>x.id),['marcus','daniel','alex'])});
test('invalid CEO plan does not invoke specialists',async()=>{const r=await invoke({...input,mode:'chair'},async()=>({text:'{"delegates":[{"id":"alex","question":"recurse"}]}'}));assert.equal(r.calls,1);assert.equal(r.errors.length,1);assert.equal(r.results.length,0)});
test('over-limit and repeated delegates rejected',()=>{assert.throws(()=>parsePlan(JSON.stringify({delegates:Array(5).fill({id:'marcus',question:'x'})}),library));assert.throws(()=>parsePlan(JSON.stringify({delegates:Array(2).fill({id:'marcus',question:'x'})}),library))});
test('failed specialist remains visible to CEO',async()=>{let n=0;const r=await invoke({...input,mode:'council',participants:['marcus','daniel']},async x=>{n++;if(n===1)throw Error('failure');if(n===3)assert.match(x.messages[1].content,/Officer inference failed/);return {text:'answer'}});assert.equal(r.calls,3);assert.equal(r.errors[0].id,'marcus');assert.deepEqual(r.results.map(x=>x.id),['daniel','alex'])});
test('free policy rejects paid or unknown pricing',async()=>{assert.equal(isFree(free),true);assert.equal(isFree({...free,pricing:{prompt:'0',completion:'0.1'}}),false);assert.equal(isFree({...free,pricing:{prompt:'0'}}),false);await assert.rejects(invoke({...input,paid:true},async()=>({text:'no'})),/Paid/);await assert.rejects(invoke({...input,model:'unknown'},async()=>({text:'no'})),/disallowed/)});
test('full context insufficient fails before inference',async()=>{let n=0;await assert.rejects(invoke(input,async()=>{n++},{models:[{...free,context_length:10000}]}),/context too small/);assert.equal(n,0)});
test('local preference is pinned and cannot change obligations',()=>{const a=library.agents.get('alex'),s=a.skills.find(s=>s.id==='decision-record-steward'),p={schema_version:1,skill_id:s.id,base_skill_version:s.version,base_package_tree_sha1:s.sourceTree,scope:'user-local',preferences:{'revisit-view-order':'upcoming-first'}};assert.equal(preference(a,p).persistence,'NOT_SAVED');assert.throws(()=>preference(a,{...p,base_package_tree_sha1:'0'.repeat(40)}));assert.throws(()=>preference(a,{...p,preferences:{authority:'approve'}}));assert.throws(()=>preference(a,{...p,scope:'organization-local'}))});
test('canonical and preference trials cannot be conflated',()=>{const t={lane:'canonical',state:'NOT_RUN',caseId:'case',model:'fixture',harnessVersion:'0.1.0',criteria:['truth'],baseline:{tree:'a'.repeat(40),preferenceDigest:'neutral'},candidate:{tree:'b'.repeat(40),preferenceDigest:'neutral'}};assert.equal(validateTrial(t),t);assert.throws(()=>validateTrial({...t,candidate:{...t.candidate,preferenceDigest:'changed'}}));assert.throws(()=>validateTrial({...t,state:'OBSERVED'}));assert.equal(validateTrial({...t,lane:'preference',candidate:{tree:t.baseline.tree,preferenceDigest:'changed'}}).lane,'preference')});
test('provider request uses explicit model, zero-price caps and no tools',async()=>{const p=openRouter('fixture-key',async(url,init)=>{const b=JSON.parse(init.body);assert.equal(b.model,free.id);assert.deepEqual(b.provider.max_price,{prompt:0,completion:0,request:0,image:0});assert.equal(b.provider.allow_fallbacks,false);assert.equal(b.provider.data_collection,'deny');assert.equal(b.tools,undefined);assert.equal(b.models,undefined);return new Response(JSON.stringify({model:free.id,choices:[{finish_reason:'stop',message:{content:'reply'}}],usage:{cost:0}}))});assert.equal((await p.complete({model:free.id,messages:[],maxTokens:100,freeOnly:true})).text,'reply')});

test('external adaptation and preference layers stay separate',()=>{const a=library.agents.get('elena'),s=a.skills.find(s=>s.id==='gtm-positioning-advisor'),n=a.skills.find(s=>s.id==='evidence-narrative-composer');assert.ok(s&&n);assert.match(s.content,/No fixed duration/);assert.doesNotMatch(s.content,/Words that convert:/);const make=(p,k,v)=>({schema_version:1,skill_id:p.id,base_skill_version:p.version,base_package_tree_sha1:p.sourceTree,scope:'user-local',preferences:{[k]:v}});const overlays=[make(s,'positioning-view','alternative-first'),make(n,'ledger-layout','list')];assert.equal(preferenceSet(a,overlays).length,2);assert.throws(()=>preferenceSet(a,[overlays[0],overlays[0]]));assert.throws(()=>preferenceSet(a,[make(s,'threshold','20%')]));});
test('strict JSON rejects duplicate preference fields and plan members',async()=>{const {strictJson}=await import('../src/strict-json.mjs');assert.throws(()=>strictJson('{"a":1,"\\u0061":2}'),/Duplicate/);assert.deepEqual(strictJson('{"a":[1,true,null,{"b":"x"}]}'),{a:[1,true,null,{b:'x'}]});assert.throws(()=>parsePlan('{"delegates":[],"delegates":[]}',library));});

test('executive mandates route work products and retain missing assignments in synthesis',async()=>{
 const {EXECUTIVE_MANDATES}=await import('../src/meeting.mjs');
 assert.deepEqual(Object.keys(EXECUTIVE_MANDATES).sort(),[...library.agents.keys()].sort());
 const req={...input,mode:'chair'};let calls=[];
 const r=await invoke(req,async x=>{
  calls.push(x);
  const task=JSON.parse(x.messages[1].content);
  if(calls.length===1){
   assert.match(x.messages[0].content,/marcus: Revenue strategy/);
   assert.match(x.messages[0].content,/daniel: Financial strategy/);
   assert.match(x.messages[0].content,/strongest relevant counterargument/);
   assert.match(x.messages[0].content,/concrete decision input or work product/);
   return {text:JSON.stringify({delegates:[{id:'elena',question:'Draft positioning'},{id:'daniel',question:'Estimate runway'}]})};
  }
  if(calls.length===2){
   assert.match(x.messages[0].content,/EXECUTIVE MANDATE: Marketing strategy/);
   assert.match(x.messages[0].content,/Actual proposed positioning/);
   assert.equal(task.task,'Draft positioning');assert.deepEqual(task.peerReturns,[]);
   return {text:'Proposed positioning'};
  }
  if(calls.length===3){
   assert.match(x.messages[0].content,/EXECUTIVE MANDATE: Financial strategy/);
   assert.deepEqual(task.peerReturns,[]);
   throw Error('fixture unavailable');
  }
  assert.deepEqual(task.peerReturns,[{id:'elena',question:'Draft positioning',text:'Proposed positioning'},{id:'daniel',question:'Estimate runway',error:'Officer inference failed'}]);
  assert.match(x.messages[0].content,/what evidence would change the recommendation/);
  assert.match(x.messages[0].content,/Do not count missing or partial answers as consensus/);
  return {text:'Decision brief with missing runway evidence'};
 });
 assert.equal(r.calls,4);assert.equal(r.results[0].assignment,'Draft positioning');assert.equal(r.errors[0].id,'daniel');
});

test('expanded skill stacks preserve role and preference boundaries',()=>{
 const expected={marcus:'sandler-conversation-strategist',samira:'claim-evidence-adjudicator',nadia:'first-run-experience-validator'};
 for(const [id,skill] of Object.entries(expected)){const a=library.agents.get(id),s=a.skills.find(x=>x.id===skill);assert.ok(s);assert.equal(s.executable,false);assert.ok(s.content.length>10000);if(id!=='samira')assert.deepEqual(s.preferenceOptions,{});else assert.deepEqual(s.preferenceOptions['ledger-order'],['claim-order','load-bearing-first']);}
 assert.match(messages(library.agents.get('marcus'),{prefs:{},organization:{},history:[],message:'test'},'test','response')[0].content,/CANONICAL_CANDIDATE/);
});

test('large unrelated specialist cannot block chair planning; selected oversized call fails closed',async()=>{
 const constrained={...free,context_length:120000};let n=0;
 const r=await runMeeting({...input,mode:'chair'},{library,models:[constrained],complete:async x=>{
  n++;if(n===1)return {text:JSON.stringify({delegates:[{id:'marcus',question:'Revenue plan'},{id:'daniel',question:'Runway'}]})};
  if(n===2)return {text:'Runway unknown'};
  const peers=JSON.parse(x.messages[1].content).peerReturns;assert.ok(peers.some(p=>p.id==='marcus'&&p.question==='Revenue plan'&&/context too small/.test(p.error)));return {text:'Decision brief with explicit gap'};
 }});
 assert.equal(n,3);assert.equal(r.calls,3);assert.equal(r.errors[0].id,'marcus');assert.deepEqual(r.results.map(x=>x.id),['daniel','alex']);
});

test('explicit method selection preserves full persona, scoped preference and actual receipt',async()=>{
 const a=library.agents.get('elena'),chosen=a.skills[0],excluded=a.skills[1];
 const r=await invoke({...input,skillIds:[chosen.id]},async x=>{
  assert.ok(x.messages[0].content.includes(a.core));
  assert.ok(x.messages[0].content.includes(chosen.content));
  assert.ok(!x.messages[0].content.includes('PINNED SKILL '+excluded.id+'@'));
  return {text:'draft'};
 });
 assert.equal(r.calls,1);assert.deepEqual(r.receipts[0].skills.map(s=>s.id),[chosen.id]);assert.deepEqual(r.receipts[0].availableSkills,[...a.skills,...a.crossoverSkills].map(s=>s.id));assert.equal(r.receipts[0].skillSelection,'principal-selected');assert.ok(r.receipts[0].promptBytes>0);
 for(const ids of [[],[chosen.id,chosen.id],['foreign-skill'],null])await assert.rejects(invoke({...input,skillIds:ids},async()=>{throw Error('must not call')}),/Invalid skill selection/);
 await assert.rejects(invoke({...input,mode:'chair',skillIds:[chosen.id]},async()=>{throw Error('must not call')}),/direct-only/);
});
test('CEO narrowed assignment validates role-local methods and retains full default otherwise',async()=>{
 const a=library.agents.get('marcus'),chosen=a.skills[0],excluded=a.skills[1];let calls=0;
 const r=await invoke({...input,mode:'chair'},async x=>{
  calls++;
  if(calls===1){assert.match(x.messages[0].content,/available skills:/);return {text:JSON.stringify({delegates:[{id:'marcus',question:'Qualify opportunity',skillIds:[chosen.id]}]})}}
  if(calls===2){assert.ok(x.messages[0].content.includes(chosen.content));assert.ok(!x.messages[0].content.includes('PINNED SKILL '+excluded.id+'@'));return {text:'Evidence missing'}}
  return {text:'Decision brief'};
 });
 assert.equal(r.calls,3);assert.equal(r.results[0].receipt.skillSelection,'ceo-selected');assert.deepEqual(r.results[0].receipt.skills.map(s=>s.id),[chosen.id]);assert.equal(r.results[1].receipt.skillSelection,'full-stack');
 assert.throws(()=>parsePlan(JSON.stringify({delegates:[{id:'marcus',question:'x',skillIds:['claim-evidence-adjudicator']}]}),library),/Invalid CEO skill selection/);
});

test('excluded preferences never enter a narrowed prompt or its applied preference receipt',async()=>{
 const {sha256}=await import('../src/library.mjs');
 const a=library.agents.get('elena'),selected=a.skills.find(s=>s.id==='evidence-narrative-composer'),excluded=a.skills.find(s=>s.id==='gtm-positioning-advisor');
 const overlay={schema_version:1,skill_id:excluded.id,base_skill_version:excluded.version,base_package_tree_sha1:excluded.sourceTree,scope:'user-local',preferences:{'positioning-view':'alternative-first'}};
 const narrowed=await invoke({...input,skillIds:[selected.id],preferences:{elena:[overlay]}},async x=>{
  assert.match(x.messages[0].content,/RUN-LOCAL PREFERENCE \[\]/);
  return {text:'narrow'};
 });
 assert.equal(narrowed.receipts[0].preferenceDigest,sha256('[]'));
 const full=await invoke({...input,preferences:{elena:[overlay]}},async x=>{
  assert.match(x.messages[0].content,/RUN-LOCAL PREFERENCE .*alternative-first/);
  return {text:'full'};
 });
 assert.notEqual(full.receipts[0].preferenceDigest,narrowed.receipts[0].preferenceDigest);
 assert.ok(full.receipts[0].promptBytes>narrowed.receipts[0].promptBytes);
});

test('crossover index is pinned for all nine officers and default does not load it',async()=>{
 for(const a of library.agents.values()){assert.ok(a.crossoverSkills.length>=3);assert.equal(new Set([...a.skills,...a.crossoverSkills].map(s=>s.id)).size,a.skills.length+a.crossoverSkills.length)}
 const a=library.agents.get('daniel'),cross=a.crossoverSkills.find(s=>s.id==='meddpicc-opportunity-assurance');
 const r=await invoke({...input,agentId:'daniel'},async x=>{assert.ok(!x.messages[0].content.includes('PINNED SKILL '+cross.id+'@'));return {text:'core'}});
 assert.deepEqual(r.receipts[0].crossoverSkills,[]);
 const q=await invoke({...input,agentId:'daniel',skillIds:[a.skills[0].id,cross.id]},async x=>{assert.ok(x.messages[0].content.includes(cross.content));assert.ok(x.messages[0].content.includes(a.core));return {text:'cross'}});
 assert.deepEqual(q.receipts[0].crossoverSkills,[cross.id]);assert.equal(q.receipts[0].skills.length,2);
});
test('indexed direct route uses metadata only, then complete selected methods, bounded calls and fail-closed selection',async()=>{
 const a=library.agents.get('daniel'),cross=a.crossoverSkills.find(s=>s.id==='meddpicc-opportunity-assurance');let calls=0;
 const request={...input,agentId:'daniel',skillMode:'indexed'};
 const r=await invoke(request,async x=>{
  calls++;assert.equal(x.freeOnly,true);
  if(calls===1){assert.match(x.messages[0].content,/Index:/);assert.ok(!x.messages[0].content.includes(a.core));assert.ok(!x.messages[0].content.includes(cross.content));return {text:JSON.stringify({skillIds:[a.skills[0].id,cross.id]})}}
  assert.ok(x.messages[0].content.includes(a.core));assert.ok(x.messages[0].content.includes(cross.content));return {text:'qualified revenue assumption'};
 });
 assert.equal(r.calls,2);assert.equal(r.routing.status,'SELECTED');assert.deepEqual(r.receipts[0].crossoverSkills,[cross.id]);assert.equal(r.receipts[0].skillSelection,'indexed-selected');
 const bad=await invoke(request,async()=>({text:'{"skillIds":["unindexed"]}'}));assert.equal(bad.calls,1);assert.equal(bad.results.length,0);assert.equal(bad.errors[0].phase,'skill-route');
 const neutral=await invoke(request,async x=>x.maxTokens===350?{text:'{"skillIds":null}'}:{text:'core'});
 assert.equal(neutral.calls,2);assert.equal(neutral.receipts[0].skillSelection,'indexed-core');assert.deepEqual(neutral.receipts[0].crossoverSkills,[]);
});
test('CEO may request a pinned crossover but cannot activate an unindexed method',()=>{
 const plan=parsePlan(JSON.stringify({delegates:[{id:'daniel',question:'Challenge revenue forecast',skillIds:['meddpicc-opportunity-assurance']}]}),library);
 assert.deepEqual(plan[0].skillIds,['meddpicc-opportunity-assurance']);
 assert.throws(()=>parsePlan(JSON.stringify({delegates:[{id:'daniel',question:'x',skillIds:['sandler-conversation-strategist']}]}),library),/Invalid CEO skill selection/);
});

test('adaptive context expands once, retains full persona and marks evidence gaps',async()=>{
 const a=library.agents.get('daniel'),core=a.skills[0],cross=a.crossoverSkills.find(s=>s.id==='meddpicc-opportunity-assurance');let n=0;
 const req={...input,agentId:'daniel',skillMode:'adaptive'};
 const r=await invoke(req,async x=>{
  n++;assert.equal(x.freeOnly,true);
  if(n===1){assert.ok(!x.messages[0].content.includes(a.core));return {text:JSON.stringify({skillIds:[core.id]})}}
  assert.ok(x.messages[0].content.includes(a.core));assert.ok(x.messages[0].content.includes(core.content));
  if(n===2){assert.ok(!x.messages[0].content.includes('PINNED SKILL '+cross.id+'@'));return {text:JSON.stringify({answer:'',expandSkillIds:[cross.id],missingEvidence:['Opening balance not supplied']})}}
  assert.ok(x.messages[0].content.includes(cross.content));assert.match(x.messages[1].content,/Opening balance not supplied/);return {text:JSON.stringify({answer:'Provisional financial view',expandSkillIds:[],missingEvidence:['Actual signed revenue commitments']})};
 });
 assert.equal(r.calls,3);assert.equal(r.results.length,1);assert.equal(r.results[0].text,'Provisional financial view');assert.deepEqual(r.results[0].missingEvidence,['Opening balance not supplied','Actual signed revenue commitments']);assert.deepEqual(r.results[0].receipt.missingEvidence,r.results[0].missingEvidence);assert.equal(r.receipts[0].adaptiveStatus,'EXPANSION_REQUESTED');assert.equal(r.receipts[1].adaptiveStatus,'ANSWER');assert.deepEqual(r.routing.expansionRequested,[cross.id]);
});
test('adaptive context contracts on narrow work and rejects repeated or unauthorized expansion',async()=>{
 const a=library.agents.get('elena'),core=a.skills[0],cross=a.crossoverSkills[0],req={...input,skillMode:'adaptive'};
 const route=JSON.stringify({skillIds:[core.id]});
 const answer=JSON.stringify({answer:'Narrow result',expandSkillIds:[],missingEvidence:[]});
 const narrow=await invoke(req,async x=>({text:x.maxTokens===350?route:answer}));
 assert.equal(narrow.calls,2);assert.equal(narrow.results.length,1);assert.equal(narrow.receipts[0].skills.length,1);
 for(const ids of [[core.id],['not-indexed']]){
  const bad=await invoke(req,async x=>({text:x.maxTokens===350?route:JSON.stringify({answer:'',expandSkillIds:ids,missingEvidence:[]})}));
  assert.equal(bad.calls,2);assert.equal(bad.results.length,0);assert.match(bad.errors[0].message,/Invalid adaptive expansion/);
 }
 let n=0;const repeated=await invoke(req,async()=>({text:++n===1?route:JSON.stringify({answer:'',expandSkillIds:[cross.id],missingEvidence:[]})}));
 assert.equal(repeated.calls,3);assert.equal(repeated.results.length,0);assert.match(repeated.errors[0].message,/Invalid adaptive expansion/);
});

test('opt-in artifact response binds officer and draft authority and rejects invalid artifacts',async()=>{
 const p={schemaVersion:1,type:'chart',title:'Cash',evidenceStatus:'hypothetical',sources:[],chartType:'line',unit:'USD',data:[{label:'Jan',value:0},{label:'Feb',value:null},{label:'Mar',value:10}]};
 const r=await invoke({...input,artifactMode:true},async x=>{assert.match(x.messages[0].content,/artifacts/);return {text:JSON.stringify({answer:'Example',artifacts:[p]})}});
 assert.equal(r.results[0].text,'Example');assert.equal(r.results[0].artifacts[0].status,'draft');assert.equal(r.results[0].artifacts[0].officerId,'elena');assert.ok(r.results[0].artifacts[0].artifactId);assert.deepEqual(r.results[0].artifacts[0].data,p.data);
 const q=await invoke({...input,artifactMode:true},async()=>({text:JSON.stringify({answer:'Example',artifacts:[{...p,status:'approved'}]})}));assert.equal(q.results.length,0);assert.match(q.errors[0].message,/Invalid artifact proposal/);
});

test('adaptive artifact mode retains initial evidence gaps and validates final draft',async()=>{
 const a=library.agents.get('daniel'),core=a.skills[0],cross=a.crossoverSkills.find(s=>s.id==='meddpicc-opportunity-assurance');
 const p={schemaVersion:1,type:'decision',title:'Provisional forecast decision',body:'Do not commit without receipts',evidenceStatus:'unverified',sources:[]};
 let n=0;const r=await invoke({...input,agentId:'daniel',skillMode:'adaptive',artifactMode:true},async x=>{
  n++;if(n===1)return {text:JSON.stringify({skillIds:[core.id]})};
  if(n===2)return {text:JSON.stringify({answer:'',expandSkillIds:[cross.id],missingEvidence:['Actual receipts unavailable'],artifacts:[]})};
  assert.match(x.messages[1].content,/Actual receipts unavailable/);
  return {text:JSON.stringify({answer:'Provisional only',expandSkillIds:[],missingEvidence:[],artifacts:[p]})};
 });
 assert.equal(r.calls,3);assert.equal(r.results.length,1);assert.deepEqual(r.results[0].missingEvidence,['Actual receipts unavailable']);assert.equal(r.results[0].artifacts[0].status,'draft');assert.equal(r.results[0].artifacts[0].officerId,'daniel');assert.equal(r.results[0].artifacts[0].body,p.body);
});

test('observable phases reflect actual calls and errors',async()=>{
 const phases=[];let n=0;
 const r=await invoke({...input,mode:'chair'},async()=>{n++;if(n===1)return {text:JSON.stringify({delegates:[{id:'marcus',question:'Buyer?'},{id:'daniel',question:'Costs?'}]})};if(n===2)throw Error('provider unavailable');return {text:'response'}},{onProgress:(type,p)=>phases.push([type,p.officerId,p.phase])});
 assert.equal(r.calls,4);assert.deepEqual(phases,[['officer.started','alex','plan'],['officer.returned','alex','plan'],['officer.started','marcus','response'],['officer.failed','marcus','response'],['officer.started','daniel','response'],['officer.returned','daniel','response'],['officer.started','alex','synthesis'],['officer.returned','alex','synthesis']]);assert.equal(r.errors.length,1);
});

test('CEO planning and synthesis use Alex route; specialists use their own',async()=>{
 const calls=[],models=new Map([['alex',{...free,id:'alex:free'}],['daniel',{...free,id:'daniel:free'}]]);
 const result=await invoke({...input,mode:'chair',agentId:'alex'},async()=>{throw Error('unexpected default')},{resolveInference:async id=>({provider:id==='alex'?'openrouter':'anthropic',model:models.get(id),complete:async x=>{calls.push([id,x.model]);return {text:calls.length===1?'{"delegates":[{"id":"daniel","question":"Assess costs"}]}':'Advice',model:x.model}}})});
 assert.deepEqual(calls,[['alex','alex:free'],['daniel','daniel:free'],['alex','alex:free']]);assert.equal(result.results[0].receipt.provider,'anthropic');assert.equal(result.results[1].receipt.provider,'openrouter');
});

test('skill evidence requirements withhold unsupported decision drafts and survive text history',async()=>{
 const skill=library.agents.get('elena').skills[0],need={skillId:skill.id,need:'Audience baseline',reason:'Needed for the decision',priority:'required',source:'principal'};
 const decision={schemaVersion:1,type:'decision',title:'Decision',body:'Provisional',evidenceStatus:'unverified',sources:[]};
 const r=await invoke({...input,evidenceMode:true,artifactMode:true},async x=>{assert.match(x.messages[0].content,/Active method input cards/);return {text:JSON.stringify({answer:'Provisional analysis',artifacts:[decision],evidenceRequests:[need]})}});
 assert.equal(r.results.length,1);assert.equal(r.results[0].artifacts.length,0);assert.equal(r.receipts[0].withheldDecisionDrafts,1);assert.deepEqual(r.receipts[0].evidenceRequests,[need]);assert.match(r.results[0].text,/Audience baseline/);
 const invalid=await invoke({...input,evidenceMode:true},async()=>({text:JSON.stringify({answer:'Draft',evidenceRequests:[{...need,skillId:'unknown'}]})}));assert.equal(invalid.results.length,0);assert.match(invalid.errors[0].message,/Invalid evidence request/);
});

test('required evidence survives adaptive skill expansion without a decision draft',async()=>{
 const a=library.agents.get('elena'),core=a.skills[0],cross=a.crossoverSkills[0],need={skillId:core.id,need:'Verified customer feedback',reason:'Positioning depends on it',priority:'required',source:'workspace'},decision={schemaVersion:1,type:'decision',title:'Decision',body:'Draft',evidenceStatus:'unverified',sources:[]};
 let n=0;const r=await invoke({...input,skillMode:'adaptive',evidenceMode:true,artifactMode:true},async x=>{
  n++;if(n===1)return {text:JSON.stringify({skillIds:[core.id]})};
  assert.match(x.messages[0].content,/"artifacts":\[\],"evidenceRequests":\[\]/);
  if(n===2)return {text:JSON.stringify({answer:'',expandSkillIds:[cross.id],missingEvidence:[],artifacts:[],evidenceRequests:[need]})};
  assert.match(x.messages[1].content,/Verified customer feedback/);return {text:JSON.stringify({answer:'Provisional',expandSkillIds:[],missingEvidence:[],artifacts:[decision],evidenceRequests:[]})};
 });
 assert.equal(r.calls,3);assert.equal(r.results.length,1);assert.equal(r.results[0].artifacts.length,0);assert.equal(r.receipts.at(-1).withheldDecisionDrafts,1);assert.deepEqual(r.results[0].evidenceRequests,[need]);assert.match(r.results[0].text,/Verified customer feedback/);
});
test('CEO synthesis cannot bypass required specialist evidence or missing specialist responses',async()=>{
 const need={skillId:null,need:'Cash position',reason:'Allocation depends on it',priority:'required',source:'principal'},decision={schemaVersion:1,type:'decision',title:'Decision',body:'Draft',evidenceStatus:'unverified',sources:[]};
 for(const missing of [false,true]){
  let n=0;const r=await invoke({...input,mode:'chair',evidenceMode:true,artifactMode:true},async x=>{
   n++;if(n===1)return {text:'{"delegates":[{"id":"daniel","question":"Assess capital"}]}'};
   if(n===2){if(missing)throw Error('Unavailable');return {text:JSON.stringify({answer:'Provisional',artifacts:[],evidenceRequests:[need]})}}
   assert.match(x.messages[1].content,missing?/Officer inference failed/:/Cash position/);return {text:JSON.stringify({answer:'Provisional synthesis',artifacts:[decision],evidenceRequests:[]})};
  });
  const synthesis=r.results.at(-1);assert.equal(synthesis.id,'alex');assert.equal(synthesis.artifacts.length,0);assert.equal(synthesis.receipt.withheldDecisionDrafts,1);assert.match(synthesis.text,missing?/Missing specialist responses/:/Unresolved specialist evidence/);
 }
});

test('broker evidence expansion preserves required gaps and uses the same officer route',async()=>{
 const need={skillId:null,need:'Cash balance',reason:'Allocation depends on it',priority:'required',source:'workspace'};
 const source={kind:'document',sourceId:'source',revision:1,title:'Cash balance',body:'Unverified 40 units'},knowledge={algorithm:'lexical-v1',records:[],matched:0,omitted:0},b=createContextBroker(knowledge,(q,o)=>selectKnowledge([source],q,o),()=>{});
 let n=0;const r=await invoke({...input,agentId:'daniel',evidenceMode:true,artifactMode:true},async x=>{
  n++;if(n===1)return {text:JSON.stringify({answer:'Need cash',artifacts:[],evidenceRequests:[need]})};
  assert.match(x.messages[1].content,/Unverified 40 units/);return {text:JSON.stringify({answer:'Candidate reviewed',artifacts:[{schemaVersion:1,type:'decision',title:'Allocate',body:'Draft',evidenceStatus:'unverified',sources:[]}],evidenceRequests:[]})};
 },{knowledge,broker:b});
 assert.equal(r.calls,2);assert.equal(r.results[0].artifacts.length,0);assert.deepEqual(r.results[0].receipt.evidenceRequests,[need]);assert.equal(r.knowledge.broker.refs[0].sourceId,'source');assert.equal(r.results[0].receipt.sourceRefs[0].sourceId,'source');
});

test('broker reserves CEO synthesis at six-call boundary and isolates assignment records',async()=>{
 const source={kind:'document',sourceId:'cash',revision:1,title:'Runway',body:'Cash balance'},shared={kind:'document',sourceId:'shared',revision:1,title:'Constraint',body:'Do not exceed budget'},knowledge={algorithm:'lexical-v1',records:[shared],matched:1,omitted:0};
 const b=createContextBroker(knowledge,(q,o)=>selectKnowledge([source,shared],q,o),()=>{});
 const need={skillId:null,need:'Cash balance',reason:'Required',priority:'required',source:'workspace'};
 let n=0;const r=await invoke({...input,mode:'chair',evidenceMode:true},async x=>{
  n++;const data=JSON.parse(x.messages[1].content);
  if(n===1)return {text:'{"delegates":[{"id":"daniel","question":"Runway"},{"id":"marcus","question":"Revenue"},{"id":"elena","question":"Brand"},{"id":"nadia","question":"Product"}]}'};
  assert.ok(data.retrievedKnowledge.some(x=>x.sourceId==='shared'));
  if(n===2)assert.ok(data.retrievedKnowledge.some(x=>x.sourceId==='cash'));
  else assert.ok(!data.retrievedKnowledge.some(x=>x.sourceId==='cash'));
  return {text:JSON.stringify({answer:'Provisional',evidenceRequests:n===2?[need]:[]})};
 },{knowledge,broker:b});
 assert.equal(r.calls,6);assert.equal(r.results.at(-1).id,'alex');assert.equal(r.knowledge.broker.extraCalls,0);assert.equal(r.errors.length,0);assert.equal(r.knowledge.refs.length,2);
});
test('failed broker followup keeps first advisory response and never substitutes another provider',async()=>{
 const need={skillId:null,need:'Cash balance',reason:'Required',priority:'required',source:'workspace'},knowledge={algorithm:'lexical-v1',records:[],matched:0,omitted:0},source={kind:'document',sourceId:'cash',revision:1,title:'Cash balance',body:'Candidate'};
 for(const lookupFails of [true,false]){
  const b=createContextBroker(knowledge,(q,o)=>{if(lookupFails)throw Error('Local read failure');return selectKnowledge([source],q,o)},()=>{});
  let n=0;const r=await invoke({...input,evidenceMode:true},async()=>{n++;if(n===1)return {text:JSON.stringify({answer:'Original provisional answer',evidenceRequests:[need]})};throw Error('Provider unavailable')},{knowledge,broker:b});
  assert.equal(r.results.length,1);assert.match(r.results[0].text,/Original provisional answer/);assert.deepEqual(r.results[0].receipt.evidenceRequests,[need]);assert.equal(r.errors[0].phase,'evidence-expansion');assert.equal(r.calls,lookupFails?1:2);
 }
});

test('selected unresolved evidence withholds decision even if model reports no new gaps',async()=>{
 const reassessment={id:'r',revision:1,officerId:'daniel',status:'pending',request:{need:'Cash',reason:'Allocation',priority:'required',source:'workspace'}};
 const decision={schemaVersion:1,type:'decision',title:'Allocation',body:'Draft',evidenceStatus:'unverified',sources:[]};
 const r=await invoke({...input,agentId:'daniel',artifactMode:true,evidenceMode:true},async x=>{assert.match(x.messages[1].content,/selected-evidence-reassessment/);return {text:JSON.stringify({answer:'Review',artifacts:[decision],evidenceRequests:[]})}},{reassessment});
 assert.equal(r.results[0].artifacts.length,0);assert.equal(r.receipts[0].withheldDecisionDrafts,1);assert.equal(r.receipts[0].reassessment.id,'r');
});

test('cancelled turn cannot begin another specialist or accept a late response',async()=>{
 const controller=new AbortController(),progress=[],calls=[];
 await assert.rejects(invoke({...input,mode:'chair'},async x=>{calls.push(x);if(calls.length===1)return {text:'{"delegates":[{"id":"daniel","question":"Assess cash"},{"id":"elena","question":"Assess positioning"}]}'};controller.abort();return {text:'Late result'}},{signal:controller.signal,onProgress:(type,payload)=>progress.push({type,payload})}),/cancelled/);
 assert.equal(calls.length,2);assert.equal(progress.filter(e=>e.type==='officer.returned').length,1);assert.equal(calls[1].signal.aborted,true);
 await assert.rejects(invoke(input,async()=>{throw Error('must not dispatch')},{signal:controller.signal}),/cancelled/);
});

test('missing specialists withhold CEO decisions even without structured evidence requests',async()=>{
 for(const mode of ['chair','council']){
  for(const missing of [true,false]){
   const document={schemaVersion:1,type:'document',title:'Alternatives',body:'Delay hiring',sources:[],evidenceStatus:'hypothetical'};
   const decision={...document,type:'decision',title:'Hire now'};
   let phase=mode==='chair'?0:1;
   const r=await invoke({...input,mode,participants:mode==='chair'?[]:['daniel'],artifactMode:true,evidenceMode:false},async()=>{
    switch(phase++){
     case 0:return {text:'{"delegates":[{"id":"daniel","question":"Estimate burn"}]}'};
     case 1:if(missing)throw Error('Unavailable');return {text:JSON.stringify({answer:'Estimate supplied',artifacts:[]})};
     default:return {text:JSON.stringify({answer:'Recommendation',artifacts:[document,decision]})};
    }
   });
   assert.equal(r.errors.length,missing?1:0);
   const ceo=r.results.at(-1);
   assert.equal(ceo.id,'alex');
   assert.deepEqual(ceo.artifacts.map(a=>a.type),missing?['document']:['document','decision']);
   if(missing){
    assert.match(ceo.text,/Missing specialist responses: daniel/);
    assert.equal(ceo.receipt.withheldDecisionDrafts,1);
   }
  }
 }
});

test('failed evidence follow-up retains one provisional specialist return with an explicit limitation',async()=>{
 const knowledge={algorithm:'lexical-v1',records:[],matched:0,omitted:0};
 const need={skillId:null,need:'Supplier invoices',reason:'Estimate burn',priority:'required',source:'workspace'};
 const broker={task:()=>knowledge,record(){},receipt:()=>({refs:[]}),expand(){throw Error('Fixture unavailable')}};
 let peers;
 const r=await invoke({...input,mode:'council',participants:['daniel'],evidenceMode:true},async x=>{
  peers=JSON.parse(x.messages[1].content).peerReturns;
  return {text:JSON.stringify({answer:peers.length?'Review invoices':'Preliminary burn estimate',evidenceRequests:peers.length?[]:[need]})};
 },{knowledge,broker});
 assert.equal(r.errors[0].phase,'evidence-expansion');
 assert.equal(peers.length,1);
 assert.match(peers[0].text,/Preliminary burn estimate/);
 assert.equal(peers[0].followUpError,'Officer inference failed');
 const ceo=r.results.at(-1);
 assert.match(ceo.text,/Incomplete evidence follow-ups: daniel/);
 assert.doesNotMatch(ceo.text,/Missing specialist responses/);
});
