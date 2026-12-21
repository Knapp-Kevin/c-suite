import test from 'node:test';
import assert from 'node:assert/strict';
import {providerSmoke} from '../src/provider-smoke.mjs';
const id='fixture:free',model={id,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const artifact={schemaVersion:1,type:'chart',title:'Fictional',evidenceStatus:'hypothetical',sources:[],chartType:'bar',unit:'units',data:[{label:'A',value:2},{label:'B',value:3}]};
const reply={model:id,finishReason:'stop',usage:{cost:0,prompt_tokens:12,completion_tokens:30},text:JSON.stringify({answer:'Fictional chart',artifacts:[artifact]})};
test('single-call smoke checks exact model, cost and chart data',async()=>{
 let calls=0;const result=await providerSmoke({models:async()=>[model],complete:async req=>{calls++;assert.equal(req.model,id);assert.equal(req.freeOnly,true);assert.equal(req.maxTokens,400);return reply}},id);assert.equal(calls,1);assert.equal(result.reportedCost,0);assert.equal(result.artifactContract,'PASS');assert.equal(result.actualModel,id);assert.equal(result.inputTokens,12);
});
test('smoke rejects unsafe catalog before completion and incorrect receipts afterward',async()=>{
 const noDispatch=async()=>assert.fail('must not dispatch');for(const models of [[],[model,model],[{...model,pricing:{prompt:'0',completion:'0.001'}}],[{...model,architecture:{input_modalities:['image'],output_modalities:['text']}}]])await assert.rejects(providerSmoke({models:async()=>models,complete:noDispatch},id),/unavailable/);
 await assert.rejects(providerSmoke({models:async()=>assert.fail('must not query'),complete:noDispatch},'openrouter/free'),/Exact/);
 for(const bad of [{...reply,model:'other:free'},{...reply,usage:null},{...reply,usage:{cost:0.01}},{...reply,finishReason:'length'},{...reply,text:JSON.stringify({answer:'Wrong values',artifacts:[{...artifact,data:[{label:'A',value:9}]}]})}]){let calls=0;await assert.rejects(providerSmoke({models:async()=>[model],complete:async()=>{calls++;return bad}},id));assert.equal(calls,1)}
});
test('smoke and consultations require actual text modality arrays before dispatch',async()=>{
 for(const field of ['input_modalities','output_modalities']){
  for(const value of ['text','nontext',{},null]){
   let calls=0;
   const malformed={...model,architecture:{...model.architecture,[field]:value}};
   await assert.rejects(providerSmoke({models:async()=>[malformed],complete:async()=>{calls++;return reply}},id),/unavailable/);
   assert.equal(calls,0);
  }
 }
});

test('local smoke requires completed generation and cannot certify cloud billing',async()=>{
 const local={...model,id:'chat',context_length:65536,priceSource:'local-ipc'};
 const response={...reply,model:'chat',finishReason:'unknown',finished:true,usage:{completion_tokens:30}};
 const adapter={models:async()=>[local],complete:async()=>response};
 const r=await providerSmoke(adapter,'chat','ggcore');
 assert.equal(r.provider,'ggcore');
 assert.equal(r.reportedCost,null);
 assert.equal(r.finishReason,'unknown');
 await assert.rejects(providerSmoke(adapter,'chat'));
 for(const patch of [{finished:false},{model:'other'},{usage:{completion_tokens:30,cost:1}}]){
  await assert.rejects(providerSmoke({...adapter,complete:async()=>({...response,...patch})},'chat','ggcore'));
 }
});

test('provider selection fails closed without local credentials or with an unknown provider',async()=>{
 const {qualificationProvider}=await import('../src/qualification-provider.mjs');
 assert.throws(()=>qualificationProvider({C_SUITE_EVAL_PROVIDER:'ggcore',OPENROUTER_API_KEY:'fixture'}),/session token/);
 assert.throws(()=>qualificationProvider({C_SUITE_EVAL_PROVIDER:'gg-core',OPENROUTER_API_KEY:'fixture'}),/Select ggcore or openrouter/);
});
