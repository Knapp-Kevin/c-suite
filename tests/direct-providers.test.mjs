import test from 'node:test';
import assert from 'node:assert/strict';
import {directProvider,directCatalog} from '../src/direct-provider.mjs';
import {inferencePlan} from '../src/providers.mjs';
const id='fixture-model',catalog=JSON.stringify([{id,context_length:100000,pricing:{prompt:'0.000001',completion:'0.000002'}}]);
test('explicit officer routes require consent and paid authorization',()=>{
 const input={mode:'chair',agentId:'alex',model:'default:free',paid:true,officerInference:{alex:{provider:'openai',model:id},daniel:{provider:'anthropic',model:id}}};
 assert.throws(()=>inferencePlan(input,['alex','daniel','elena'],true),/consent/);
 assert.throws(()=>inferencePlan({...input,allowProviderSharing:true},['alex','daniel','elena'],false),/paid/);
 const p=inferencePlan({...input,allowProviderSharing:true},['alex','daniel','elena'],true);
 assert.equal(p.routes.alex.provider,'openai');assert.equal(p.routes.daniel.provider,'anthropic');assert.equal(p.routes.elena.provider,'openrouter');
 assert.throws(()=>inferencePlan({...input,officerInference:{unknown:{provider:'openai',model:id}}},['alex'],true),/assignment/);
 assert.throws(()=>directCatalog('[{"id":"x","context_length":100000,"pricing":{"prompt":false,"completion":0}}]'),/metadata/);
});
test('direct adapters send correct request shapes and reject truncation',async()=>{
 for(const kind of ['openai','anthropic']){
  const calls=[],fetcher=async(url,init)=>{calls.push({url,init});return {ok:true,json:async()=>url.includes('/models/')?{id}:kind==='openai'?{model:id,status:'completed',output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:'advice'}]}],usage:{input_tokens:12,output_tokens:3}}:{model:id,role:'assistant',stop_reason:'end_turn',content:[{type:'text',text:'advice'}],usage:{input_tokens:12,output_tokens:3}}}};
  const p=directProvider(kind,'fake',catalog,fetcher);assert.equal((await p.models())[0].id,id);
  const req={model:id,messages:[{role:'system',content:'policy'},{role:'user',content:'question'}],maxTokens:500,freeOnly:false};
  await assert.rejects(p.complete({...req,freeOnly:true}),/paid/);const response=await p.complete(req);assert.equal(response.text,'advice');assert.equal(response.usage.cost,null);
  const b=JSON.parse(calls[1].init.body);assert.equal(b.model,id);
  if(kind==='openai'){assert.equal(b.store,false);assert.deepEqual(b.tools,[]);assert.equal(b.input.length,2)}else{assert.equal(b.system,'policy');assert.equal(b.messages.length,1);assert.equal(calls[1].init.headers['x-api-key'],'fake')}
  const bad=directProvider(kind,'fake',catalog,async()=>({ok:true,json:async()=>kind==='openai'?{status:'incomplete'}:{stop_reason:'max_tokens'}}));await assert.rejects(bad.complete(req),/finish normally/);
 }
});
