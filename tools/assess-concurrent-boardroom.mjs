// Offline receipt assessment. Never starts a service or calls a model.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const finite=(x)=>typeof x==='number'&&Number.isFinite(x);
const positive=x=>finite(x)&&x>0;
const named=x=>typeof x==='string'&&x.trim().length>0;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const percentile=(values,p)=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*p)-1];
const fail=msg=>{throw new Error(msg)};
function check(ok,msg){if(!ok)fail(msg)}
function interval(x,from,to,label){
 check(Array.isArray(x)&&x.length===2&&x.every(finite)&&x[0]>=from&&x[1]<=to&&x[1]>x[0],label+' invalid interval');
 return x;
}
function samples(rows,from,to,maxGap,label){
 check(Array.isArray(rows)&&rows.length>=2,label+' missing samples');
 let previous=from,first=true;
 for(const row of rows){
  check(row&&finite(row.t)&&row.t>=from&&row.t<=to&&row.t-previous<=maxGap&&(first?row.t>=previous:row.t>previous),label+' invalid timestamp or sample gap');
  previous=row.t;first=false;
 }
 check(to-previous<=maxGap,label+' incomplete end coverage');
 return rows;
}
function overlaps(a,b){return Math.max(0,Math.min(a[1],b[1])-Math.max(a[0],b[0]))}

