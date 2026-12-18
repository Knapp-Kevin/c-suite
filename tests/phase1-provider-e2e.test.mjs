import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {selectProvider,inferencePlan,anthropicCatalogJson} from '../src/providers.mjs';
import {runMeeting} from '../src/meeting.mjs';

function makeAnthropicFetcher(secretKey,{failComplete=false}={}){
 const calls=[];
 const fetcher=async(url,init)=>{
  calls.push({url,method:init?.method,headers:init?.headers,body:init?.body?JSON.parse(init.body):null});
  assert.equal(init.headers['x-api-key'],secretKey);
  if(url.includes('/models/')){
   const id=decodeURIComponent(url.split('/models/')[1]);
   return new Response(JSON.stringify({id}),{status:200,headers:{'Content-Type':'application/json'}});
  }
  if(failComplete)return new Response(JSON.stringify({error:{type:'api_error',message:'Upstream 503'}}),{status:503});
  const body=JSON.parse(init.body);
  return new Response(JSON.stringify({
   id:'msg_fixture',
   type:'message',
   role:'assistant',
   model:body.model,
   stop_reason:'end_turn',
   content:[{type:'text',text:'Executive memo from '+body.model}],
   usage:{input_tokens:120,output_tokens:45}
  }),{status:200,headers:{'Content-Type':'application/json'}});
 };
 return {fetcher,calls};
}

function makeOpenRouterFetcher(){
 const calls=[];
 const fetcher=async(url,init)=>{
  calls.push({url,method:init?.method});
  if(url.endsWith('/models')){
   return new Response(JSON.stringify({data:[
    {id:'meta-llama/llama-3.3-70b-instruct:free',context_length:128000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}}
   ]}),{status:200,headers:{'Content-Type':'application/json'}});
  }
  return new Response(JSON.stringify({
   model:'meta-llama/llama-3.3-70b-instruct:free',
   choices:[{finish_reason:'stop',message:{content:'CFO free-tier analysis'}}],
   usage:{prompt_tokens:80,completion_tokens:30,cost:0}
  }),{status:200,headers:{'Content-Type':'application/json'}});
 };
 return {fetcher,calls};
}

test('Phase 1 synthetic E2E: Anthropic Haiku/Sonnet/Opus + custom IDs, mixed OpenRouter council, consent boundaries, no fallback, and no key leak',async()=>{
 const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
 const antKey='sk-ant-fixture-never-leak-987654';
 const orKey='sk-or-fixture-never-leak-123456';
 const env={
  OPENROUTER_API_KEY:orKey,
  C_SUITE_OPENROUTER_FREE_ONLY:'1',
  ANTHROPIC_API_KEY:antKey,
  ANTHROPIC_MODEL_IDS:'claude-sonnet-4-6'
 };

 // 1. Without allowPaid/paid/consent, Anthropic route fails closed
 assert.throws(()=>inferencePlan({
  mode:'direct',agentId:'alex',message:'Hi',
  officerInference:{alex:{provider:'anthropic',model:'claude-sonnet-5-5'}}
 },library.agents.keys(),false),/paid inference opt-in/);

 // 2. With allowPaid + paid + allowProviderSharing, mixed Anthropic + OpenRouter council succeeds
 const {fetcher:antFetch}=makeAnthropicFetcher(antKey);
 const {fetcher:orFetch}=makeOpenRouterFetcher();
 const antAdapter=selectProvider('anthropic',env,antFetch);
 const orAdapter=selectProvider('openrouter',env,orFetch);
 const antModels=await antAdapter.models();
 assert.deepEqual(antModels.map(m=>m.id),['claude-sonnet-5-5','claude-haiku-5-5','claude-opus-5-5','claude-sonnet-4-6']);
 const orModels=await orAdapter.models();
 assert.equal(orModels[0].id,'meta-llama/llama-3.3-70b-instruct:free');

 const input={
  mode:'council',
  agentId:'alex',
  model:'claude-opus-5-5',
  participants:['daniel'],
  organization:{name:'Northstar Advisory',context:'B2B SaaS financial review'},
  message:'Assess Q4 cash runway and pricing.',
  paid:true,
  allowProviderSharing:true,
  officerInference:{
   alex:{provider:'anthropic',model:'claude-opus-5-5'},
   daniel:{provider:'openrouter',model:'meta-llama/llama-3.3-70b-instruct:free'}
  }
 };
 const plan=inferencePlan(input,library.agents.keys(),true);
 assert.deepEqual(plan.destinations,['anthropic','openrouter']);

 const resolveInference=async id=>{
  const route=plan.routes[id];
  const adapter=route.provider==='anthropic'?antAdapter:orAdapter;
  const models=route.provider==='anthropic'?antModels:orModels;
  return {
   provider:route.provider,
   model:models.find(m=>m.id===route.model),
   complete:args=>adapter.complete(args)
  };
 };

 const result=await runMeeting(input,{library,resolveInference,allowPaid:true});
 assert.ok(result.results.length>=1);
 const directDaniel=await runMeeting({
  mode:'direct',
  agentId:'daniel',
  model:'meta-llama/llama-3.3-70b-instruct:free',
  organization:{name:'Northstar Advisory',context:'B2B SaaS financial review'},
  message:'Review Q4 cash runway.',
  paid:false,
  allowProviderSharing:false,
  officerInference:{daniel:{provider:'openrouter',model:'meta-llama/llama-3.3-70b-instruct:free'}}
 },{library,resolveInference,allowPaid:true});
 assert.equal(directDaniel.results[0].id,'daniel');
 assert.ok(directDaniel.results[0].text.includes('CFO free-tier analysis'));
 const directAlex=await runMeeting({
  mode:'direct',
  agentId:'alex',
  model:'claude-opus-5-5',
  organization:{name:'Northstar Advisory',context:'B2B SaaS financial review'},
  message:'Synthesize Q4 runway priorities.',
  paid:true,
  allowProviderSharing:true,
  officerInference:{alex:{provider:'anthropic',model:'claude-opus-5-5'}}
 },{library,resolveInference,allowPaid:true});
 assert.equal(directAlex.results[0].id,'alex');
 assert.ok(directAlex.results[0].text.includes('claude-opus-5-5'));
 const serialized=JSON.stringify({result,directDaniel,directAlex});
 assert.ok(!serialized.includes(antKey),'Anthropic key must never appear in meeting result');
 assert.ok(!serialized.includes(orKey),'OpenRouter key must never appear in meeting result');

 // 3. Upstream 503 on Anthropic fails closed with zero fallback to OpenRouter
 const {fetcher:failAntFetch,calls:failCalls}=makeAnthropicFetcher(antKey,{failComplete:true});
 const failAnt=selectProvider('anthropic',{...env,ANTHROPIC_MODELS_JSON:anthropicCatalogJson()},failAntFetch);
 await assert.rejects(()=>failAnt.complete({model:'claude-haiku-5-5',messages:[{role:'user',content:'Hello'}],maxTokens:64,freeOnly:false}),/request failed \(503\)/);
 assert.equal(failCalls.length,1);

 // 4. Pre-aborted AbortController cancels before dispatch
 const ac=new AbortController();
 ac.abort();
 await assert.rejects(()=>antAdapter.complete({model:'claude-haiku-5-5',messages:[{role:'user',content:'Hello'}],maxTokens:64,freeOnly:false,signal:ac.signal}),/cancelled/i);
});
