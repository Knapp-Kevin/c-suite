import test from 'node:test';
import assert from 'node:assert/strict';
import {selectProvider} from '../src/providers.mjs';
const free='fixture/model:free',paid='fixture-model',catalog=JSON.stringify([{id:paid,context_length:100000,pricing:{prompt:'0.000001',completion:'0.000002'}}]);
const env={OPENROUTER_API_KEY:'fixture',OPENAI_API_KEY:'fixture',ANTHROPIC_API_KEY:'fixture',OPENAI_MODELS_JSON:catalog,ANTHROPIC_MODELS_JSON:catalog};
const kinds=['openrouter','openai','anthropic'];
const request=kind=>({model:kind==='openrouter'?free:paid,messages:[{role:'user',content:'Fictional input'}],maxTokens:100,freeOnly:kind==='openrouter'});
const response=kind=>kind==='openrouter'?{model:free,choices:[{finish_reason:'stop',message:{role:'assistant',content:'advice'}}],usage:{cost:0}}:kind==='openai'?{model:paid,status:'completed',output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:'advice'}]}],usage:{input_tokens:5,output_tokens:2}}:{model:paid,role:'assistant',stop_reason:'end_turn',content:[{type:'text',text:'advice'}],usage:{input_tokens:5,output_tokens:2}};
test('all adapters deny invalid requests and missing paid authorization before fetch',async()=>{
 for(const kind of kinds){let calls=0;const p=selectProvider(kind,env,async()=>{calls++;return Response.json(response(kind))});const req=request(kind);
  for(const patch of [{freeOnly:undefined},{freeOnly:'false'},{maxTokens:0},{maxTokens:NaN},{messages:[null]},{messages:[{role:'tool',content:'x'}]}])await assert.rejects(p.complete({...req,...patch}),{status:kind!=='openrouter'&&Object.hasOwn(patch,'freeOnly')?403:400});
  if(kind==='openrouter')await assert.rejects(p.complete({...req,model:paid}),{status:403});else await assert.rejects(p.complete({...req,model:'unlisted'}),{status:400});assert.equal(calls,0);
 }
});
test('all adapters refuse redirects, rate limits, malformed JSON and model substitution',async()=>{
 for(const kind of kinds){const req=request(kind);let calls=0;
  const p=selectProvider(kind,env,async(url,init)=>{calls++;assert.equal(init.redirect,'error');assert.equal(init.signal.aborted,false);assert.match(url,/^https:\/\//);return Response.json(response(kind))});assert.equal((await p.complete(req)).text,'advice');assert.equal(calls,1);
  for(const status of [301,404,429,500])await assert.rejects(selectProvider(kind,env,async()=>new Response('',{status})).complete(req),{status:status===429?429:502});
  await assert.rejects(selectProvider(kind,env,async()=>new Response('{invalid')).complete(req),{status:502});
  await assert.rejects(selectProvider(kind,env,async()=>Response.json({...response(kind),model:'substituted'})).complete(req),/Unexpected actual model/);
 }
});
test('all adapters cancel before dispatch, during fetch and during response decode',async()=>{
 for(const kind of kinds){const req=request(kind);const before=new AbortController();before.abort();let calls=0;
  await assert.rejects(selectProvider(kind,env,async()=>{calls++;return Response.json(response(kind))}).complete({...req,signal:before.signal}),{status:409});assert.equal(calls,0);
  const active=new AbortController();const p=selectProvider(kind,env,async(url,init)=>{calls++;assert.equal(init.signal.aborted,false);active.abort();assert.equal(init.signal.aborted,true);throw Error('aborted')});await assert.rejects(p.complete({...req,signal:active.signal}),{status:409});assert.equal(calls,1);
  const late=new AbortController();const q=selectProvider(kind,env,async()=>({ok:true,json:async()=>{late.abort();return response(kind)}}));await assert.rejects(q.complete({...req,signal:late.signal}),{status:409});
 }
});
test('all adapters reject a native timeout without accepting a result',async(t)=>{
 const timeout=AbortSignal.timeout.bind(AbortSignal);t.mock.method(AbortSignal,'timeout',ms=>{assert.equal(ms,60000);return timeout(5)});
 for(const kind of kinds){let calls=0;const p=selectProvider(kind,env,async(url,init)=>{calls++;return new Promise((resolve,reject)=>{const keepAlive=setTimeout(()=>reject(Error('fixture deadline')),1000);init.signal.addEventListener('abort',()=>{clearTimeout(keepAlive);assert.equal(init.signal.reason.name,'TimeoutError');reject(Error('timed out'))},{once:true})})});await assert.rejects(p.complete(request(kind)),{status:502});assert.equal(calls,1)}
});
test('malformed tool outputs, refusal and null content blocks are not advice',async()=>{
 for(const kind of kinds){const req=request(kind),invalid=[];
  if(kind==='openrouter'){for(const patch of [{role:'tool'},{tool_calls:{}},{tool_calls:[{}]},{function_call:false},{refusal:'Denied'}]){const r=response(kind);Object.assign(r.choices[0].message,patch);invalid.push(r)}}
  if(kind==='openai'){for(const output of [[null],[{type:'function_call'}],[{type:'message',role:'assistant',status:'completed',content:[null]}]])invalid.push({...response(kind),output})}
  if(kind==='anthropic'){for(const content of [[null],[{type:'tool_use'}],[{type:'thinking',thinking:'private'}]])invalid.push({...response(kind),content})}
  for(const r of invalid)await assert.rejects(selectProvider(kind,env,async()=>Response.json(r)).complete(req),{status:502});
  const r=response(kind);delete r.usage;if(kind==='openrouter')await assert.rejects(selectProvider(kind,env,async()=>Response.json(r)).complete(req),/Free-mode cost/);else assert.equal((await selectProvider(kind,env,async()=>Response.json(r)).complete(req)).usage,null);
 }
});
