import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {DEFAULT_KOKORO_VOICES,createSonicRiftClient,validateSonicRiftUrl,validateVoiceProfileJson} from '../src/sonic-rift.mjs';
import {createSonicRiftVoiceAdapter} from '../public/sonic-rift-voice.mjs';
import {createVoiceQueue} from '../public/voice-queue.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const TEST_VOICES=DEFAULT_KOKORO_VOICES;
const AGENTS=new Set(['alex','marcus','priya','elena','nadia','adrian','morgan','daniel','samira']);

test('validateSonicRiftUrl enforces 127.0.0.1 HTTP loopback without credentials, queries, or path traversal',()=>{
 assert.equal(validateSonicRiftUrl('http://127.0.0.1:8765'),'http://127.0.0.1:8765');
 assert.equal(validateSonicRiftUrl('http://127.0.0.1:8765/'),'http://127.0.0.1:8765');
 for(const bad of ['https://127.0.0.1:8765','http://localhost:8765','http://example.com:8765','http://user:pw@127.0.0.1:8765','http://127.0.0.1:80','http://127.0.0.1:8765/v1','http://127.0.0.1:8765?x=1','http://127.0.0.1:8765/../a']){
  assert.throws(()=>validateSonicRiftUrl(bad),/Sonic Rift endpoint/);
 }
});

test('validateVoiceProfileJson accepts 9 distinct Kokoro voices and rejects tokens or consent fields',()=>{
 const valid=JSON.stringify({schemaVersion:1,provider:'sonic-rift-local',endpoint:'http://127.0.0.1:8765',model:'hexgrad/Kokoro-82M',rate:1,voices:TEST_VOICES});
 assert.equal(DEFAULT_KOKORO_VOICES.alex,'bm_lewis');assert.equal(Object.keys(DEFAULT_KOKORO_VOICES).length,9);assert.equal(new Set(Object.values(DEFAULT_KOKORO_VOICES)).size,9);
 assert.throws(()=>validateVoiceProfileJson(JSON.stringify({...JSON.parse(JSON.stringify({schemaVersion:1,provider:'sonic-rift-local',endpoint:'http://127.0.0.1:8765',model:'hexgrad/Kokoro-82M',rate:1})),voices:{...TEST_VOICES,alex:'am_adam'}}),AGENTS),/not permitted/);
 assert.equal(JSON.parse(validateVoiceProfileJson(JSON.stringify({schemaVersion:1,provider:'sonic-rift-local',endpoint:'http://127.0.0.1:8765',model:'hexgrad/Kokoro-82M',rate:1,voices:{...TEST_VOICES,alex:'am_adam'}}),AGENTS,{dropBlocked:true})).voices.alex,undefined);
 const normalized=validateVoiceProfileJson(valid,AGENTS);
 assert.equal(Object.keys(JSON.parse(normalized).voices).length,9);
 assert.throws(()=>validateVoiceProfileJson(JSON.stringify({...JSON.parse(valid),token:'secret'}),AGENTS),/Invalid voice profile schema/);
 assert.throws(()=>validateVoiceProfileJson(JSON.stringify({...JSON.parse(valid),consent:true}),AGENTS),/Invalid voice profile schema/);
});

