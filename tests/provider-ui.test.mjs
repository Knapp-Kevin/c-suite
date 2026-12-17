import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.textContent='';this.attributes={}}
 append(...items){this.children.push(...items);if(this.tag==='select'&&!this.value&&items[0]?.value)this.value=items[0].value}
 replaceChildren(...items){this.children=items;this.value='';if(this.tag==='select'&&items[0]?.value)this.value=items[0].value}
 get options(){return this.children}
 setAttribute(key,value){this.attributes[key]=value}
 addEventListener(){}
}

test('provider status, OpenRouter search, bulk executive assignment, and usage/cost display',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element(id.includes('model')&&!id.includes('Search')||id.startsWith('route')&&!id.includes('Search')&&!id.includes('Count')&&!id.includes('Assignments')?'select':'div'));return ids.get(id)};
 for(const sel of ['model','routeOfficer','routeProvider','routeModel'])$(sel).tag='select';
 const agents=['alex','daniel','elena','marcus','nadia','morgan','adrian','samira','viktor'].map(id=>({id,name:id[0].toUpperCase()+id.slice(1),role:id,tagline:'',version:'1.0.0',skills:[],crossoverSkills:[]}));
 const document={getElementById:$,createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>[]};
 let failAnthropic=false;
 const fetch=async url=>{
  if(url==='/api/config')return {ok:true,json:async()=>({allowPaid:true,hasKey:true,providers:[{id:'openrouter',label:'OpenRouter',hasKey:true,paidOnly:false},{id:'openai',label:'OpenAI',hasKey:false,paidOnly:true},{id:'anthropic',label:'Claude (Anthropic)',hasKey:true,paidOnly:true}],agents})};
  if(url==='/api/models')return {ok:true,json:async()=>({provider:'openrouter',models:[{id:'openrouter/free',context_length:128000,pricing:{prompt:'0',completion:'0'},free:true},{id:'qwen/qwen3:free',context_length:32000,pricing:{prompt:'0',completion:'0'},free:true}]})};
  if(url==='/api/models?provider=anthropic'){
   if(failAnthropic)return {ok:false,json:async()=>({error:'Invalid API key'})};
   return {ok:true,json:async()=>({provider:'anthropic',models:[{id:'claude-sonnet-5-5',context_length:1000000,pricing:{prompt:'0.000002',completion:'0.000010'},free:false}]})};
  }
  return {ok:true,json:async()=>({})};
 };
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,append}=await new AF('document','fetch','confirm',source+'\nreturn {state,append};')(document,fetch,()=>true);

 // Initial status: OpenRouter verified from startup refresh, OpenAI not configured, Anthropic configured/unverified
 const statusLines=()=>$('providerStatus').children.map(c=>c.textContent);
 assert.ok(statusLines().some(t=>t.includes('OpenRouter · Verified · 2 eligible model(s)')));
 assert.ok(statusLines().some(t=>t.includes('OpenAI · Not configured (no API key)')));
 assert.ok(statusLines().some(t=>t.includes('Claude (Anthropic) · Configured · unverified')));

 // OpenRouter search filters default models and preserves selection if still matching
 $('modelSearch').value='qwen';
 $('modelSearch').oninput();
 assert.deepEqual($('model').options.map(o=>o.value),['qwen/qwen3:free']);
 $('modelSearch').value='';
 $('modelSearch').oninput();
 assert.equal($('model').options.length,2);

 // Failed Claude catalog load marks Verification failed
 $('routeProvider').value='anthropic';
 failAnthropic=true;
 await $('loadRouteModels').onclick();
 assert.ok(statusLines().some(t=>t.includes('Claude (Anthropic) · Verification failed · Invalid API key')));

 // Successful Claude catalog load marks Verified and enables Assign to all executives
 failAnthropic=false;
 await $('loadRouteModels').onclick();
 assert.ok(statusLines().some(t=>t.includes('Claude (Anthropic) · Verified · 1 eligible model(s)')));
 $('routeModel').value='claude-sonnet-5-5';
 $('saveAllRoutes').onclick();
 assert.equal(Object.keys(state.officerInference).length,9);
 assert.ok(Object.values(state.officerInference).every(r=>r.provider==='anthropic'&&r.model==='claude-sonnet-5-5'&&r.verified===true&&r.paid===true));
 assert.equal($('providerConsent').checked,false);

 // Readiness requires organization, Allow paid inference, and provider sharing consent
 state.org={name:'Example Co',context:'Test context'};
 $('org').value='Example Co';$('context').value='Test context';
 $('paid').checked=false;
 const controlsBefore=()=>{$('modelSearch').oninput();return $('send').disabled};
 assert.equal(controlsBefore(),true);
 $('paid').checked=true;$('providerConsent').checked=true;
 assert.equal(controlsBefore(),false);

 // Usage and cost display: shows tokens and cost when provided, omits cost when null
 $('messages').replaceChildren();
 append('officer','alex','With cost',{provider:'openrouter',actualModel:'openrouter/free',phase:'response',finishReason:'stop',usage:{prompt_tokens:120,completion_tokens:45,cost:0}});
 const b1=$('messages').children[0].children.map(c=>c.textContent);
 assert.ok(b1.some(t=>t==='Tokens: 120 in / 45 out · Cost: free ($0)'));

 append('officer','alex','Null cost',{provider:'anthropic',actualModel:'claude-sonnet-5-5',phase:'response',finishReason:'stop',usage:{input_tokens:200,output_tokens:50,cost:null}});
 const b2=$('messages').children[1].children.map(c=>c.textContent);
 assert.ok(b2.some(t=>t==='Tokens: 200 in / 50 out'));
 assert.ok(!b2.some(t=>t.includes('Cost:')));
});
