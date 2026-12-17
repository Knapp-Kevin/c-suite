import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';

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
 const document={getElementById:$,createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:q=>q==='.officer'?$('board').children:q.startsWith('#inviteList input')?$('inviteList').children.map(l=>l.children[0]).filter(e=>!q.endsWith(':checked')||e.checked):[]};
 const calls=[];
 const agents=['alex','morgan','elena','priya','marcus','daniel','nadia','adrian','samira'].map(id=>({id,name:id,role:'fixture',version:'1',skills:id==='daniel'?[{id:'statement-variance-reviewer',version:'1.1.0',preferenceOptions:{}}]:[],crossoverSkills:id==='morgan'?[{id:'learning-evidence-progression',version:'1.1.0',preferenceOptions:{}}]:[]}));
 const fetch=async(path,options)=>{calls.push({path,options});if(path!=='/api/config')throw Error('Unexpected request '+path);return {ok:true,json:async()=>({agents,hasKey:false})}};
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,controls,showView,roleCapacityEstimate,capacitySummary,parseCapacityHours,capacityDraft,enterWorkspace,commercialRecord,commercialDraft,canSwitch,financeRecord,financeDraft,parseFinanceAmount,reviewRecord,reviewDraft,guidedPinCurrent}=await new AF('document','fetch','confirm',source+'\nreturn {state,controls,showView,roleCapacityEstimate,capacitySummary,parseCapacityHours,capacityDraft,enterWorkspace,commercialRecord,commercialDraft,canSwitch,financeRecord,financeDraft,parseFinanceAmount,reviewRecord,reviewDraft,guidedPinCurrent};')(document,fetch,()=>{throw Error('Preparation must not prompt or clear records')});
 state.org={name:'Fictional',context:'Role-level support bottleneck'};
 state.workspace={id:'org-A',revision:2};
 $('org').value=state.org.name;$('context').value=state.org.context;
 controls();return {$,state,controls,showView,calls,roleCapacityEstimate,capacitySummary,parseCapacityHours,capacityDraft,enterWorkspace,commercialRecord,commercialDraft,canSwitch,financeRecord,financeDraft,parseFinanceAmount,reviewRecord,reviewDraft,guidedPinCurrent};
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
 const {$,state,controls,calls,capacityDraft,enterWorkspace,commercialRecord,commercialDraft,canSwitch,financeRecord,financeDraft,parseFinanceAmount,reviewRecord,reviewDraft,guidedPinCurrent}=await setup();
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


