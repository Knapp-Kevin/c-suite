import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {WorkspaceStore} from '../src/workspace-store.mjs';
const key='10000000-0000-4000-8000-000000000001',committed='10000000-0000-4000-8000-000000000002';
test('native HTTP replay never resends a committed or retained failed submission',{timeout:15000},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'csuite-replay-')),path=join(dir,'workspace.sqlite');let child;
 try{
  const s=new WorkspaceStore(path);let a,b,c;
  try{a=s.create('Same','A').organization;b=s.create('Same','B').organization;c=s.meetingContext(a.id,1,null,0);s.save(a.id,1,[],new Set(['daniel']),[],{context:c,message:'Already committed',result:{submissionId:committed,results:[{id:'daniel',text:'Saved'}],errors:[],receipts:[]}})}finally{s.close()}
  const reserve=createServer();reserve.listen(0,'127.0.0.1');await once(reserve,'listening');const port=reserve.address().port;await new Promise(r=>reserve.close(r));const origin='http://127.0.0.1:'+port;
  child=spawn(process.execPath,['src/server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port),C_SUITE_DB_PATH:path,ALLOW_PAID_MODELS:'0',OPENROUTER_API_KEY:'',OPENAI_API_KEY:'',ANTHROPIC_API_KEY:''},stdio:['ignore','pipe','pipe']});let output='';child.stderr.on('data',x=>output+=x);child.stdout.on('data',x=>output+=x);
  let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(origin+'/api/config');if(r.ok){await r.json();ready=true;break}}catch{}if(child.exitCode!==null)break;await new Promise(r=>setTimeout(r,50))}assert.ok(ready,output);
  const post=(route,body,headers={})=>fetch(origin+route,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Boardroom-Request':'1',...headers},body:JSON.stringify(body)});
  const lookup=(o,id,headers)=>post('/api/meeting/replay',{organizationId:o.id,organizationRevision:o.revision,submissionId:id},headers);
  const query={organizationId:a.id,organizationRevision:1,organization:{name:a.name,context:a.context},meetingId:null,expectedTurn:0,history:[],message:'Assess',mode:'direct',agentId:'daniel',model:'fixture:free'};
  const stream=id=>post('/api/meeting',query,{Accept:'application/x-ndjson','X-Boardroom-Submission':id});
  assert.deepEqual(await (await lookup(a,committed)).json(),{status:'committed',meetingId:c.meetingId,turn:1});
  assert.deepEqual(await (await lookup(b,committed)).json(),{status:'unavailable'});assert.equal((await lookup(a,committed,{Origin:'https://example.invalid'})).status,403);
  const duplicate=await stream(committed);assert.equal(duplicate.status,409);assert.match((await duplicate.json()).error,/already committed/);
  const response=await stream(key);assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/application\/x-ndjson/);const events=(await response.text()).trim().split('\n').map(JSON.parse);assert.deepEqual(events.map(x=>x.type),['turn.started','turn.failed']);
  const replay=await lookup(a,key);assert.equal(replay.headers.get('cache-control'),'no-store');assert.deepEqual(await replay.json(),{status:'replay',events});assert.deepEqual(await (await lookup(b,key)).json(),{status:'unavailable'});
  const repeat=await stream(key);assert.equal(repeat.status,409);assert.match((await repeat.json()).error,/already attempted/);
  const update=await post('/api/workspace',{action:'update',organizationId:a.id,revision:1,name:a.name,context:'Changed'});assert.equal(update.status,200);await update.json();assert.equal((await lookup(a,key)).status,409);assert.deepEqual(await (await lookup({...a,revision:2},key)).json(),{status:'unavailable'});
  const list=await post('/api/workspace',{action:'listMeetings',organizationId:a.id});assert.equal((await list.json()).meetings.length,1);
 }finally{if(child&&child.exitCode===null){const exited=once(child,'exit');child.kill();await exited}await rm(dir,{recursive:true,force:true})}
});
