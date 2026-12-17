// Presentation-only Web Speech adapter. The operator must separately admit the
// exact browser/OS speech service. Never use a remote/default voice.
export function localVoices(synth){
 const candidates=typeof synth?.getVoices==='function'?synth.getVoices():[];
 const voices=candidates.filter(v=>v?.localService===true&&typeof v.voiceURI==='string'&&v.voiceURI.trim()&&typeof v.name==='string'&&typeof v.lang==='string');
 return voices.filter(v=>voices.filter(other=>other.voiceURI===v.voiceURI).length===1);
}
export const speechText=text=>text.replace(/</g,' less than ').replace(/>/g,' greater than ');
export function createLocalVoiceAdapter({synth,Utterance,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){
 return {id:'browser-local-speech',async speak({voiceId,text,rate,signal}){
  if(signal.aborted)return;
  const voice=localVoices(synth).find(v=>v.voiceURI===voiceId);
  if(!voice||typeof Utterance!=='function')throw Error('Selected local voice unavailable');
  if(synth.speaking||synth.pending)throw Error('Speech service already active');
  const utterance=new Utterance(speechText(text));
  utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=rate;
  let failure=null;
  await new Promise(resolve=>{
   let done=false;
   const finish=error=>{if(done)return;done=true;failure=error;signal.removeEventListener('abort',abort);resolve()};
   const abort=()=>{if(done)return;finish(null);try{synth.cancel()}catch(e){failure=e}};
   utterance.onend=()=>finish(null);
   utterance.onerror=()=>{if(done)return;finish(signal.aborted?null:Error('Local speech unavailable'));try{synth.cancel()}catch(e){failure=e}};
   signal.addEventListener('abort',abort,{once:true});
   if(signal.aborted){abort();return}
   try{synth.speak(utterance)}catch(e){finish(e);try{synth.cancel()}catch{}}
  });
  // Do not release the queue lock while the platform reports active or pending
  // speech. Deliberately remain locked if cancellation never establishes silence.
  while(synth.speaking||synth.pending)await wait(50);
  if(failure)throw failure;
 }};
}
