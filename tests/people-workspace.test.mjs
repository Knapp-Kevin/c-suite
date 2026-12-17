import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.textContent='';this.attributes={}}
 append(...items){this.children.push(...items);if(this.tag==='select'&&!this.value&&items[0]?.value)this.value=items[0].value}
 replaceChildren(...items){this.children=items;this.value=''}
 get options(){return this.children}
 setAttribute(key,value){this.attributes[key]=value}
 addEventListener(){}
 focus(){this.focused=true}
}
async function setup(){
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map();
 const $=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 $('mode').value='direct';$('peoplePlanType').value='role';
 const document={getElementById:$,createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:q=>q==='.officer'?$('board').children:[]};
 const calls=[];
 const agents=['alex','morgan'].map(id=>({id,name:id,role:'fixture',version:'1',skills:[],crossoverSkills:id==='morgan'?[{id:'learning-evidence-progression',version:'1.1.0',preferenceOptions:{}}]:[]}));
 const fetch=async(path,options)=>{calls.push({path,options});if(path!=='/api/config')throw Error('Unexpected request '+path);return {ok:true,json:async()=>({agents,hasKey:false})}};
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,controls,showView,roleCapacityEstimate,capacitySummary,parseCapacityHours,capacityDraft,enterWorkspace}=await new AF('document','fetch','confirm',source+'\nreturn {state,controls,showView,roleCapacityEstimate,capacitySummary,parseCapacityHours,capacityDraft,enterWorkspace};')(document,fetch,()=>{throw Error('Preparation must not prompt or clear records')});
 state.org={name:'Fictional',context:'Role-level support bottleneck'};
 state.workspace={id:'org-A',revision:2};
 $('org').value=state.org.name;$('context').value=state.org.context;
 controls();return {$,state,controls,showView,calls,roleCapacityEstimate,capacitySummary,parseCapacityHours,capacityDraft,enterWorkspace};
}

test('each guided work product prepares a distinct unsent Morgan draft, preserving the workspace',async()=>{
 const { $,state,controls,showView,calls }=await setup();
 const cases={role:/proposed role charter/,interview:/structured job-related interview guide/,capacity:/work and capability gaps/,development:/team-level development plan/};
 const artifacts=[{artifactId:'existing',organizationId:'org-A',status:'draft'}];
 state.artifacts=artifacts;state.artifactEdits.set('existing',{body:'Preserve edit'});
 for(const [kind,pattern] of Object.entries(cases)){
  $('prompt').value='';$('peoplePlanType').value=kind;state.selected='alex';$('mode').value='chair';
  $('providerConsent').checked=true;$('includeKnowledge').checked=true;$('brokerMode').checked=true;
  showView('organization');controls();
  assert.equal($('preparePeoplePlan').disabled,false);
  $('preparePeoplePlan').onclick();
  assert.equal(state.selected,'morgan');assert.equal($('mode').value,'direct');
  assert.equal(state.skillChoice.morgan,kind==='development'?'learning-evidence-progression':undefined);
  assert.match($('prompt').value,pattern);
  assert.match($('prompt').value,/do not assess, rank, or make employment recommendations/);
  assert.match($('prompt').value,/advisory document draft, not a decision or approval/);
  assert.equal($('artifactMode').checked,true);
  for(const key of ['providerConsent','includeKnowledge','brokerMode'])assert.equal($(key).checked,false);
  assert.equal(state.view,'consult');assert.equal($('prompt').focused,true);
  assert.equal(state.workspace.id,'org-A');assert.equal(state.workspace.revision,2);
  assert.equal(state.artifacts,artifacts);assert.equal(state.artifactEdits.get('existing').body,'Preserve edit');
  assert.deepEqual(state.history,[]);assert.equal(calls.length,1);assert.equal($('preparePeoplePlan').disabled,true);
 }
});
test('preparation refuses an unsent prompt, existing history, stale context, unresolved recovery or wrong type without changing records',async()=>{
 const {$,state,controls,calls}=await setup();
 const reject=reason=>{controls();assert.equal($('preparePeoplePlan').disabled,true);assert.match($('peoplePlanStatus').textContent,reason);const before=$('prompt').value;$('preparePeoplePlan').onclick();assert.equal($('prompt').value,before);assert.equal(state.selected,'alex');assert.equal(calls.length,1)};
 $('prompt').value='Preserve this';reject(/new meeting/);$('prompt').value='';
 state.history=[{kind:'user',text:'Earlier'}];reject(/new meeting/);state.history=[];
 $('context').value='Unsaved context edit';reject(/edited organization context/);$('context').value=state.org.context;
 state.recovery={organizationId:'org-A'};reject(/recovery/);state.recovery=null;
 state.reassessment={id:'requirement'};reject(/new meeting/);state.reassessment=null;
 $('peoplePlanType').value='__proto__';reject(/Select a work product/);
 $('peoplePlanType').value='role';state.busy=true;reject(/operation finishes/);state.busy=false;
 state.org=null;reject(/active organization/);
});

