import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalVoiceAdapter,localVoices,speechText} from '../public/local-voice.mjs';
import {createVoiceQueue} from '../public/voice-queue.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const local={name:'Fixture offline voice',voiceURI:'local-1',lang:'en-US',localService:true},remote={name:'Remote',voiceURI:'remote',lang:'en-US',localService:false};
function fixture(){
 const synth={voices:[local,remote],speaking:false,pending:false,calls:[],getVoices(){return this.voices},speak(u){this.calls.push(u);this.speaking=true},cancel(){this.speaking=false;this.calls.at(-1)?.onerror?.({error:'canceled'})}};
 class Utterance{constructor(text){this.text=text}}
 const adapter=createLocalVoiceAdapter({synth,Utterance,wait:tick});
 return {synth,adapter};
}
test('catalog refuses remote, absent and duplicate IDs; markup is never handed to speech engine',()=>{
 assert.deepEqual(localVoices({getVoices:()=>[local,remote,{...local,voiceURI:''}]}),[local]);
 assert.deepEqual(localVoices({getVoices:()=>[local,{...local},remote]}),[]);
 assert.equal(speechText('<audio src="https://example.invalid">'),' less than audio src="https://example.invalid" greater than ');
});
test('exact local voice, speed and text bound; no fallback when the selected voice disappears',async()=>{
 const {synth,adapter}=fixture();const c=new AbortController();
 const p=adapter.speak({voiceId:'local-1',text:'A < B',rate:1.25,signal:c.signal});
 assert.equal(synth.calls[0].voice,local);assert.equal(synth.calls[0].rate,1.25);assert.equal(synth.calls[0].text,'A  less than  B');
 synth.speaking=false;synth.calls[0].onend();await p;
 synth.voices=[remote];await assert.rejects(adapter.speak({voiceId:'local-1',text:'No fallback',rate:1,signal:c.signal}),/unavailable/);
 assert.equal(synth.calls.length,1);
});
test('abort retains queue lock until speech service is silent, preventing overlap',async()=>{
 const {synth,adapter}=fixture(),q=createVoiceQueue({adapter,admission:{providerId:adapter.id,approved:true,dataHandling:'local-only',cost:'zero',remoteFallback:false},profiles:{alex:'local-1',daniel:'local-1'}});
 synth.cancel=()=>{};q.enable(true);q.enqueue({officerId:'alex',text:'First'});await tick();q.stop();q.enqueue({officerId:'daniel',text:'Second'});await tick();assert.equal(synth.calls.length,1);assert.equal(q.status().activeOfficer,'alex');
 synth.speaking=false;await tick();await tick();assert.equal(synth.calls.length,2);assert.equal(q.status().activeOfficer,'daniel');
 synth.speaking=false;synth.calls[1].onend();await tick();assert.equal(q.status().active,false);
});
test('speech refusal fails closed without fallback',async()=>{
 const {synth,adapter}=fixture(),q=createVoiceQueue({adapter,admission:{providerId:adapter.id,approved:true,dataHandling:'local-only',cost:'zero',remoteFallback:false},profiles:{alex:'local-1'}});
 q.enable(true);q.enqueue({officerId:'alex',text:'First'});q.enqueue({officerId:'alex',text:'Second'});await tick();synth.calls[0].onerror({error:'not-allowed'});await tick();assert.equal(q.status().fault,true);assert.equal(synth.calls.length,1);assert.equal(q.status().queued,0);
});
