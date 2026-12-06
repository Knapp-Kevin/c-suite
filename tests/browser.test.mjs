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
}

test('browser bootstrap, price display, submission and reset regression (DOM fixture)',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element(id==='model'||id==='mode'?'select':'div'));return ids.get(id)};
 $('mode').value='direct';
 const document={getElementById:$,createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),createTextNode:t=>t,querySelectorAll:q=>q==='.officer'?$('board').children:[]};
 const free={id:'fixture/free:free',context_length:100000,pricing:{prompt:'0',completion:'0'},free:true};
 const paid={id:'fixture/paid',context_length:100000,pricing:{prompt:'0.000001',completion:'0.000002'},free:false};
 const calls=[];
 const fetch=async(path,options)=>{
  calls.push({path,options});
  return {ok:true,json:async()=>path==='/api/config'?{agents:[{id:'alex',name:'Alex Mercer',role:'CEO',version:'1',skills:[{id:'decision-record',version:'1',preferenceOptions:{}},{id:'tradeoff',version:'1',preferenceOptions:{}}],crossoverSkills:[{id:'market',version:'1',preferenceOptions:{}}]},{id:'elena',name:'Elena Brooks',role:'CMO',version:'1',skills:[]}],allowPaid:true,hasKey:true}:path==='/api/models'?{models:[free,paid]}:{results:[{id:'alex',text:'fixture reply',assignment:'Fixture question',receipt:{phase:'response',actualModel:free.id},artifacts:[{artifactId:'fixture',officerId:'alex',revision:1,status:'draft',type:'chart',title:'Example',evidenceStatus:'hypothetical',sources:[],chartType:'line',unit:'USD',data:[{label:'Jan',value:0},{label:'Feb',value:null},{label:'Mar',value:10}]}]}],receipts:[],errors:[],calls:1}};
 };
 // Execute trusted checked-in browser source with isolated DOM/network fixtures.
 // The separate node --check gate validates actual module grammar.
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const {state}=await new AsyncFunction('document','fetch','confirm',source+'\nreturn {state};')(document,fetch,()=>true);
 assert.equal($('board').children.length,2);
 assert.deepEqual($('model').children.map(x=>x.value),[free.id]);
 $('paid').checked=true;$('paid').onchange();
 assert.deepEqual($('model').children.map(x=>x.value),[free.id,paid.id]);
 assert.match($('model').children[1].textContent,/USD 1\.00 \/ 2\.00 per M input\/output tokens/);
 $('org').value='Fixture Co';$('apply').onclick();
 assert.equal(state.org.name,'Fixture Co');assert.equal($('send').disabled,false);
 assert.ok($('skillChoice').children.some(x=>x.value==='market'&&x.textContent.startsWith('Crossover')));
 $('skillChoice').value='@adaptive';$('skillChoice').onchange();assert.match($('hint').textContent,/three inference calls/);
 $('skillChoice').value='@indexed';$('skillChoice').onchange();assert.match($('hint').textContent,/two inference calls/);
 $('skillChoice').value='decision-record';$('skillChoice').onchange();
 $('artifactMode').checked=true;$('prompt').value='Fixture question';await $('form').onsubmit({preventDefault(){}});
 assert.equal(calls.filter(x=>x.path==='/api/meeting').length,1);
 assert.equal(state.history.length,2);assert.equal(state.artifacts.length,1);assert.equal($('artifactList').children.length,1);assert.ok($('artifactList').children[0].children.some(x=>x.tag==='svg'));assert.equal(JSON.parse(calls.find(x=>x.path==='/api/meeting').options.body).artifactMode,true);
 assert.deepEqual(JSON.parse(calls.find(x=>x.path==='/api/meeting').options.body).skillIds,['decision-record']);
 assert.ok($('messages').children[1].children.some(x=>x.textContent==='Assignment: Fixture question'));
 assert.deepEqual(state.receipts[0].assignments,[{id:'alex',assignment:'Fixture question',phase:'response'}]);
 $('skillChoice').value='@adaptive';$('skillChoice').onchange();$('prompt').value='Adaptive question';await $('form').onsubmit({preventDefault(){}});
 assert.equal(JSON.parse(calls.filter(x=>x.path==='/api/meeting')[1].options.body).skillMode,'adaptive');
 state.preferences={alex:[{fixture:true}]};$('reset').onclick();
 assert.equal(state.history.length,0);assert.deepEqual(state.preferences,{});assert.deepEqual(state.skillChoice,{});assert.deepEqual(state.artifacts,[]);assert.equal(state.workspace,null);assert.equal($('artifactList').children.length,0);
});
