import {BoardError} from './errors.mjs';
import {knownPrice} from './pricing.mjs';
import {strictJson} from './strict-json.mjs';
import {assertActive,providerSignal} from './meeting-cancellation.mjs';
const fail=(message,status=502)=>{throw new BoardError(message,status)};
export function directCatalog(raw){
 if(!raw)return [];
 let items;try{items=strictJson(raw)}catch{fail('Invalid local model configuration',503)}
 if(!Array.isArray(items)||items.length>30)fail('Invalid local model configuration',503);
 const ids=new Set();
 return items.map(m=>{
  if(!m||typeof m.id!=='string'||! /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,199}$/.test(m.id)||ids.has(m.id)||m.id.endsWith(':free')||!Number.isSafeInteger(m.context_length)||m.context_length<1024||!knownPrice(m)||!Object.values(m.pricing).some(v=>Number(v)>0))fail('Invalid paid model metadata',503);
  ids.add(m.id);return {id:m.id,context_length:m.context_length,pricing:m.pricing,architecture:{input_modalities:['text'],output_modalities:['text']},priceSource:'local-config'};
 });
}
export function directProvider(kind,key,raw,fetcher=fetch){
 if(!['openai','anthropic'].includes(kind))fail('Unknown direct provider',400);
 if(!key)fail('Configure '+kind+' API key locally',503);
 const models=directCatalog(raw),openai=kind==='openai',name=openai?'OpenAI':'Anthropic';
 const overrideBase=openai?process.env.C_SUITE_OPENAI_BASE_URL:process.env.C_SUITE_ANTHROPIC_BASE_URL;
 if(overrideBase&&!overrideBase.startsWith('http://127.0.0.1:'))fail('Invalid loopback provider base URL',400);
 const base=(overrideBase||(openai?'https://api.openai.com/v1':'https://api.anthropic.com/v1')).replace(/\/+$/,'');
 const headers=openai?{Authorization:'Bearer '+key,'Content-Type':'application/json'}:{'x-api-key':key,'anthropic-version':'2023-06-01','Content-Type':'application/json'};
 async function req(path,body,signal){
  assertActive(signal);
  let response;try{response=await fetcher(base+path,{method:body?'POST':'GET',headers,redirect:'error',signal:providerSignal(signal),...(body?{body:JSON.stringify(body)}:{})})}catch{assertActive(signal);fail(name+' unavailable or timed out')}
  assertActive(signal);if(!response.ok)fail(name+' request failed ('+response.status+')',response.status===429?429:502);
  let r;try{r=await response.json();assertActive(signal)}catch{assertActive(signal);fail('Invalid '+name+' response')}
  if(!r||typeof r!=='object'||r.error)fail('Invalid '+name+' response');return r;
 }
 return {
  async models({signal}={}){
   const available=[];for(const m of models){try{const r=await req('/models/'+encodeURIComponent(m.id),undefined,signal);if(r.id===m.id)available.push(m)}catch(e){if(e instanceof BoardError&&e.message.endsWith('(404)'))continue;throw e}}return available;
  },
  async complete({model,messages,maxTokens,freeOnly,signal}){
   if(freeOnly!==false)fail('Direct provider requires paid inference opt-in',403);
   if(!models.some(m=>m.id===model))fail('Model not in local provider allowlist',400);
   if(!Number.isSafeInteger(maxTokens)||maxTokens<1||!Array.isArray(messages)||messages.some(m=>!m||!['system','user','assistant'].includes(m.role)||typeof m.content!=='string'))fail('Invalid advisory messages',400);
   let r,text,usage;
   if(openai){
    r=await req('/responses',{model,input:messages,max_output_tokens:Math.max(16,maxTokens),store:false,stream:false,tools:[]},signal);
    if(r.status!=='completed'||r.incomplete_details||!Array.isArray(r.output))fail('OpenAI response did not finish normally');
    const parts=[];for(const item of r.output){if(!item||typeof item!=='object')fail('Unexpected OpenAI response item');if(item.type==='reasoning')continue;if(item.type!=='message'||item.role!=='assistant'||item.status!=='completed'||!Array.isArray(item.content))fail('Unexpected OpenAI response item');for(const c of item.content){if(!c||c.type!=='output_text'||typeof c.text!=='string')fail('No usable OpenAI advisory response');parts.push(c.text)}}
    text=parts.join('\n');usage=r.usage;
   }else{
    const system=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n\n'),conversation=messages.filter(m=>m.role!=='system');
    r=await req('/messages',{model,system,messages:conversation,max_tokens:maxTokens,stream:false},signal);
    if(r.stop_reason!=='end_turn'||!Array.isArray(r.content)||r.role!=='assistant')fail('Anthropic response did not finish normally');
    const parts=[];for(const c of r.content){if(!c||typeof c!=='object')fail('No usable Anthropic advisory response');if(c.type==='thinking'||c.type==='redacted_thinking')continue;if(c.type!=='text'||typeof c.text!=='string')fail('No usable Anthropic advisory response');parts.push(c.text)}
    text=parts.join('\n');usage=r.usage;
   }
   if(r.model!==model)fail('Unexpected actual model; use an exact model ID');
   if(!text.trim())fail('Empty advisory response');
   const valid=usage&&Number.isSafeInteger(usage.input_tokens)&&usage.input_tokens>=0&&Number.isSafeInteger(usage.output_tokens)&&usage.output_tokens>=0;
   return {text,model:r.model,usage:valid?{input_tokens:usage.input_tokens,output_tokens:usage.output_tokens,cost:null}:null,finishReason:'stop'};
  }
 };
}
