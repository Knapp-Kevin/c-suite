import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary,availableMethods,preferenceSet,sha256} from '../src/library.mjs';
import {INPUT_CARDS,activeInputCards} from '../src/skill-evidence.mjs';
import {runMeeting} from '../src/meeting.mjs';

const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const model={id:'fixture/model:free',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
test('each registered runtime skill has exactly one source-bound evidence card',()=>{
 for(const p of library.packages.values()){
  const cards=INPUT_CARDS.filter(c=>c.id===p.id&&c.version===p.version&&c.sourceTree===p.sourceTree);
  assert.equal(cards.length,1,p.id);
  assert.ok(p.entrypoints.some(path=>p.path+'/'+path===cards[0].source),p.id);
  assert.ok(cards[0].inputs.length&&cards[0].inputs.every(x=>x.trim()));
 }
 assert.equal(INPUT_CARDS.length,library.packages.size);
});
test('every executive method preserves evidence and blocks unsupported decisions with and without local preferences',async()=>{
 const covered=new Set();
 for(const agent of library.agents.values())for(const skill of availableMethods(agent)){
  const key=agent.id+':'+skill.id;
  const [card]=activeInputCards([skill]);assert.ok(card,key);
  covered.add(skill.id+'@'+skill.version);
  const fields=Object.entries(skill.preferenceOptions);
  const overlay={schema_version:1,skill_id:skill.id,base_skill_version:skill.version,base_package_tree_sha1:skill.sourceTree,scope:'user-local',preferences:Object.fromEntries(fields.map(([k,v])=>[k,v[0]]))};
  const draft={schemaVersion:1,type:'decision',title:'Proceed?',body:'Provisional recommendation',evidenceStatus:'unverified',sources:[]};
  for(const preference of fields.length?[null,overlay]:[null]){
   const prefs=preferenceSet(agent,preference);
   for(const priority of ['required','helpful']){
    const request={skillId:skill.id,need:card.inputs[0],reason:'Confirm the fictional planning assumption',source:'principal',priority};
    const result=await runMeeting({mode:'direct',agentId:agent.id,model:model.id,paid:false,organization:{name:'Fictional',context:'Evidence unavailable'},message:'Consider a draft and identify missing inputs.',history:[],skillIds:[skill.id],artifactMode:true,evidenceMode:true,preferences:preference?{[agent.id]:preference}:{}},{library,models:[model],complete:async({messages})=>{
     const system=messages[0].content;
     assert.ok(system.includes(agent.core)&&system.includes(skill.content),key);
     assert.ok(system.includes('Active method input cards: '+JSON.stringify([card])),key);
     assert.ok(system.includes('RUN-LOCAL PREFERENCE '+JSON.stringify(prefs)),key);
     return {model:model.id,usage:{cost:0},text:JSON.stringify({answer:'Provisional analysis',artifacts:[draft,{...draft,type:'document'}],evidenceRequests:[request]})};
    }});
    assert.deepEqual(result.errors,[],key);assert.equal(result.calls,1);
    const [row]=result.results;
    assert.deepEqual(row.receipt.evidenceRequests,[request],key);
    assert.deepEqual(row.artifacts.map(x=>x.type),priority==='required'?['document']:['decision','document'],key);
    assert.equal(row.receipt.withheldDecisionDrafts,priority==='required'?1:0);
    assert.equal(row.receipt.authority,'advisory-only');
    assert.equal(row.receipt.preferenceDigest,sha256(JSON.stringify(prefs)));
    assert.equal(row.receipt.preferencePersistence,'NOT_SAVED');
    assert.equal(row.receipt.skills[0].sourceTree,skill.sourceTree);
   }
  }
 }
 assert.equal(covered.size,library.packages.size);
});

test('each specialist can block a CEO decision without losing attribution or provisional documents',async()=>{
 for(const agent of library.agents.values()){
  if(agent.id==='alex')continue;
  const need='Missing confirmation from '+agent.id;
  const request={skillId:agent.skills[0].id,need,reason:'A material assumption remains unverified',priority:'required',source:'principal'};
  const draft={schemaVersion:1,type:'decision',title:'Proceed?',body:'Provisional recommendation',evidenceStatus:'unverified',sources:[]};
  let count=0;
  const r=await runMeeting({mode:'council',agentId:'alex',participants:[agent.id],model:model.id,paid:false,organization:{name:'Fictional',context:'Evidence unavailable'},message:'Consider a draft.',history:[],artifactMode:true,evidenceMode:true},{library,models:[model],complete:async()=>{
   const first=++count===1;
   return {model:model.id,usage:{cost:0},text:JSON.stringify({answer:'Provisional analysis',artifacts:first?[]:[draft,{...draft,type:'document'}],evidenceRequests:first?[request]:[]})};
  }});
  assert.deepEqual(r.errors,[]);assert.equal(r.calls,2);
  const synthesis=r.results.at(-1);
  assert.equal(synthesis.id,'alex');
  assert.deepEqual(synthesis.receipt.inheritedRequiredEvidence,[{...request,officerId:agent.id}]);
  assert.ok(synthesis.text.includes(need));
  assert.deepEqual(synthesis.artifacts.map(a=>a.type),['document']);
  assert.equal(synthesis.receipt.withheldDecisionDrafts,1);
 }
});
