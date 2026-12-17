import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting,selectSkills} from '../src/meeting.mjs';
const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
test('exact complete package is reachable only through Morgan crossover',()=>{
 const m=library.agents.get('morgan'),p=library.packages.get('learning-evidence-progression@1.1.0');
 assert.equal(p.sourceTree,'d9d9e22a4f363f833ef841d1789fb72871c347da');assert.equal(p.executable,false);assert.equal(p.files.length,3);
 assert.ok(m.crossoverSkills.some(s=>s.id===p.id));assert.ok(!m.skills.some(s=>s.id===p.id));
 assert.deepEqual(p.preferenceOptions,{});
 for(const a of library.agents.values())if(a.id!=='morgan')assert.throws(()=>selectSkills(a,[p.id]));
});
test('actual meeting transports complete pinned learning method and acceptance examples',async()=>{
 const model={id:'fixture:free',context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
 let calls=0;const r=await runMeeting({mode:'direct',agentId:'morgan',model:model.id,paid:false,history:[],organization:{name:'Fictional',context:'Role-level learning only'},message:'Design a team learning plan; time and sources not yet supplied',skillIds:['learning-evidence-progression']},{library,models:[model],complete:async ({messages})=>{
  calls++;const s=messages[0].content;
  for(const text of ['PINNED SKILL learning-evidence-progression@1.1.0','SOURCE_NOT_VERIFIED','Compress','Shift','Rescope','Synthetic challenges','Do not assess, rank, or recommend individuals'])assert.ok(s.includes(text),text);
  return {text:'Fictional synthetic response: capacity and sources unknown; provide provisional outline, not mastery.'};
 }});
 assert.equal(calls,1);assert.deepEqual(r.errors,[]);assert.equal(r.results[0].receipt.skills[0].id,'learning-evidence-progression');assert.equal(r.results[0].receipt.skills[0].sourceTree,'d9d9e22a4f363f833ef841d1789fb72871c347da');
});