test('Sonic Rift HTTP proxy, Bearer auth redaction, non-saving buffered WAV, Stop-silence, outage fail-closed, and cross-port profile persistence',{timeout:20000},async()=>{
 const calls=[];
 let failSpeech=false;
 const srServer=createServer((req,res)=>{
  let body='';
  req.on('data',c=>{body+=c});
  req.on('end',()=>{
   if(req.headers.authorization!=='Bearer sr-secret-token-99'){res.writeHead(401,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{message:'Unauthorized'}}));return}
   if(req.url==='/v1/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,model:'hexgrad/Kokoro-82M',busy:false}));return}
   if(req.url==='/v1/models'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({object:'list',data:[{id:'hexgrad/Kokoro-82M',backend:'kokoro'}]}));return}
   if(req.url==='/v1/voices'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({object:'list',data:[...Object.values(TEST_VOICES),'am_adam'].map(id=>({id,name:id,language:'en'}))}));return}
   if(req.url==='/v1/audio/speech'){
    if(failSpeech){res.writeHead(503);res.end();return}
    const parsed=JSON.parse(body);
    calls.push(parsed);
    const wav=Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00\x80\x3e\x00\x00\x00\x7d\x00\x00\x02\x00\x10\x00data\x00\x00\x00\x00','binary');
    res.writeHead(200,{'Content-Type':'audio/wav','Content-Length':String(wav.length),'X-Audio-Watermark':'perth'});
    res.end(wav);
    return;
   }
   res.writeHead(404);res.end();
  });
 });
 await new Promise(resolve=>srServer.listen(0,'127.0.0.1',resolve));
 const srPort=srServer.address().port;
 const srUrl='http://127.0.0.1:'+srPort;

 const dbDir=mkdtempSync(join(tmpdir(),'cs-sr-voice-'));
 const dbPath=join(dbDir,'w.sqlite');
 const startSrv=()=>spawn(process.execPath,['src/server.mjs'],{cwd:root,env:{...process.env,PORT:'0',C_SUITE_DB_PATH:dbPath},stdio:['ignore','pipe','pipe']});
 const waitOrigin=c=>new Promise((resolve,reject)=>{
  let out='';const t=setTimeout(()=>reject(Error('timeout '+out)),8000);
  c.stdout.on('data',d=>{out+=d;const m=/C-Suite boardroom: (http:\/\/127\.0\.0\.1:\d+)/.exec(out);if(m){clearTimeout(t);resolve(m[1])}});
 });

 let s1=startSrv(),s2=null;
 try{
  const o1=await waitOrigin(s1);
  // Save Sonic Rift endpoint + token in session memory only -> token never echoed
  const cfgRes=await fetch(o1+'/api/voice/profile',{method:'POST',headers:{origin:o1,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({action:'setConfig',endpoint:srUrl,token:'sr-secret-token-99'})});
  assert.equal(cfgRes.status,200);
  const cfgJson=await cfgRes.json();
  assert.equal(cfgJson.hasToken,true);
  assert.doesNotMatch(JSON.stringify(cfgJson),/sr-secret-token-99/);

  const health=await (await fetch(o1+'/api/voice/sonic-rift/health')).json();
  assert.equal(health.reachable,true);
  const voices=await (await fetch(o1+'/api/voice/sonic-rift/voices')).json();
  assert.equal(voices.voices.length,9);assert.ok(!voices.voices.some(v=>v.id==='am_adam'),'blocked voice offered');

  // Speech proxy rejects extra/unauthorized fields (never forwards org context or credentials)
  const rejectExtra=await fetch(o1+'/api/voice/sonic-rift/speech',{method:'POST',headers:{origin:o1,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({input:'Hello',model:'hexgrad/Kokoro-82M',voice:'am_adam',speed:1,organization:'secret'})});
  assert.equal(rejectExtra.status,400);
  const blocked=await fetch(o1+'/api/voice/sonic-rift/speech',{method:'POST',headers:{origin:o1,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({input:'Hello',model:'hexgrad/Kokoro-82M',voice:'AM_ADAM ',speed:1})});
  assert.equal(blocked.status,400);assert.match((await blocked.json()).error,/not permitted/);

  // Queue + adapter sequential playback & Stop-silence
  const played=[];
  const adapter=createSonicRiftVoiceAdapter({
   model:'hexgrad/Kokoro-82M',
   fetchFn:(path,init)=>fetch(o1+path,{...init,headers:{...init.headers,origin:o1}}),
   playAudio:async(blob,signal)=>{
    played.push(blob.size);
    await new Promise(resolve=>{
     if(signal.aborted){resolve();return}
     const t=setTimeout(resolve,40);
     signal.addEventListener('abort',()=>{clearTimeout(t);resolve()},{once:true});
    });
   }
  });
  const queue=createVoiceQueue({adapter,admission:{providerId:'sonic-rift-local',approved:true,dataHandling:'local-only',cost:'zero',remoteFallback:false},profiles:TEST_VOICES});
  assert.equal(queue.enable(true),true);
  assert.equal(queue.enqueue({officerId:'alex',text:'Alex speaks first.'}),true);
  assert.equal(queue.enqueue({officerId:'daniel',text:'Daniel speaks second.'}),true);
  await new Promise(r=>setTimeout(r,200));
  assert.equal(calls.length,2);
  assert.equal(calls[0].voice,'bm_lewis');
  assert.equal(calls[1].voice,'am_michael');
  assert.equal(calls[0].stream,false);
  assert.equal(played.length,2);

  // Outage fails closed without crashing
  failSpeech=true;
  queue.enqueue({officerId:'samira',text:'Samira outage test'});
  await new Promise(r=>setTimeout(r,120));
  assert.equal(queue.status().fault,true);
  assert.equal(queue.status().enabled,false);

  // Save workspace voice profile -> restart on a DIFFERENT port -> profile persists without token
  const vProf=JSON.stringify({schemaVersion:1,provider:'sonic-rift-local',endpoint:srUrl,model:'hexgrad/Kokoro-82M',rate:1,voices:TEST_VOICES});
  const saveProf=await fetch(o1+'/api/voice/profile',{method:'POST',headers:{origin:o1,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({action:'save',profileJson:vProf})});
  assert.equal(saveProf.status,200);
  s1.kill();await once(s1,'exit');s1=null;

  s2=startSrv();
  const o2=await waitOrigin(s2);
  assert.notEqual(o2,o1);
  const got2=await (await fetch(o2+'/api/voice/profile')).json();
  assert.equal(JSON.parse(got2.profile).provider,'sonic-rift-local');
  assert.equal(got2.hasToken,false);
  assert.doesNotMatch(JSON.stringify(got2),/sr-secret-token-99/);
 }finally{
  if(s1&&s1.exitCode===null){s1.kill();await once(s1,'exit')}
  if(s2&&s2.exitCode===null){s2.kill();await once(s2,'exit')}
  await new Promise(resolve=>srServer.close(resolve));
  rmSync(dbDir,{recursive:true,force:true});
 }
});

test('client disconnect from the speech proxy aborts the upstream Sonic Rift request',{timeout:20000},async()=>{
 let upstreamClosedAt=0,upstreamStartedAt=0;
 const sr=createServer((req,res)=>{
  req.resume();req.on('end',()=>{upstreamStartedAt=Date.now();res.on('close',()=>{if(!res.writableFinished)upstreamClosedAt=Date.now()});setTimeout(()=>{if(!res.destroyed){res.writeHead(200,{'Content-Type':'audio/wav'});res.end('RIFF')}},5000)});
 });
 await new Promise(resolve=>sr.listen(0,'127.0.0.1',resolve));
 const dbDir=mkdtempSync(join(tmpdir(),'cs-sr-cancel-'));
 const child=spawn(process.execPath,['src/server.mjs'],{cwd:root,env:{...process.env,PORT:'0',C_SUITE_DB_PATH:join(dbDir,'w.sqlite'),C_SUITE_SONIC_RIFT_URL:'http://127.0.0.1:'+sr.address().port,C_SUITE_SONIC_RIFT_TOKEN:'t'},stdio:['ignore','pipe','pipe']});
 try{
  const origin=await new Promise((resolve,reject)=>{let out='';const t=setTimeout(()=>reject(Error('timeout '+out)),8000);child.stdout.on('data',d=>{out+=d;const m=/C-Suite boardroom: (http:\/\/127\.0\.0\.1:\d+)/.exec(out);if(m){clearTimeout(t);resolve(m[1])}})});
  const ctrl=new AbortController();
  const pending=fetch(origin+'/api/voice/sonic-rift/speech',{method:'POST',signal:ctrl.signal,headers:{origin,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({input:'Fictional briefing.',voice:'am_onyx'})}).catch(e=>e.name);
  for(const t0=Date.now();!upstreamStartedAt&&Date.now()-t0<5000;)await new Promise(r=>setTimeout(r,20));assert.ok(upstreamStartedAt,'upstream never received the request');
  const abortedAt=Date.now();ctrl.abort();assert.equal(await pending,'AbortError');
  while(!upstreamClosedAt&&Date.now()-abortedAt<3000)await new Promise(r=>setTimeout(r,20));
  assert.ok(upstreamClosedAt,'upstream request stayed open after the client disconnected');
  assert.ok(upstreamClosedAt-abortedAt<1000);
 }finally{child.kill();await once(child,'exit');sr.close();rmSync(dbDir,{recursive:true,force:true})}
});
