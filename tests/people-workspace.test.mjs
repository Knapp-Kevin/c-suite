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
 const agents=['alex','morgan'].map(id=>({id,name:id,role:'fixture',version:'1',skills:[],crossoverSkills:[]}));
 const fetch=async(path,options)=>{calls.push({path,options});if(path!=='/api/config')throw Error('Unexpected request '+path);return {ok:true,json:async()=>({agents,hasKey:false})}};
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,controls,showView}=await new AF('document','fetch','confirm',source+'\nreturn {state,controls,showView};')(document,fetch,()=>{throw Error('Preparation must not prompt or clear records')});
 state.org={name:'Fictional',context:'Role-level support bottleneck'};
 state.workspace={id:'org-A',revision:2};
 $('org').value=state.org.name;$('context').value=state.org.context;
 controls();return {$,state,controls,showView,calls};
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
