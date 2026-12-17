import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
test('native HTTP completion, exact-turn cancellation and disconnect recovery',{timeout:20000},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'csuite-transport-')),log=join(dir,'calls.log');let child;
 try{
  const reserve=createServer();reserve.listen(0,'127.0.0.1');await once(reserve,'listening');const port=reserve.address().port;await new Promise(r=>reserve.close(r));const origin='http://127.0.0.1:'+port;
  child=spawn(process.execPath,['--import','./tests/fixtures/replay-provider.mjs','src/server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port),C_SUITE_DB_PATH:join(dir,'workspace.sqlite'),ALLOW_PAID_MODELS:'0',OPENROUTER_API_KEY:'synthetic-key',OPENAI_API_KEY:'',ANTHROPIC_API_KEY:'',C_SUITE_FIXTURE_LOG:log},stdio:['ignore','pipe','pipe']});let output='';child.stderr.on('data',x=>output+=x);child.stdout.on('data',x=>output+=x);
  let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(origin+'/api/config');if(r.ok){await r.json();ready=true;break}}catch{}if(child.exitCode!==null)break;await new Promise(r=>setTimeout(r,50))}assert.ok(ready,output);
  const post=(route,body,headers={},signal)=>fetch(origin+route,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Boardroom-Request':'1',...headers},body:JSON.stringify(body),signal});
  const a=(await (await post('/api/workspace',{action:'create',name:'Fixture',context:'Fictional'})).json()).organization;
  const query={organizationId:a.id,organizationRevision:1,organization:{name:a.name,context:a.context},meetingId:null,expectedTurn:0,history:[],message:'Assess',mode:'direct',agentId:'daniel',model:'fixture:free',paid:false};
  const send=(id,message,signal)=>post('/api/meeting',{...query,message},{Accept:'application/x-ndjson','X-Boardroom-Submission':id},signal);
  const lookup=id=>post('/api/meeting/replay',{organizationId:a.id,organizationRevision:1,submissionId:id}).then(r=>r.json());
  const readEvents=async function*(response){assert.equal(response.status,200);const decoder=new TextDecoder();let pending='';for await(const chunk of response.body){pending+=decoder.decode(chunk,{stream:true});let i;while((i=pending.indexOf('\n'))>=0){const line=pending.slice(0,i);pending=pending.slice(i+1);if(line)yield JSON.parse(line)}}pending+=decoder.decode();assert.equal(pending,'')};
  const completeId=randomUUID(),events=[];for await(const e of readEvents(await send(completeId,'Complete')))events.push(e);
  assert.deepEqual(events.map(e=>e.type),['turn.started','officer.started','officer.returned','turn.completed']);const result=events.at(-1).payload.result;assert.equal(result.persistence.status,'saved');assert.equal(result.submissionId,completeId);assert.equal(result.results[0].text,'Synthetic executive answer');assert.deepEqual(await lookup(completeId),{status:'replay',events});assert.equal((await send(completeId,'Repeat')).status,409);
  const cancelledId=randomUUID(),cancelled=[];for await(const e of readEvents(await send(cancelledId,'HOLD_FOR_CANCEL'))){cancelled.push(e);if(e.type==='officer.started'){assert.equal((await post('/api/meeting/cancel',{turnId:randomUUID()})).status,409);const ack=await post('/api/meeting/cancel',{turnId:e.turnId});assert.equal(ack.status,200);assert.equal((await ack.json()).requested,true)}}
  assert.deepEqual(cancelled.map(e=>e.type),['turn.started','officer.started','turn.cancelled']);assert.deepEqual(await lookup(cancelledId),{status:'replay',events:cancelled});
  const disconnectedId=randomUUID(),controller=new AbortController();try{for await(const e of readEvents(await send(disconnectedId,'HOLD_FOR_CANCEL',controller.signal))){if(e.type==='officer.started'){controller.abort();break}}}catch(e){if(!controller.signal.aborted)throw e}
  let recovered;for(let i=0;i<100;i++){recovered=await lookup(disconnectedId);if(recovered.status==='replay')break;await new Promise(r=>setTimeout(r,20))}assert.equal(recovered.status,'replay');assert.equal(recovered.events.at(-1).type,'turn.cancelled');
  const list=await (await post('/api/workspace',{action:'listMeetings',organizationId:a.id})).json();assert.equal(list.meetings.length,1);assert.equal(list.meetings[0].id,result.persistence.meetingId);
  assert.deepEqual((await readFile(log,'utf8')).trim().split('\n'),['call','call','abort','call','abort']);
  // Real HTTP path, only the explicit document reaches both synthetic council calls.
  const selected=await (await post('/api/workspace',{action:'addKnowledge',organizationId:a.id,revision:1,title:'Selected fictional source',body:'Fictional selected evidence'})).json();
  const doc=selected.knowledge.find(k=>k.title==='Selected fictional source');
  const distractor=await post('/api/workspace',{action:'addKnowledge',organizationId:a.id,revision:1,title:'PINNED_REVIEW_FIXTURE unrelated source',body:'Fictional distractor'});
  assert.equal(distractor.status,200);
  const pin={kind:'document',sourceId:doc.id,revision:1},pinned={...query,mode:'council',agentId:'alex',participants:['nadia'],message:'PINNED_REVIEW_FIXTURE prepare strategy brief',includeKnowledge:true,selectedKnowledge:pin,artifactMode:true,evidenceMode:true};
  const response=await post('/api/meeting',pinned);assert.equal(response.status,200);const reviewed=await response.json();
  assert.equal(reviewed.persistence.status,'saved');assert.deepEqual(reviewed.errors,[]);assert.equal(reviewed.calls,2);
  assert.deepEqual(reviewed.knowledge.refs,[pin]);assert.equal(reviewed.knowledge.algorithm,'pinned-v1');
  assert.deepEqual(reviewed.results.map(x=>x.id),['nadia','alex']);
  const docs=reviewed.results.flatMap(x=>x.artifacts);assert.equal(docs.length,2);
  for(const artifact of docs){assert.equal(artifact.status,'draft');assert.deepEqual(artifact.sourceRefs,[pin]);assert.equal(artifact.organizationId,a.id)}
  const stored=await (await post('/api/workspace',{action:'open',organizationId:a.id})).json();
  assert.equal(stored.artifacts.length,2);assert.ok(stored.artifacts.every(x=>JSON.stringify(x.sourceRefs)===JSON.stringify([pin])));
  const history=await (await post('/api/workspace',{action:'meetingHistory',organizationId:a.id,meetingId:reviewed.persistence.meetingId})).json();
  assert.deepEqual(history.turns[0].sourceRefs,[pin]);
  const changed=await post('/api/workspace',{action:'reviseKnowledge',organizationId:a.id,contextRevision:1,sourceId:doc.id,revision:1,title:doc.title,body:'Fictional revised evidence'});assert.equal(changed.status,200);
  assert.equal((await post('/api/meeting',pinned)).status,409);
  assert.deepEqual((await readFile(log,'utf8')).trim().split('\n'),['call','call','abort','call','abort','call','call']);

 }finally{if(child&&child.exitCode===null){const exited=once(child,'exit');child.kill();await exited}await rm(dir,{recursive:true,force:true})}
});
