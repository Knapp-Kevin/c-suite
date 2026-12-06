import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePrice,knownPrice,isFree} from '../src/pricing.mjs';
import {openRouter} from '../src/openrouter.mjs';
const free='fixture/model:free',paid='fixture/model';
const reply=(model=free,cost=0,finish_reason='stop')=>({model,choices:[{finish_reason,message:{content:'advice'}}],usage:{cost}});
const complete=(r,model=free,freeOnly=true)=>openRouter('fixture',async()=>new Response(JSON.stringify(r))).complete({model,messages:[],maxTokens:100,freeOnly});
test('strict decimal pricing rejects coercion, overflow and underflow',()=>{
 for(const x of [false,true,[],{},null,undefined,'',' ','0x0','-1','NaN','1e999','1e-999',Infinity,-1])assert.equal(parsePrice(x),null);
 for(const x of [0,'0','0.00','0e-1000','0.001','1e-6',2])assert.equal(parsePrice(x),Number(x));
 const base={id:free,pricing:{prompt:'0',completion:'0'}};
 assert.equal(isFree(base),true);assert.equal(knownPrice({...base,pricing:{prompt:false,completion:'0'}}),false);assert.equal(isFree({...base,pricing:{prompt:'0',completion:'1e-999'}}),false);assert.equal(isFree({...base,pricing:{prompt:'0',completion:'0',request:[]}}),false);
});
test('provider rejects incomplete, substituted and unaccounted responses',async()=>{
 assert.equal((await complete(reply())).text,'advice');
 assert.equal((await complete(reply(), 'openrouter/free')).model,free);
 for(const reason of ['length','content_filter','tool_calls','error',null])await assert.rejects(complete(reply(free,0,reason)),/finish normally/);
 for(const actual of [paid,'openrouter/free','',null])await assert.rejects(complete(reply(actual), 'openrouter/free'),/Unexpected actual model/);
 await assert.rejects(complete(reply('other/model:free')),/Unexpected actual model/);
 for(const cost of [null,false,[],{},'', '1e-999',.01])await assert.rejects(complete(reply(free,cost)),/Free-mode cost/);
 const noUsage=reply();delete noUsage.usage;await assert.rejects(complete(noUsage),/Free-mode cost/);
 const blank=reply();blank.choices[0].message.content=' ';await assert.rejects(complete(blank),/No usable/);
 const tool=reply();tool.choices[0].message.function_call={name:'fixture'};await assert.rejects(complete(tool),/No usable/);
 assert.equal((await complete(reply(paid,.001),paid,false)).usage.cost,.001);
 await assert.rejects(complete(reply(paid,false),paid,false),/Malformed provider cost/);
 const unknown=reply(paid);delete unknown.usage;assert.equal((await complete(unknown,paid,false)).usage,undefined);
});
