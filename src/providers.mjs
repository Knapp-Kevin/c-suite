import {readFileSync} from 'node:fs';
import {BoardError} from './errors.mjs';
import {isFree,knownPrice,parsePrice} from './pricing.mjs';
import {openRouter} from './openrouter.mjs';
import {directProvider} from './direct-provider.mjs';
import {ggCore} from './gg-core.mjs';
export const PROVIDERS=['openrouter','openai','anthropic','ggcore'];
export function parseLoopbackMockUrl(raw){
 if(!raw||process.env.C_SUITE_ALLOW_LOOPBACK_MOCKS!=='1')return null;
 let u;
 try{u=new URL(raw)}catch{throw new BoardError('Invalid loopback mock URL',400)}
 const port=Number(u.port);
 if(raw.includes('..')||u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||!Number.isInteger(port)||port<1024||port>65535||u.username||u.password||u.search||u.hash){
  throw new BoardError('Invalid loopback mock URL',400);
 }
 return u.toString().replace(/\/+$/,'');
}
export const DEFAULT_ANTHROPIC_MODELS=JSON.parse(readFileSync(new URL('./anthropic-models.json',import.meta.url),'utf8'));
export function anthropicCatalogJson(extraIds=''){
 const list=DEFAULT_ANTHROPIC_MODELS.map(m=>({...m,pricing:{...m.pricing}}));
 const seen=new Set(list.map(m=>m.id));
 for(const raw of String(extraIds??'').split(',')){
  const id=raw.trim();
  if(!id)continue;
  if(!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,199}$/.test(id)||id.endsWith(':free'))throw new BoardError('Invalid Anthropic model ID: '+id);
  if(seen.has(id))continue;
  seen.add(id);
  list.push({id,context_length:200000,pricing:{prompt:'0.000005',completion:'0.000025'}});
 }
 return JSON.stringify(list);
}
const definitions={ggcore:['GG-CORE (local)','CORE_AUTH_TOKEN'],openrouter:['OpenRouter','OPENROUTER_API_KEY'],openai:['OpenAI','OPENAI_API_KEY','OPENAI_MODELS_JSON'],anthropic:['Claude (Anthropic)','ANTHROPIC_API_KEY','ANTHROPIC_MODELS_JSON']};
export function providerInfo(env){return PROVIDERS.map(id=>({id,label:definitions[id][0],hasKey:!!env[definitions[id][1]],paidOnly:!['openrouter','ggcore'].includes(id),catalogConfigured:id==='ggcore'||id==='openrouter'||id==='anthropic'||!!env[definitions[id][2]]}))}
export function selectProvider(id,env,fetcher=fetch){
 if(!PROVIDERS.includes(id))throw new BoardError('Unknown inference provider');
 if(id==='ggcore')return ggCore(env);
 const [,key,catalog]=definitions[id];
 if(id!=='openrouter'){
  const rawCatalog=id==='anthropic'&&!env[catalog]?anthropicCatalogJson(env.ANTHROPIC_MODEL_IDS??''):env[catalog];
  return directProvider(id,env[key],rawCatalog,fetcher);
 }
 const router=openRouter(env[key],fetcher);
 if(env.C_SUITE_OPENROUTER_FREE_ONLY!=='1'&&env.C_SUITE_OPENROUTER_MAX_USD_PER_M!==undefined){
  let caps;try{caps=JSON.parse(env.C_SUITE_OPENROUTER_MAX_USD_PER_M)}catch{throw new BoardError('Invalid OpenRouter rate ceilings')}
  if(!caps||typeof caps!=='object'||Object.keys(caps).length!==2||!['prompt','completion'].every(k=>typeof caps[k]==='number'&&caps[k]>0&&caps[k]<=1000))throw new BoardError('Invalid OpenRouter rate ceilings');
  const eligible=m=>isFree(m)||knownPrice(m)&&parsePrice(m.pricing.prompt)<=caps.prompt/1e6&&parsePrice(m.pricing.completion)<=caps.completion/1e6&&['request','image','web_search'].every(k=>!Object.hasOwn(m.pricing,k)||parsePrice(m.pricing[k])===0);
  return {
   models:async options=>(await router.models(options)).filter(eligible),
   complete:args=>router.complete({...args,maxPrice:caps})
  };
 }
 if(env.C_SUITE_OPENROUTER_FREE_ONLY!=='1')return router;
 return {
  models:async options=>(await router.models(options)).filter(isFree),
  complete:args=>router.complete({...args,freeOnly:true})
 };
}
export function inferencePlan(input,agentIds,allowPaid){
 const fail=message=>{throw new BoardError(message)};
 if(!input||!['direct','chair','council'].includes(input.mode))fail('Invalid meeting mode');
 const defaultProvider=input.defaultProvider??'openrouter';
 if(!PROVIDERS.includes(defaultProvider))fail('Unknown inference provider');
 const ids=new Set(agentIds),mapping=input.officerInference;
 if(mapping!==undefined&&(!mapping||typeof mapping!=='object'||Array.isArray(mapping)||Object.keys(mapping).length>ids.size))fail('Invalid officer inference assignments');
 const overrides=Object.create(null);
 for(const [id,route] of Object.entries(mapping??{})){
  if(!ids.has(id)||!route||typeof route!=='object'||Object.keys(route).length!==2||!PROVIDERS.includes(route.provider)||typeof route.model!=='string'||!route.model.trim()||route.model.length>200)fail('Invalid officer inference assignment');
  overrides[id]={provider:route.provider,model:route.model};
 }
 const candidateIds=input?.mode==='direct'?[input.agentId]:input?.mode==='council'?['alex',...(Array.isArray(input.participants)?input.participants:[])]:[...ids];
 if(candidateIds.some(id=>!ids.has(id)))fail('Unknown officer');
 const routes=Object.fromEntries(candidateIds.map(id=>[id,overrides[id]??{provider:defaultProvider,model:input.model}]));
 for(const route of Object.values(routes)){
  if(typeof route.model!=='string'||!route.model.trim()||route.model.length>200)fail('Assign an inference model to every potential officer');
  if(!['openrouter','ggcore'].includes(route.provider)&&(!allowPaid||input.paid!==true))fail('Direct provider requires paid inference opt-in');
 }
 const destinations=[...new Set(Object.values(routes).map(r=>r.provider))].sort();
 if((destinations.some(p=>p!=='openrouter')||destinations.length>1)&&input.allowProviderSharing!==true)fail('Explicit provider context-sharing consent required');
 return {routes,destinations};
}
