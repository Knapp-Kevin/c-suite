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
