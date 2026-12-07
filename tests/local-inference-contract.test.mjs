import test from 'node:test';
import assert from 'node:assert/strict';
import {openRouter} from '../src/openrouter.mjs';

// Research fixture only: models the inspected GG-CORE V1 projection of
// successful Generation results, not native daemon execution or an adapter.
const model = 'fixture/model:free';
const generation = reason => ({text:'Synthetic advisory text', tokens_generated:12, finish_reason:reason});
const projectV1 = ({text,tokens_generated}) => ({type:'inference_response',request_id:1,output:text,tokens_generated,finished:true,error:null});
const payload = (wire, evidence = {}) => ({model:evidence.model, choices:[{finish_reason:evidence.finishReason,message:{role:'assistant',content:wire.output}}], usage:evidence.usage});
const request = {model,messages:[{role:'system',content:'Synthetic policy'},{role:'user',content:'Synthetic question'}],maxTokens:100,freeOnly:true};
function complete(reply, signal) {
  return openRouter('synthetic-key',async()=>Response.json(reply)).complete({...request,signal});
}

test('V1 successful projection cannot distinguish Stop from MaxTokens',()=>{
  const stopped=generation('Stop'), exhausted=generation('MaxTokens');
  assert.notEqual(stopped.finish_reason,exhausted.finish_reason);
  assert.deepEqual(projectV1(stopped),projectV1(exhausted));
});
test('context room may limit output below requested max tokens',()=>{
  // GGUF backend limit is min(requested, context room); a full context can
  // exhaust generation early relative to the requested max.
  const contextRoom=12, requested=request.maxTokens;
  assert.equal(Math.min(requested,contextRoom),generation('MaxTokens').tokens_generated);
  assert.ok(projectV1(generation('MaxTokens')).tokens_generated<requested);
});
test('unchanged hosted boundary refuses absent and non-stop completion evidence',async()=>{
  const wire=projectV1(generation('MaxTokens'));
  for(const finishReason of [undefined,null,'length','max_tokens']){
    await assert.rejects(complete(payload(wire,{model,finishReason,usage:{cost:0}})),/finish normally/);
  }
});
test('unchanged hosted boundary refuses missing or substituted model identity',async()=>{
  const wire=projectV1(generation('Stop'));
  for(const actual of [undefined,'other/model:free']){
    await assert.rejects(complete(payload(wire,{model:actual,finishReason:'stop',usage:{cost:0}})),/Unexpected actual model/);
  }
});
test('unchanged free hosted boundary refuses unknown or nonzero cost',async()=>{
  const wire=projectV1(generation('Stop'));
  for(const usage of [undefined,{cost:null},{cost:0.01}]){
    await assert.rejects(complete(payload(wire,{model,finishReason:'stop',usage})),/Free-mode cost/);
  }
});
test('fully evidenced synthetic hosted response passes but late cancellation does not',async()=>{
  const wire=projectV1(generation('Stop'));
  const reply=payload(wire,{model,finishReason:'stop',usage:{cost:0}});
  assert.equal((await complete(reply)).finishReason,'stop');
  const controller=new AbortController();
  const provider=openRouter('synthetic-key',async()=>{controller.abort();return Response.json(reply)});
  await assert.rejects(provider.complete({...request,signal:controller.signal}),/Meeting cancelled/);
});
