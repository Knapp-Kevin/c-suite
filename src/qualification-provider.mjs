import {BoardError} from './errors.mjs';
import {ggCore} from './gg-core.mjs';
import {openRouter} from './openrouter.mjs';
import {isFree,parsePrice} from './pricing.mjs';

// One explicit transport per campaign. Never consult user overrides or retry elsewhere.
export function qualificationProvider(env){
 const provider=env.C_SUITE_EVAL_PROVIDER??'openrouter';
 if(provider==='ggcore')return {provider,adapter:ggCore(env)};
 if(provider==='openrouter')return {provider,adapter:openRouter(env.OPENROUTER_API_KEY)};
 throw new BoardError('Select ggcore or openrouter');
}
export function exactModel(provider,id){
 if(typeof id!=='string'||!id.trim()||id!==id.trim()||id==='openrouter/free')return false;
 return provider==='ggcore'?id.length<=200&&!/[\x00-\x1f]/.test(id):provider==='openrouter'&&/^\S+:free$/.test(id);
}
export function admitted(provider,m){
 if(!exactModel(provider,m?.id))return false;
 if(provider==='openrouter')return isFree(m)&&m.priceSource!=='local-ipc';
 return m.priceSource==='local-ipc'&&Number.isSafeInteger(m.context_length)&&m.context_length>0&&
  parsePrice(m.pricing?.prompt)===0&&parsePrice(m.pricing?.completion)===0;
}
export function validUsage(provider,r){
 if(provider==='openrouter')return parsePrice(r?.usage?.cost)===0;
 return provider==='ggcore'&&r?.finished===true&&r.usage?.cost===undefined&&
  Number.isSafeInteger(r.usage?.completion_tokens)&&r.usage.completion_tokens>=0;
}