test('commercial review uses four distinct functional owners, explicit HOLD and no implicit inference or writes',async()=>{
 const {$,state,controls,calls,commercialRecord,commercialDraft,canSwitch,enterWorkspace}=await setup();
 const owners=['elena','priya','marcus','morgan'];
 $('commercialOffer').value='Fictional service launch';controls();
 assert.equal(commercialRecord().disposition,'HOLD_UNKNOWN');
 assert.equal(commercialDraft(),true);assert.throws(()=>canSwitch(),/must not prompt/);
 $('commercial-marcus-status').value='supported';controls();assert.equal($('prepareCommercial').disabled,true);
 $('commercial-marcus-basis').value='Fictional signed scope r1';$('commercial-morgan-status').value='gap';$('commercial-morgan-basis').value='Fictional capacity record r2; delivery unavailable';controls();
 assert.equal(commercialRecord().disposition,'HOLD_GAP');
 const saved=[{artifactId:'saved'}];state.artifacts=saved;state.artifactEdits.set('saved',{body:'retain edit'});
 $('includeKnowledge').checked=true;$('brokerMode').checked=true;$('providerConsent').checked=true;
 $('inviteList').children.find(l=>l.children[0].value==='daniel').children[0].checked=true;
 $('prepareCommercial').onclick();
 assert.equal($('mode').value,'council');assert.equal(state.selected,'alex');assert.equal(state.view,'consult');assert.equal($('prompt').focused,true);
 const selected=$('inviteList').children.map(l=>l.children[0]).filter(e=>e.checked).map(e=>e.value);
 assert.deepEqual([...selected].sort(),owners.sort());assert.match($('prompt').value,/HOLD_GAP/);assert.match($('prompt').value,/unverified, advisory only/);
 assert.match($('prompt').value,/Fictional capacity record r2/);assert.equal($('artifactMode').checked,true);
 for(const id of ['includeKnowledge','brokerMode','providerConsent'])assert.equal($(id).checked,false);
 assert.equal(state.artifacts,saved);assert.equal(state.artifactEdits.get('saved').body,'retain edit');assert.equal(calls.length,1);
 assert.equal($('prepareCommercial').disabled,true);
 // Execute the actual prepared message with the real meeting transport and full pinned library.
 const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
 const model={id:'fixture:free',context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
 const replies=[];const r=await runMeeting({mode:'council',participants:selected,agentId:'alex',model:model.id,paid:false,history:[],organization:state.org,message:$('prompt').value,artifactMode:true},{library,models:[model],complete:async ({messages})=>{
  const role=selected[replies.length]??'alex';
  assert.match(messages.map(m=>m.content).join(' '),/HOLD_GAP/);
  if(role==='alex')for(const response of replies)assert.match(messages.map(m=>m.content).join(' '),new RegExp(response));
  const response='fictional-'+role+'-HOLD';replies.push(response);
  return {text:JSON.stringify({answer:response,artifacts:[]})};
 }});
 assert.equal(r.calls,5);assert.deepEqual(r.errors,[]);assert.deepEqual(r.results.map(x=>x.id),[...selected,'alex']);
 enterWorkspace({organization:{id:'org-B',revision:1,name:'Different',context:'Different'},artifacts:[],decisions:[],knowledge:[]});
 assert.equal(commercialDraft(),false);assert.equal($('commercial-morgan-status').value,'unknown');assert.equal($('commercial-morgan-basis').value,'');
});
test('commercial review never approves all-supported claims, refuses missing basis and stale or incomplete council',async()=>{
 const {$,state,controls,calls,commercialRecord}=await setup();$('commercialOffer').value='Fictional launch';
 for(const id of ['elena','priya','marcus','morgan']){$('commercial-'+id+'-status').value='supported';$('commercial-'+id+'-basis').value='Unverified reference '+id}
 assert.equal(commercialRecord().disposition,'REVIEW_REQUIRED');
 const refuse=pattern=>{controls();assert.equal($('prepareCommercial').disabled,true);assert.match($('commercialStatus').textContent,pattern);const before=$('prompt').value;$('prepareCommercial').onclick();assert.equal($('prompt').value,before);assert.equal(calls.length,1)};
 $('commercial-elena-basis').value='';refuse(/source reference/);$('commercial-elena-basis').value='Reference';
 $('commercial-elena-status').value='approved';refuse(/Invalid readiness/);$('commercial-elena-status').value='supported';
 $('context').value='Unsaved edit';refuse(/edited organization/);$('context').value=state.org.context;
 state.history=[{kind:'user',text:'old'}];refuse(/new meeting/);state.history=[];
 state.recovery={id:'r'};refuse(/recovery/);state.recovery=null;
 state.agents=state.agents.filter(a=>a.id!=='morgan');refuse(/complete commercial council/);
});


test('statement tie-out uses exact signed decimals, unknown vs zero and independent cross-statement checks',async()=>{
 const {$,financeRecord,parseFinanceAmount,reviewRecord,reviewDraft,guidedPinCurrent}=await setup();
 $('financePeriod').value='Fictional quarter';$('financeUnit').value='USD unscaled';
 const values={revenue:'100.25',other:'-0.15',expense:'90.10',net:'10',assets:'120.25',liabilities:'140.25',equity:'-20',balanceCash:'25.25',openingCash:'20.10',operating:'10.15',investing:'-2.50',financing:'-2.50',otherCash:'0',closingCash:'25.25'};
 for(const [k,v] of Object.entries(values))$('finance-'+k).value=v;
 for(const g of ['income','balance','cash'])$('finance-'+g+'-basis').value='Fictional '+g+' r1';
 let r=financeRecord();assert.equal(r.disposition,'REVIEW_REQUIRED');assert.equal(r.values.otherCash,0);assert.equal(r.values.equity,-2000);assert.deepEqual(r.checks.map(c=>c.difference),[0,0,0,0]);
 $('finance-closingCash').value='25.24';r=financeRecord();assert.equal(r.disposition,'HOLD_MISMATCH');assert.deepEqual(r.checks.map(c=>c.difference),[0,0,-1,1]);
 $('finance-closingCash').value='25.25';$('finance-otherCash').value='';r=financeRecord();assert.equal(r.disposition,'HOLD_UNKNOWN');assert.equal(r.checks[2].difference,null);assert.equal(r.checks[3].difference,0);
 $('finance-net').value='9.99';r=financeRecord();assert.equal(r.disposition,'HOLD_MISMATCH');assert.equal(r.checks[0].difference,-1);
 $('finance-income-basis').value='';assert.throws(()=>financeRecord(),/statement reference/);
 for(const v of ['1e3','NaN','Infinity','0.001','1,000','1000000000.01','--1','0x1'])assert.throws(()=>parseFinanceAmount(v));
 assert.equal(parseFinanceAmount('-0.00'),0);assert.equal(parseFinanceAmount(''),null);assert.equal(parseFinanceAmount('1000000000.00'),100000000000);assert.throws(()=>parseFinanceAmount('-1',false));
});
test('finance preparation transports exact arithmetic through pinned Daniel method without automatic writes or approval',async()=>{
 const {$,state,controls,calls,financeRecord,financeDraft,enterWorkspace,canSwitch}=await setup();
 $('financePeriod').value='Fictional quarter';$('financeUnit').value='USD unscaled';
 $('finance-assets').value='100';$('finance-liabilities').value='80';$('finance-equity').value='10';$('finance-balance-basis').value='Fictional balance r1';controls();
 assert.equal(financeRecord().disposition,'HOLD_MISMATCH');assert.equal(financeDraft(),true);assert.throws(()=>canSwitch(),/must not prompt/);
 $('context').value='Edit';controls();assert.equal($('prepareFinance').disabled,true);$('context').value=state.org.context;
 state.recovery={id:'r'};controls();assert.equal($('prepareFinance').disabled,true);state.recovery=null;controls();assert.equal($('prepareFinance').disabled,false);
 const saved=[{artifactId:'a'}];state.artifacts=saved;state.artifactEdits.set('a',{body:'retained'});
 $('providerConsent').checked=true;$('includeKnowledge').checked=true;$('brokerMode').checked=true;
 $('prepareFinance').onclick();assert.equal(state.selected,'daniel');assert.equal($('mode').value,'direct');assert.equal(state.skillChoice.daniel,undefined);assert.equal($('prompt').focused,true);assert.match($('prompt').value,/"difference":1000/);assert.match($('prompt').value,/HOLD_MISMATCH/);
 for(const id of ['providerConsent','includeKnowledge','brokerMode'])assert.equal($(id).checked,false);
 assert.equal(calls.length,1);assert.equal(state.artifacts,saved);assert.equal(state.artifactEdits.get('a').body,'retained');assert.equal($('prepareFinance').disabled,true);
 const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
 const model={id:'fixture:free',context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
 let captured;const r=await runMeeting({mode:'direct',agentId:'daniel',model:model.id,paid:false,history:[],organization:state.org,message:$('prompt').value,artifactMode:true},{library,models:[model],complete:async ({messages})=>{
  captured=messages;
  return {text:JSON.stringify({answer:'Fictional HOLD, reconcile difference and missing statements',artifacts:[]})};
 }});
 assert.equal(r.calls,1);assert.deepEqual(r.errors,[]);assert.equal(r.results[0].receipt.skills[0].id,'statement-variance-reviewer');assert.ok(captured[0].content.includes('PINNED SKILL statement-variance-reviewer@1.1.0'));assert.ok(captured.some(m=>m.content.includes('HOLD_MISMATCH')));const transported=JSON.parse(JSON.parse(captured[1].content).principalQuestion.split('\n').at(-1));assert.equal(transported.checks[1].difference,1000);assert.equal(transported.disposition,'HOLD_MISMATCH');
 enterWorkspace({organization:{id:'org-B',revision:1,name:'Other',context:'Other'},artifacts:[],decisions:[],knowledge:[]});
 assert.equal(financeDraft(),false);assert.equal($('finance-assets').value,'');assert.equal($('financePeriod').value,'');
});


test('strategy brief pins the exact selected revision with no API call and refuses a stale revision',async()=>{
 const {$,state,controls,calls,reviewRecord,reviewDraft,guidedPinCurrent,enterWorkspace}=await setup();
 const old={id:'source-A',title:'Customer observation',body:'Fictional evidence A',active:1,revision:1};
 state.knowledge=[old];$('reviewObjective').value='Improve first value';$('reviewSource').value='source-A@1';controls();
 assert.equal(reviewRecord().disposition,'HOLD_INCOMPLETE');assert.equal(reviewDraft(),true);
 state.knowledge=[{...old,revision:2,body:'Fictional evidence B'}];controls();
 assert.equal($('reviewSource').value,'source-A@1');assert.equal($('prepareReview').disabled,true);assert.match($('reviewStatus').textContent,/revision changed/);
 $('reviewSource').value='source-A@2';for(const k of ['Evidence','Options','Outcome','Guardrail','Dependencies'])$('review'+k).value='Fictional '+k;controls();assert.equal(reviewRecord().disposition,'REVIEW_REQUIRED');
 const saved=[{artifactId:'existing'}];state.artifacts=saved;state.artifactEdits.set('existing',{body:'keep'});
 $('prepareReview').onclick();assert.equal($('mode').value,'council');assert.equal(state.selected,'alex');assert.deepEqual($('inviteList').children.map(l=>l.children[0]).filter(e=>e.checked).map(e=>e.value),['nadia']);
 assert.equal(state.guidedPin.organizationId,'org-A');assert.deepEqual(state.guidedPin.ref,{kind:'document',sourceId:'source-A',revision:2});assert.equal(guidedPinCurrent(),true);assert.equal($('includeKnowledge').checked,true);assert.equal($('includeKnowledge').disabled,true);assert.equal($('brokerMode').checked,false);assert.equal($('providerConsent').checked,false);
 assert.match($('prompt').value,/roadmap change/);assert.doesNotMatch($('prompt').value,/Fictional evidence B/);assert.equal(calls.length,1);assert.equal(state.artifacts,saved);assert.equal(state.artifactEdits.get('existing').body,'keep');
 state.knowledge[0].active=0;controls();assert.equal(guidedPinCurrent(),false);assert.equal($('send').disabled,true);assert.match($('pinnedKnowledgeNotice').textContent,/Sending is blocked/);
 enterWorkspace({organization:{id:'org-B',revision:1,name:'Other',context:'Other'},artifacts:[],decisions:[],knowledge:[]});assert.equal(state.guidedPin,null);assert.equal(reviewDraft(),false);assert.equal($('includeKnowledge').checked,false);
});
test('supplier brief selects assurance, technology, and operating owners and preserves missing evidence as HOLD',async()=>{
 const {$,state,controls,calls,reviewRecord}=await setup();
 $('reviewKind').value='supplier';$('reviewObjective').value='Fictional replacement vendor';controls();
 const r=reviewRecord();assert.equal(r.disposition,'HOLD_INCOMPLETE');assert.ok(r.unknown.includes('selected-source'));
 state.agents=state.agents.filter(a=>a.id!=='samira');controls();assert.equal($('prepareReview').disabled,true);assert.match($('reviewStatus').textContent,/complete advisory council/);
 state.agents.push({id:'samira',name:'Samira',skills:[],crossoverSkills:[]});controls();$('prepareReview').onclick();
 assert.deepEqual($('inviteList').children.map(l=>l.children[0]).filter(e=>e.checked).map(e=>e.value),['morgan','adrian','samira']);
 assert.match($('prompt').value,/continuity brief/);assert.match($('prompt').value,/HOLD_INCOMPLETE/);assert.equal(state.guidedPin,null);assert.equal($('includeKnowledge').checked,false);assert.equal(calls.length,1);
});
