import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.textContent='';this.attributes={}}
 append(...items){this.children.push(...items);if(this.tag==='select'&&!this.value&&items[0]?.value)this.value=items[0].value}
 replaceChildren(...items){this.children=items;this.value='';if(this.tag==='select'&&items[0]?.value)this.value=items[0].value}
 get options(){return this.children}
 setAttribute(key,value){this.attributes[key]=value}
 addEventListener(){}
}

test('voluntary progressive talent discovery enforces consent, prepares Morgan draft, saves to org knowledge, and clears on switch',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 for(const sel of ['model','routeOfficer','routeProvider','routeModel','peoplePlanType','skillChoice','mode'])$(sel).tag='select';
 const agents=['alex','morgan','elena','priya','marcus','daniel','nadia','adrian','samira'].map(id=>({id,name:id[0].toUpperCase()+id.slice(1),role:id,tagline:'',version:'1.0.0',skills:[],crossoverSkills:id==='morgan'?[{id:'technical-competency-calibration',version:'1.3.0',preferenceOptions:{}}]:[]}));
 const document={getElementById:$,createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>[]};
 const savedKnowledge=[];
 const fetch=async(url,init)=>{
  if(url==='/api/config')return {ok:true,json:async()=>({allowPaid:false,hasKey:false,providers:[{id:'openrouter',label:'OpenRouter',hasKey:false,paidOnly:false}],agents})};
  if(url==='/api/workspace'){
   const body=JSON.parse(init.body);
   if(body.action==='addKnowledge'){savedKnowledge.push(body);return {ok:true,json:async()=>({organization:{id:'org-1',revision:2,name:'Example Co',context:'Test'},knowledge:[{sourceId:'k-1',revision:1,title:body.title,body:body.body,status:'active'}],artifacts:[],decisionEvents:[],supersessions:[],evidenceRequirements:[],followUps:[]})}}
  }
  return {ok:true,json:async()=>({})};
 };
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,clear}=await new AF('document','fetch','confirm',source+'\nreturn {state,clear};')(document,fetch,()=>true);

 state.org={name:'Example Co',context:'Test'};
 state.workspace={id:'org-1',revision:1,name:'Example Co',context:'Test'};
 $('org').value='Example Co';$('context').value='Test';
 $('talentParticipantLabel').value='Platform Lead';
 $('talentEvidence').value='Led database migration with zero downtime';
 $('talentPreferences').value='Written async RFCs before sync reviews';
 $('talentObjectives').value='Grow cross-team architecture mentorship';
 $('talentUncertain').value='Unconfirmed scope of vendor evaluation experience';
 $('talentEvidence').oninput();

 // Refuses prepare and save without consent
 assert.equal($('prepareTalentInterview').disabled,true);
 assert.equal($('saveTalentProfile').disabled,true);

 // Consent enables both prepare and save
 $('talentConsent').checked=true;
 $('talentConsent').onchange();
 assert.equal($('prepareTalentInterview').disabled,false);
 assert.equal($('saveTalentProfile').disabled,false);

 // Prepare sets unsent Morgan direct draft with technical-competency-calibration
 $('prepareTalentInterview').onclick();
 assert.equal(state.selected,'morgan');
 assert.equal($('mode').value,'direct');
 assert.equal(state.skillChoice.morgan,'technical-competency-calibration');
 assert.equal($('artifactMode').checked,true);
 assert.ok($('prompt').value.includes('maximum 5 follow-up questions'));
 assert.ok($('prompt').value.includes('Demonstrated technical competencies'));
 assert.ok($('prompt').value.includes('Self-reported working, communication & collaboration preferences'));
 assert.ok($('prompt').value.includes('Open questions or uncertain inferences'));
 assert.ok($('prompt').value.includes('no psychometric claims'));

 // Save consented notes to active organization Knowledge
 await $('saveTalentProfile').onclick();
 assert.equal(savedKnowledge.length,1);
 assert.equal(savedKnowledge[0].organizationId,'org-1');
 assert.equal(savedKnowledge[0].title,'Voluntary capability discovery · Platform Lead');
 assert.ok(savedKnowledge[0].body.includes('Led database migration with zero downtime'));

 // Clear resets all talent fields
 clear();
 assert.equal($('talentConsent').checked,false);
 assert.equal($('talentEvidence').value,'');
 assert.equal($('talentParticipantLabel').value,'');
});
