import {BoardError} from './errors.mjs';
import {strictJson} from './strict-json.mjs';

export const DEFAULT_SONIC_RIFT_URL='http://127.0.0.1:8765';
export const DEFAULT_KOKORO_MODEL='hexgrad/Kokoro-82M';
export const VOICE_PROVIDERS=['none','sonic-rift-local','browser-local-speech'];
// Owner policy: voices too widely used elsewhere to identify an executive are never offered or synthesized.
export const BLOCKED_VOICES=Object.freeze(['am_adam']);
export const isBlockedVoice=id=>BLOCKED_VOICES.includes(String(id??'').trim().toLowerCase());
// Alex: bm_lewis, chosen by the owner (2026-12-18).
export const DEFAULT_KOKORO_VOICES=Object.freeze({
 alex:'bm_lewis',
 marcus:'am_onyx',
 priya:'af_nova',
 elena:'af_bella',
 nadia:'af_sky',
 adrian:'bm_george',
 morgan:'af_sarah',
 daniel:'am_michael',
 samira:'bf_emma'
});

export function validateSonicRiftUrl(raw){
 if(typeof raw!=='string'||!raw.trim()||raw.length>300||raw.includes('..'))throw new BoardError('Sonic Rift endpoint must be a local 127.0.0.1 HTTP URL',400);
 let u;
 try{u=new URL(raw.trim())}catch{throw new BoardError('Sonic Rift endpoint must be a local 127.0.0.1 HTTP URL',400)}
 const port=Number(u.port);
 if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||!Number.isInteger(port)||port<1024||port>65535||u.username||u.password||u.search||u.hash||u.pathname!=='/'){
  throw new BoardError('Sonic Rift endpoint must be a local 127.0.0.1 HTTP URL',400);
 }
 return u.origin;
}

export function validateVoiceProfileJson(raw,validAgentIds,{dropBlocked=false}={}){
 if(typeof raw!=='string'||raw.length>16000)throw new BoardError('Invalid voice profile');
 let p;try{p=strictJson(raw)}catch{throw new BoardError('Invalid voice profile')}
 const expectedKeys=['schemaVersion','provider','endpoint','model','rate','voices'];
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==expectedKeys.length||expectedKeys.some(k=>!Object.hasOwn(p,k)))throw new BoardError('Invalid voice profile schema');
 if(p.schemaVersion!==1||!VOICE_PROVIDERS.includes(p.provider))throw new BoardError('Invalid voice provider');
 const endpoint=validateSonicRiftUrl(p.endpoint);
 if(typeof p.model!=='string'||p.model.length>200||/[\u0000-\u001f]/.test(p.model))throw new BoardError('Invalid voice model');
 if(typeof p.rate!=='number'||!Number.isFinite(p.rate)||p.rate<0.5||p.rate>2)throw new BoardError('Invalid speech rate');
 if(!p.voices||typeof p.voices!=='object'||Array.isArray(p.voices)||Object.keys(p.voices).length>validAgentIds.size)throw new BoardError('Invalid voice assignments');
 const voices={};
 for(const [id,voiceId] of Object.entries(p.voices)){
  if(isBlockedVoice(voiceId)){if(dropBlocked)continue;throw new BoardError('Voice '+voiceId+' is not permitted in C-Suite')}
  if(!validAgentIds.has(id)||typeof voiceId!=='string'||!voiceId.trim()||voiceId!==voiceId.trim()||voiceId.length>120||/[\u0000-\u001f]/.test(voiceId))throw new BoardError('Invalid officer voice assignment');
  voices[id]=voiceId;
 }
 return JSON.stringify({schemaVersion:1,provider:p.provider,endpoint,model:p.model.trim(),rate:p.rate,voices});
}

export function createSonicRiftClient({baseUrl=DEFAULT_SONIC_RIFT_URL,token='',fetcher=fetch}={}){
 const origin=validateSonicRiftUrl(baseUrl);
 const authHeaders=()=>token?{Authorization:'Bearer '+token}:{};
 const signalWithTimeout=(caller,ms)=>{
  const timeout=AbortSignal.timeout(ms);
  return caller?AbortSignal.any([caller,timeout]):timeout;
 };
 async function reqJson(path,{signal,timeoutMs=5000}={}){
  let res;
  try{
   res=await fetcher(origin+path,{method:'GET',headers:authHeaders(),redirect:'error',signal:signalWithTimeout(signal,timeoutMs)});
  }catch{
   throw new BoardError('Sonic Rift local service unavailable on '+origin,502);
  }
  if(!res.ok)throw new BoardError('Sonic Rift request failed ('+res.status+')',res.status===401?401:502);
  try{return await res.json()}catch{throw new BoardError('Invalid Sonic Rift JSON response',502)}
 }
 return {
  origin,
  async health({signal}={}){return reqJson('/v1/health',{signal})},
  async models({signal}={}){const d=await reqJson('/v1/models',{signal});return Array.isArray(d?.data)?d.data:[]},
  async voices({signal}={}){const d=await reqJson('/v1/voices',{signal});return Array.isArray(d?.data)?d.data.filter(v=>!isBlockedVoice(v?.id??v?.name)):[]},
  async synthesize({input,model=DEFAULT_KOKORO_MODEL,voice,speed=1,signal}={}){
   if(typeof input!=='string'||!input.trim()||input.length>16000)throw new BoardError('Speech text must be 1–16000 characters',400);
   if(typeof voice!=='string'||!voice.trim()||voice.length>120)throw new BoardError('Valid voice identifier required',400);
   if(isBlockedVoice(voice))throw new BoardError('Voice '+voice.trim()+' is not permitted in C-Suite',400);
   if(typeof model!=='string'||!model.trim()||model.length>200)throw new BoardError('Valid speech model required',400);
   if(typeof speed!=='number'||!Number.isFinite(speed)||speed<0.5||speed>2)throw new BoardError('Speech speed must be between 0.5 and 2.0',400);
   let res;
   try{
    res=await fetcher(origin+'/v1/audio/speech',{
     method:'POST',
     headers:{...authHeaders(),'Content-Type':'application/json'},
     body:JSON.stringify({input:input.trim(),model:model.trim(),voice:voice.trim(),response_format:'wav',speed,stream:false}),
     redirect:'error',
     signal:signalWithTimeout(signal,60000)
    });
   }catch(e){
    if(signal?.aborted)throw new BoardError('Speech synthesis cancelled',499);
    throw new BoardError('Sonic Rift speech synthesis unavailable',502);
   }
   if(!res.ok)throw new BoardError('Sonic Rift synthesis failed ('+res.status+')',res.status===401?401:502);
   const audio=Buffer.from(await res.arrayBuffer());
   if(!audio.length)throw new BoardError('Sonic Rift returned empty audio',502);
   return {audio,contentType:res.headers.get('content-type')||'audio/wav',watermark:res.headers.get('x-audio-watermark')||'unknown'};
  }
 };
}
