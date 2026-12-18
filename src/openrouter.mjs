import {BoardError} from './errors.mjs';
import {parsePrice} from './pricing.mjs';
import {assertActive,providerSignal} from './meeting-cancellation.mjs';
export function openRouter(key,fetcher=fetch){
 if(!key)throw new BoardError('Set OPENROUTER_API_KEY in .env',503);
 const overrideBase=process.env.C_SUITE_OPENROUTER_BASE_URL;
 if(overrideBase&&!overrideBase.startsWith('http://127.0.0.1:'))throw new BoardError('Invalid loopback OpenRouter base URL',400);
 const baseUrl=(overrideBase||'https://openrouter.ai/api/v1').replace(/\/+$/,'');
 async function req(path,init={},signal){
  assertActive(signal);
  let r;try{r=await fetcher(baseUrl+path,{...init,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},redirect:'error',signal:providerSignal(signal)})}catch{assertActive(signal);throw new BoardError('OpenRouter unavailable or timed out',502)}
  assertActive(signal);
  if(!r.ok)throw new BoardError(r.status===429?'OpenRouter rate limit':'OpenRouter request failed ('+r.status+')',r.status===429?429:502);
  try{const result=await r.json();assertActive(signal);return result}catch{assertActive(signal);throw new BoardError('Invalid provider response',502)}
 }
 return {
  async models({signal}={}){const r=await req('/models',{},signal);if(!Array.isArray(r?.data))throw new BoardError('Model catalog unavailable',502);return r.data},
  async complete({model,messages,maxTokens,freeOnly,signal,maxPrice}){
   if(typeof freeOnly!=='boolean'||typeof model!=='string'||!model.trim()||!Number.isSafeInteger(maxTokens)||maxTokens<1||!Array.isArray(messages)||messages.some(m=>!m||!['system','user','assistant'].includes(m.role)||typeof m.content!=='string'))throw new BoardError('Invalid inference request',400);
   if(freeOnly&&model!=='openrouter/free'&&!model.endsWith(':free'))throw new BoardError('Free-only inference requires a free model ID',403);
   const provider={data_collection:'deny',allow_fallbacks:false,require_parameters:true};if(freeOnly)provider.max_price={prompt:0,completion:0,request:0,image:0};
   else if(maxPrice!==undefined)provider.max_price={prompt:maxPrice.prompt,completion:maxPrice.completion,request:0,image:0};
   const r=await req('/chat/completions',{method:'POST',body:JSON.stringify({model,messages,max_completion_tokens:maxTokens,stream:false,provider,plugins:[{id:'web',enabled:false},{id:'response-healing',enabled:false}],transforms:[]})},signal);
   const c=r?.choices?.[0];
   if(r?.error||!Array.isArray(r?.choices)||r.choices.length!==1||!c||(c.message?.role!==undefined&&c.message.role!=='assistant')||(c.message?.tool_calls!=null&&(!Array.isArray(c.message.tool_calls)||c.message.tool_calls.length!==0))||c.message?.function_call!=null||c.message?.refusal||typeof c.message?.content!=='string'||!c.message.content.trim())throw new BoardError('No usable advisory response',502);
   if(c.finish_reason!=='stop')throw new BoardError('Provider response did not finish normally; no advisory result accepted',502);
   const actual=r.model;
   if(typeof actual!=='string'||!actual.trim()||(model==='openrouter/free'?actual==='openrouter/free'||!actual.endsWith(':free'):actual!==model))throw new BoardError('Unexpected actual model; inspect provider account',502);
   const cost=parsePrice(r.usage?.cost);
   if(freeOnly&&cost!==0)throw new BoardError('Free-mode cost missing, malformed or nonzero; inspect account',502);
   if(!freeOnly&&r.usage?.cost!=null&&cost===null)throw new BoardError('Malformed provider cost; inspect account',502);
   return {text:c.message.content,model:r.model,usage:r.usage,finishReason:c.finish_reason};
  }
 };
}