export function assess(receipt){
 check(receipt?.version===1,'unsupported schema');
 check(['fixture','measured'].includes(receipt.kind),'declare fixture or measured provenance');
 const {configuration:c,limits:l,runs}=receipt;
 check(c&&['appCommit','ggCoreBuild','modelSha256','modelSettingsSha256','unrealBuild','sceneSha256','voiceBuild','voiceModelSha256','gpuId','os','resolution','quality','workloadSha256'].every(k=>named(c[k])),'incomplete configuration');
 for(const k of ['modelSha256','modelSettingsSha256','sceneSha256','voiceModelSha256','workloadSha256'])check(hash(c[k]),'bad '+k);
 check(Number.isInteger(c.contextTokens)&&c.contextTokens>0&&positive(c.vramTotalMiB),'invalid context or VRAM');
 check(Array.isArray(c.cast)&&c.cast.length===9&&c.cast.every(named)&&new Set(c.cast).size===9,'nine distinct seat identities required');
 check(['technical','approved'].includes(c.castStatus),'declare cast status');
 const keys=['minRunMs','minTripleOverlapMs','maxGpuSampleGapMs','maxFrameSampleGapMs','maxFrameP95Ms','minVramHeadroomMiB','maxFirstTokenMs','maxVoiceStartMs','maxInterruptMs','maxInferenceSlowdown','maxVoiceSlowdown'];
 check(l&&keys.every(k=>positive(l[k]))&&Number.isInteger(l.minCombinedRuns)&&l.minCombinedRuns>=3,'explicit positive limits and >=3 combined runs required');
 check(l.minTripleOverlapMs<=l.minRunMs&&l.minVramHeadroomMiB<c.vramTotalMiB&&l.maxInferenceSlowdown>=1&&l.maxVoiceSlowdown>=1,'inconsistent limits');
 check(Array.isArray(runs),'runs required');
 const phases=['render','inference','voice','combined'],ids=new Set,raw=new Set,results=[];
 for(const r of runs){
  check(r&&named(r.id)&&!ids.has(r.id)&&phases.includes(r.phase)&&hash(r.evidenceSha256)&&!raw.has(r.evidenceSha256),'invalid/duplicate run or raw evidence');
  ids.add(r.id);raw.add(r.evidenceSha256);
  check(finite(r.start)&&finite(r.end)&&r.end-r.start>=l.minRunMs,'insufficient run duration '+r.id);
  const render=['render','combined'].includes(r.phase),infer=['inference','combined'].includes(r.phase),voice=['voice','combined'].includes(r.phase);
  const gpu=samples(r.gpu,r.start,r.end,l.maxGpuSampleGapMs,r.id+' GPU');
  check(gpu.every(x=>finite(x.usedMiB)&&x.usedMiB>=0&&x.usedMiB<=c.vramTotalMiB),'invalid GPU sample');
  const headroom=c.vramTotalMiB-Math.max(...gpu.map(x=>x.usedMiB));
  check(Array.isArray(r.errors)&&r.errors.every(named),'explicit error list required');
  const failures=[...r.errors];
  check(Number.isInteger(r.remoteCalls)&&r.remoteCalls>=0,'explicit remote call count required');
  if(r.remoteCalls!==0)failures.push('nonlocal inference/voice traffic');
  if(headroom<l.minVramHeadroomMiB)failures.push('VRAM headroom');
  let frames,frameP95,generation,synthesis,firstTokenMs,voiceStartMs,interruptMs,overlapMs,overlapFrameP95;
  if(render){
   frames=samples(r.frames,r.start,r.end,l.maxFrameSampleGapMs,r.id+' frames');
   check(frames.every(x=>positive(x.ms)),'invalid frame duration');
   frameP95=percentile(frames.map(x=>x.ms),.95);
   if(frameP95>l.maxFrameP95Ms)failures.push('render p95');
  }else check(r.frames===undefined,'unexpected frame data in control');
  if(infer){
   check(r.provider==='ggcore'&&r.loadedModelSha256===c.modelSha256,'actual local provider/model receipt mismatch');
   generation=interval(r.generation,r.start,r.end,r.id+' generation');
   check(finite(r.requestAt)&&finite(r.firstTokenAt)&&r.requestAt>=r.start&&r.requestAt<=generation[0]&&r.firstTokenAt>=generation[0]&&r.firstTokenAt<=generation[1]&&r.firstTokenAt>r.requestAt,'invalid inference timing');
   firstTokenMs=r.firstTokenAt-r.requestAt;
   if(firstTokenMs>l.maxFirstTokenMs)failures.push('first token latency');
  }else check(r.generation===undefined,'unexpected inference in control');
  if(voice){
   check(r.voiceModelSha256===c.voiceModelSha256,'voice model receipt mismatch');
   synthesis=interval(r.synthesis,r.start,r.end,r.id+' synthesis');
   const playback=interval(r.playback,r.start,r.end,r.id+' playback');
   check(finite(r.voiceRequestAt)&&r.voiceRequestAt>=r.start&&r.voiceRequestAt<=synthesis[0]&&playback[0]>=synthesis[0]&&playback[0]>r.voiceRequestAt,'invalid voice timing');
   voiceStartMs=playback[0]-r.voiceRequestAt;
   if(voiceStartMs>l.maxVoiceStartMs)failures.push('voice start latency');
   if(r.phase==='combined'){
    check(finite(r.interruptAt)&&finite(r.audioStoppedAt)&&r.interruptAt>=playback[0]&&r.interruptAt<playback[1]&&r.audioStoppedAt>=r.interruptAt&&r.audioStoppedAt===playback[1],'invalid interruption evidence');
    interruptMs=r.audioStoppedAt-r.interruptAt;
    if(interruptMs>l.maxInterruptMs)failures.push('audio interruption latency');
   }
  }else check(r.synthesis===undefined&&r.playback===undefined,'unexpected voice in control');
  if(r.phase==='combined'){
   // Render sample coverage spans the entire phase. Prove overlap of actual
   // generation and synthesis during that coverage, not merely running processes.
   overlapMs=overlaps(generation,synthesis);
   if(overlapMs<l.minTripleOverlapMs)failures.push('insufficient simultaneous generation/synthesis');
   const a=Math.max(generation[0],synthesis[0]),b=Math.min(generation[1],synthesis[1]);
   const during=frames.filter(f=>f.t>=a&&f.t<=b);
   if(during.length<2)failures.push('missing overlapping frame evidence');
   else{overlapFrameP95=percentile(during.map(f=>f.ms),.95);if(overlapFrameP95>l.maxFrameP95Ms)failures.push('overlap render p95')}
  }
  results.push({id:r.id,phase:r.phase,headroom,frameP95,firstTokenMs,voiceStartMs,interruptMs,overlapMs,overlapFrameP95,failures});
 }
 for(const phase of phases)check(results.filter(r=>r.phase===phase).length>=(phase==='combined'?l.minCombinedRuns:1),'missing '+phase+' control/trials');
 const baselineInference=percentile(results.filter(r=>r.phase==='inference').map(r=>r.firstTokenMs),.5);
 const baselineVoice=percentile(results.filter(r=>r.phase==='voice').map(r=>r.voiceStartMs),.5);
 for(const r of results.filter(r=>r.phase==='combined')){
  r.inferenceSlowdown=r.firstTokenMs/baselineInference;r.voiceSlowdown=r.voiceStartMs/baselineVoice;
  if(r.inferenceSlowdown>l.maxInferenceSlowdown)r.failures.push('inference slowdown');
  if(r.voiceSlowdown>l.maxVoiceSlowdown)r.failures.push('voice slowdown');
 }
 const met=results.every(r=>!r.failures.length);
 return {status:receipt.kind==='fixture'?(met?'FIXTURE_PASS':'FIXTURE_FAIL'):(met?'MEASURED_CRITERIA_MET':'MEASURED_CRITERIA_NOT_MET'),met,castStatus:c.castStatus,releaseQualified:false,baselineInference,baselineVoice,results};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  check(process.argv.length===3,'usage: node tools/assess-concurrent-boardroom.mjs <receipt.json>');
  const result=assess(JSON.parse(await readFile(process.argv[2],'utf8')));
  console.log(JSON.stringify(result,null,2));if(!result.met)process.exitCode=1;
 }catch(e){console.error('INVALID_RECEIPT: '+e.message);process.exitCode=2}
}