test('offline capacity estimates preserve zero, unknown and role-separated shortfalls',async()=>{
 const {roleCapacityEstimate,capacitySummary,parseCapacityHours}=await setup();
 const a=roleCapacityEstimate({role:'Support',basis:'Fictional workload',demand:'30.25',current:'20.1',proposed:'31'});
 const b=roleCapacityEstimate({role:'Engineering',basis:'Fictional workload',demand:'5',current:'20',proposed:'0'});
 const c=roleCapacityEstimate({role:'Marketing',basis:'Unknown workload',demand:'',current:'0',proposed:''});
 assert.equal(a.currentShortfall,1015);assert.equal(a.proposedShortfall,0);
 assert.equal(b.currentShortfall,0);assert.equal(b.proposedShortfall,500);
 assert.equal(c.demand,null);assert.equal(c.current,0);assert.equal(c.currentShortfall,null);
 assert.deepEqual(capacitySummary([a,b,c]),{roles:3,currentShortfall:{known:2,hundredths:1015},proposedShortfall:{known:2,hundredths:500}});
 for(const input of ['-1','1e2','NaN','1.001','100000.01','abc','0x1'])assert.throws(()=>parseCapacityHours(input));
 assert.equal(parseCapacityHours('0.00'),0);assert.equal(parseCapacityHours(''),null);
 assert.throws(()=>roleCapacityEstimate({role:'',basis:'Fictional',demand:'1',current:'1',proposed:'1'}));
});
test('worksheet is local, requires opt-in for draft inclusion, and clears at a workspace transition',async()=>{
 const {$,state,controls,calls,capacityDraft,enterWorkspace}=await setup();
 $('peoplePlanType').value='capacity';$('peoplePlanType').onchange();
 const add=(role,demand,current,proposed,basis)=>{for(const [id,value] of Object.entries({capacityRole:role,capacityDemand:demand,capacityCurrent:current,capacityProposed:proposed,capacityBasis:basis}))$(id).value=value;$('capacityAdd').onclick()};
 add('Support','30','20','35','Fictional estimate A');add('Engineering','5','20','10','Fictional estimate B');
 add('Support','70','0','0','Duplicate');
 assert.match($('capacityStatus').textContent,/already listed/);assert.equal($('capacityResults').children.length,2);
 for(const id of ['capacityRole','capacityDemand','capacityCurrent','capacityProposed','capacityBasis'])$(id).value='';
 controls();assert.equal(capacityDraft(),true);assert.equal($('capacityInclude').disabled,false);
 $('preparePeoplePlan').onclick();assert.doesNotMatch($('prompt').value,/Fictional estimate A/);assert.equal(calls.length,1);
 $('prompt').value='';controls();$('capacityInclude').checked=true;$('preparePeoplePlan').onclick();
 assert.match($('prompt').value,/Fictional estimate A/);assert.match($('prompt').value,/"currentShortfall":1000/);
 assert.equal($('capacityInclude').checked,false);assert.equal(calls.length,1);assert.equal(state.workspace.id,'org-A');
 enterWorkspace({organization:{id:'org-B',revision:1,name:'Another fictional workspace',context:'Different role requirements'},artifacts:[],decisions:[],knowledge:[]});assert.equal(state.workspace.id,'org-B');assert.equal(capacityDraft(),false);assert.equal($('capacityResults').children.length,0);assert.equal($('capacityInclude').checked,false);
});
