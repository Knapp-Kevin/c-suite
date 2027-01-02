import test from 'node:test';
import assert from 'node:assert/strict';
import {assess} from '../tools/assess-concurrent-boardroom.mjs';

const digest=n=>n.toString(16).padStart(64,'0');
function fixture(){
 const configuration={appCommit:'fixture-commit',ggCoreBuild:'fixture-daemon',modelSha256:digest(1),modelSettingsSha256:digest(2),contextTokens:4096,unrealBuild:'fixture-renderer',sceneSha256:digest(3),voiceBuild:'fixture-voice',voiceModelSha256:digest(4),gpuId:'fixture-gpu',os:'fixture-os',resolution:'1920x1080',quality:'fixture-high',workloadSha256:digest(5),vramTotalMiB:16384,cast:Array.from({length:9},(_,i)=>'seat-'+i),castStatus:'technical'};
 const limits={minRunMs:1000,minTripleOverlapMs:100,maxGpuSampleGapMs:100,maxFrameSampleGapMs:20,maxFrameP95Ms:33.3,minVramHeadroomMiB:1024,maxFirstTokenMs:300,maxVoiceStartMs:300,maxInterruptMs:100,maxInferenceSlowdown:2,maxVoiceSlowdown:2,minCombinedRuns:3};
 const runs=['render','inference','voice','combined','combined','combined'].map((phase,i)=>{
  const combined=phase==='combined';
  const r={phase,id:'run-'+i,evidenceSha256:digest(i+10),start:0,end:1000,gpu:Array.from({length:11},(_,t)=>({t:t*100,usedMiB:combined?14000:5000})),errors:[],remoteCalls:0};
  if(phase==='render'||combined)r.frames=Array.from({length:101},(_,t)=>({t:t*10,ms:10}));
  if(phase==='inference'||combined)Object.assign(r,{provider:'ggcore',loadedModelSha256:configuration.modelSha256,requestAt:100,firstTokenAt:combined?200:160,generation:[120,800]});
  if(phase==='voice'||combined)Object.assign(r,{voiceModelSha256:configuration.voiceModelSha256,voiceRequestAt:200,synthesis:[220,550],playback:[combined?300:280,700]});
  if(combined)Object.assign(r,{interruptAt:650,audioStoppedAt:700});
  return r;
 });
 return {version:1,kind:'fixture',configuration,limits,runs};
}
test('fixture qualifies arithmetic, never release or live inference',()=>{
 const r=assess(fixture());assert.equal(r.status,'FIXTURE_PASS');assert.equal(r.releaseQualified,false);assert.equal(r.castStatus,'technical');
 assert.equal(r.results[3].overlapMs,330);assert.equal(r.results[3].headroom,2384);assert.equal(r.results[3].overlapFrameP95,10);assert.equal(r.results[3].interruptMs,50);
 assert.equal(r.results[3].inferenceSlowdown,100/60);assert.equal(r.results[3].voiceSlowdown,100/80);
});
test('reject missing controls, telemetry, limits, source identity, or trials',()=>{
 for(const edit of [f=>f.runs.shift(),f=>f.runs.pop(),f=>f.runs[3].gpu.splice(3,3),f=>delete f.limits.maxFirstTokenMs,f=>delete f.runs[3].evidenceSha256,f=>f.runs[4].evidenceSha256=f.runs[3].evidenceSha256,f=>f.runs[3].loadedModelSha256=digest(999),f=>f.runs[3].frames[5].t=f.runs[3].frames[4].t,f=>delete f.runs[3].remoteCalls,f=>f.configuration.cast[8]=f.configuration.cast[0]]){
  const f=fixture();edit(f);assert.throws(()=>assess(f));
 }
});
test('non-overlapping generation and synthesis do not pass',()=>{
 const f=fixture();f.runs[3].generation=[120,210];const r=assess(f);assert.equal(r.status,'FIXTURE_FAIL');assert.ok(r.results[3].failures.includes('insufficient simultaneous generation/synthesis'));
});
test('GPU exhaustion, rendering, audio latency, inference slowdown and remote traffic are failures',()=>{
 const f=fixture();const r=f.runs[3];r.gpu[5].usedMiB=16000;r.frames.forEach(x=>x.ms=40);r.firstTokenAt=280;r.interruptAt=500;r.remoteCalls=1;r.errors.push('fixture OOM');
 const result=assess(f);assert.equal(result.met,false);
 for(const e of ['VRAM headroom','render p95','overlap render p95','audio interruption latency','inference slowdown','nonlocal inference/voice traffic','fixture OOM'])assert.ok(result.results[3].failures.includes(e),e);
});
test('voice baseline slowdown separately gated',()=>{const f=fixture();f.runs[3].playback[0]=400;assert.ok(assess(f).results[3].failures.includes('voice slowdown'))});
test('measured status still not release acceptance',()=>{const f=fixture();f.kind='measured';const r=assess(f);assert.equal(r.status,'MEASURED_CRITERIA_MET');assert.equal(r.releaseQualified,false)});
