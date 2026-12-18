import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';

const free={id:'test/model:free',context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};

test('three newly pinned Skillz crossovers verify SHA-1s and drive synthetic executive prompts',async()=>{
 const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
 const checks=[
  {agentId:'morgan',skillId:'technical-competency-calibration',version:'1.3.0',tree:'4ded519e8e50b051a0618b1f52381d5098942473',marker:'AI & Technical Competency Calibration'},
  {agentId:'adrian',skillId:'technology-change-intelligence',version:'1.2.5',tree:'c8be22460b55e307c9d7bb0944b01adae1740018',marker:'Technology Change Intelligence'},
  {agentId:'priya',skillId:'research-question-dossier',version:'1.1.0',tree:'223aaf9e20571ed3d6ba890a9852541605172825',marker:'Research Question Dossier'}
 ];
 for(const c of checks){
  const pkg=library.packages.get(c.skillId+'@'+c.version);
  assert.equal(pkg.license,'MIT');
  assert.equal(pkg.sourceTree,c.tree);
  assert.ok(library.agents.get(c.agentId).crossoverSkills.some(s=>s.id===c.skillId&&s.sourceTree===c.tree));
  let calls=0;
  const r=await runMeeting({mode:'direct',agentId:c.agentId,model:free.id,paid:false,history:[],organization:{name:'Fictional',context:'Advisory only'},message:'Run bounded analysis',skillIds:[c.skillId]},{library,models:[free],complete:async({messages})=>{
   calls++;
   assert.ok(messages[0].content.includes(c.marker));
   return {text:'Advisory output',model:free.id,usage:{prompt_tokens:10,completion_tokens:5,cost:0},finishReason:'stop'};
  }});
  assert.equal(calls,1);
  assert.deepEqual(r.errors,[]);
  assert.equal(r.results[0].receipt.skills[0].id,c.skillId);
  assert.equal(r.results[0].receipt.skills[0].version,c.version);
  assert.equal(r.results[0].receipt.skills[0].sourceTree,c.tree);
 }
});
