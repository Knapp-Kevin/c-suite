import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gitBlob,sha256} from '../src/library.mjs';
import {EXECUTIVE_MANDATES,messages,runMeeting} from '../src/meeting.mjs';

const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const core=file('agents/morgan/persona.md');
const meta=JSON.parse(file('agents/morgan/manifest.json'));
const integrity=JSON.parse(file('agents/integrity.json'));
const morgan={...meta,core,coreDigest:sha256(core),skills:[],crossoverSkills:[]};
const req={mode:'direct',agentId:'morgan',model:'fixture:free',paid:false,prefs:{},history:[],organization:{name:'Fictional',context:'Founder handles every support escalation.'},message:'Design the support leadership role and a structured interview guide.'};

test('Morgan identity and new module are integrity-bound without adding a seat',()=>{
 assert.equal(meta.role,'Chief Operations Officer');
 assert.equal(core.length,meta.coreChars);
 assert.equal(gitBlob(Buffer.from(core)),integrity.agents.morgan.coreGitBlobSha1);
 assert.equal(Object.keys(integrity.agents).length,9);
 assert.match(core,/ME-07 \| Organization and talent development/);
 assert.match(core,/maximum five substantive prompts/);
 assert.match(core,/Do not administer or repurpose that package/);
});
test('direct consultation assembles actual role method and shared boundary',()=>{
 const [system,user]=messages(morgan,req,req.message,'response');
 assert.match(system.content,/structured interview guide/);
 assert.match(system.content,/Do not assess, rank, or recommend individuals for employment decisions/);
 assert.match(system.content,/Do not solicit or transfer confidential personal assessments/);
 assert.match(system.content,/ME-07/);
 assert.ok(user.content.includes(req.message));
 assert.equal(EXECUTIVE_MANDATES.morgan.remit.includes('role charters'),true);
});
test('chair roster exposes Morgan role planning and applies same boundary',()=>{
 const alex={id:'alex',core:'Fixture chair core',skills:[],crossoverSkills:[]};
 const [system]=messages(alex,req,req.message,'plan');
 assert.match(system.content,/morgan:.*role charters/);
 assert.match(system.content,/Do not assess, rank, or recommend individuals for employment decisions/);
});
test('synthetic direct consultation transports role-planning prompt with no live provider',async()=>{
 let calls=0;
 const fixture={id:req.model,context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
 const result=await runMeeting(req,{library:{agents:new Map(Object.keys(EXECUTIVE_MANDATES).map(id=>[id,id==='morgan'?morgan:{id,core:'Fixture '+id,skills:[],crossoverSkills:[]}])),packages:new Map()},models:[fixture],complete:async ({messages})=>{
   calls++;
   assert.match(messages[0].content,/ME-07/);
   return {text:'Fictional role charter: define escalation ownership. Interview scenario: prioritize two incidents. Human review required.'};
 }});
 assert.equal(calls,1);
 assert.equal(result.results[0].id,'morgan');
 assert.deepEqual(result.errors,[]);
});
