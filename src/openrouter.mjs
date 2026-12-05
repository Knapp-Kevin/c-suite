import {BoardError} from './meeting.mjs';
export function openRouter(key,fetcher=fetch){
 if(!key)throw new BoardError('Set OPENROUTER_API_KEY in .env',503);
 async function req(path,init={}){
  let r;try{r=await fetcher('https://openrouter.ai/api/v1'+path,{...init,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},signal:AbortSignal.timeout(60000)})}catch{throw new BoardError('OpenRouter unavailable or timed out',502)}
  if(!r.ok)throw new BoardError(r.status===429?'OpenRouter rate limit':'OpenRouter request failed ('+r.status+')',r.status===429?429:502);
  try{return await r.json()}catch{throw new BoardError('Invalid provider response',502)}
 }
 return {
  async models(){const r=await req('/models');if(!Array.isArray(r.data))throw new BoardError('Model catalog unavailable',502);return r.data},
  async complete({model,messages,maxTokens,freeOnly}){
   const provider={data_collection:'deny',allow_fallbacks:false,require_parameters:true};if(freeOnly)provider.max_price={prompt:0,completion:0,request:0,image:0};
   const r=await req('/chat/completions',{method:'POST',body:JSON.stringify({model,messages,max_completion_tokens:maxTokens,stream:false,provider,plugins:[{id:'web',enabled:false},{id:'response-healing',enabled:false}],transforms:[]})});
   const c=r.choices?.[0];
   if(r.error||!c||c.message?.tool_calls?.length||typeof c.message?.content!=='string')throw new BoardError('No usable advisory response',502);
   if(freeOnly&&r.usage?.cost!=null&&Number(r.usage.cost)!==0)throw new BoardError('Nonzero reported cost in free mode; inspect account',502);
   return {text:c.message.content,model:r.model,usage:r.usage,finishReason:c.finish_reason};
  }
 };
}
