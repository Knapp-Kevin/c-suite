import test from 'node:test';
import assert from 'node:assert/strict';
import {selectProvider,anthropicCatalogJson,DEFAULT_ANTHROPIC_MODELS,providerInfo} from '../src/providers.mjs';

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

test('anthropicCatalogJson builds Haiku/Sonnet/Opus 5.5 defaults plus validated extra exact IDs',()=>{
 const defaults=JSON.parse(anthropicCatalogJson());
 assert.deepEqual(defaults.map(m=>m.id),DEFAULT_ANTHROPIC_MODELS.map(m=>m.id));
 assert.ok(defaults.some(m=>m.id==='claude-haiku-5-5')&&defaults.some(m=>m.id==='claude-sonnet-5-5')&&defaults.some(m=>m.id==='claude-opus-5-5'));
 const extended=JSON.parse(anthropicCatalogJson(' claude-sonnet-5-5 , claude-custom-1 , '));
 assert.deepEqual(extended.map(m=>m.id),[...DEFAULT_ANTHROPIC_MODELS.map(m=>m.id),'claude-custom-1']);
 assert.throws(()=>anthropicCatalogJson('bad id with spaces'),/Invalid Anthropic model ID/);
 assert.throws(()=>anthropicCatalogJson('claude-sonnet-5-5:free'),/Invalid Anthropic model ID/);
});

test('selectProvider for anthropic accepts ANTHROPIC_MODEL_IDS without manual JSON',async()=>{
 const env={ANTHROPIC_API_KEY:'fixture',ANTHROPIC_MODEL_IDS:'claude-custom-2'};
 const info=providerInfo(env).find(p=>p.id==='anthropic');
 assert.equal(info.hasKey,true);assert.equal(info.catalogConfigured,true);
 const p=selectProvider('anthropic',env,async url=>{
  if(url.endsWith('/models/claude-sonnet-5-5'))return Response.json({id:'claude-sonnet-5-5'});
  if(url.endsWith('/models/claude-custom-2'))return Response.json({id:'claude-custom-2'});
  return new Response('',{status:404});
 });
 const models=await p.models();
 assert.deepEqual(models.map(m=>m.id),['claude-sonnet-5-5','claude-custom-2']);
});
