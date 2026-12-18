// Presentation-only Sonic Rift local neural voice adapter.
// Calls only the C-Suite same-origin loopback proxy (/api/voice/sonic-rift/speech).
// Never sends credentials or organization context; never falls back to remote speech.

export const BLOCKED_VOICES=Object.freeze(['am_adam']);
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

export const speechText=text=>String(text??'').replace(/</g,' less than ').replace(/>/g,' greater than ').trim();

function defaultPlayAudio(blob,signal){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){resolve();return}
  const url=URL.createObjectURL(blob);
  const audio=new Audio(url);
  let done=false,stallTimer=0;
  const finish=err=>{
   if(done)return;
   done=true;
   if(stallTimer)clearTimeout(stallTimer);
   signal?.removeEventListener('abort',onAbort);
   try{audio.pause();audio.currentTime=0;audio.removeAttribute('src');audio.load()}catch{}
   URL.revokeObjectURL(url);
   if(err)reject(err);else resolve();
  };
  const onAbort=()=>finish(null);
  audio.onloadedmetadata=()=>{
   if(!done&&Number.isFinite(audio.duration)&&audio.duration>0){
    stallTimer=setTimeout(()=>finish(null),Math.ceil(audio.duration*1000)+1200);
   }
  };
  audio.onended=()=>finish(null);
  audio.onerror=()=>finish(signal?.aborted?null:Error('Local audio playback failed'));
  signal?.addEventListener('abort',onAbort,{once:true});
  Promise.resolve().then(()=>audio.play()).catch(e=>finish(signal?.aborted?null:e));
 });
}

export function createSonicRiftVoiceAdapter({model='hexgrad/Kokoro-82M',fetchFn=fetch,playAudio=defaultPlayAudio}={}){
 let currentModel=model;
 return {
  id:'sonic-rift-local',
  setModel(next){if(typeof next==='string'&&next.trim())currentModel=next.trim()},
  async speak({voiceId,text,rate=1,signal}){
   if(signal?.aborted)return;
   const clean=speechText(text);
   if(!clean||typeof voiceId!=='string'||!voiceId.trim()||BLOCKED_VOICES.includes(voiceId.trim().toLowerCase()))throw Error('Selected Sonic Rift voice unavailable');
   const res=await fetchFn('/api/voice/sonic-rift/speech',{
    method:'POST',
    headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},
    body:JSON.stringify({input:clean,model:currentModel,voice:voiceId,speed:rate}),
    signal
   }).catch(e=>{
    if(signal?.aborted)return null;
    throw e;
   });
   if(!res||signal?.aborted)return;
   if(!res.ok){
    let msg='Sonic Rift synthesis failed ('+res.status+')';
    try{const d=await res.json();if(d?.error)msg=d.error}catch{}
    throw Error(msg);
   }
   const blob=await res.blob();
   if(signal?.aborted)return;
   await playAudio(blob,signal);
  }
 };
}
