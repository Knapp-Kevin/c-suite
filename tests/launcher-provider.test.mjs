import test from 'node:test';
import assert from 'node:assert/strict';
import {selectProvider} from '../src/providers.mjs';

test('Claude opt-in cannot unlock paid OpenRouter routes in the interactive launcher',async()=>{
 const env={OPENROUTER_API_KEY:'fixture',ALLOW_PAID_MODELS:'1',C_SUITE_OPENROUTER_FREE_ONLY:'1'};
 const models=[{id:'sample:free',pricing:{prompt:0,completion:0}},{id:'paid',pricing:{prompt:1,completion:1}},{id:'paid:free',pricing:{prompt:1,completion:1}}];
 let calls=0;
 const router=selectProvider('openrouter',env,async url=>{
  calls++;assert.ok(url.endsWith('/models'));return Response.json({data:models});
 });
 assert.deepEqual(await router.models(),models.slice(0,1));
 await assert.rejects(router.complete({model:'paid',maxTokens:5,messages:[],freeOnly:false}),/Free-only/);
 assert.equal(calls,1);
});

test('explicit OpenRouter rate ceilings filter the catalog and travel to the provider',async()=>{
 const env={OPENROUTER_API_KEY:'fixture',ALLOW_PAID_MODELS:'1',C_SUITE_OPENROUTER_MAX_USD_PER_M:'{"prompt":2,"completion":10}'};
 const models=[{id:'sample:free',pricing:{prompt:0,completion:0}},{id:'paid',pricing:{prompt:'0.000002',completion:'0.000010'}},{id:'expensive',pricing:{prompt:'0.000003',completion:'0.000010'}},{id:'fee',pricing:{prompt:0,completion:0,request:1}}];
 let body;
 const router=selectProvider('openrouter',env,async(url,init)=>{
  if(url.endsWith('/models'))return Response.json({data:models});
  body=JSON.parse(init.body);
  return Response.json({model:body.model,choices:[{message:{content:'fixture'},finish_reason:'stop'}],usage:{cost:body.model==='paid'?0.001:0}});
 });
 assert.deepEqual(await router.models(),models.slice(0,2));
 await router.complete({model:'paid',maxTokens:5,messages:[],freeOnly:false});
 assert.deepEqual(body.provider.max_price,{prompt:2,completion:10,request:0,image:0});
 await router.complete({model:'sample:free',maxTokens:5,messages:[],freeOnly:true});
 assert.deepEqual(body.provider.max_price,{prompt:0,completion:0,request:0,image:0});
 for(const value of ['junk','null','{}','{"prompt":-1,"completion":10}','{"prompt":2,"completion":"10"}'])assert.throws(()=>selectProvider('openrouter',{...env,C_SUITE_OPENROUTER_MAX_USD_PER_M:value}),/rate ceilings/);
});
