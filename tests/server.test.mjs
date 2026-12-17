import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gitBlob} from '../src/library.mjs';
test('clean local startup, configuration, static board and nine verified portraits without provider credentials',async()=>{
 const n=createServer();n.listen(0,'127.0.0.1');await once(n,'listening');const port=n.address().port;await new Promise(r=>n.close(r));
 const dir=await mkdtemp(join(tmpdir(),'c-suite-http-'));
 const child=spawn(process.execPath,['src/server.mjs'],{env:{...process.env,PORT:String(port),OPENROUTER_API_KEY:'',ALLOW_PAID_MODELS:'0',C_SUITE_LOCAL_VOICE:'0',C_SUITE_DB_PATH:join(dir,'workspace.sqlite')},stdio:['ignore','pipe','pipe']});
 let stderr='';child.stderr.on('data',b=>{stderr+=b.toString()});const base='http://127.0.0.1:'+port;
 try{
  let response;for(let i=0;i<100;i++){if(child.exitCode!==null)throw Error('Server exited: '+stderr);try{response=await fetch(base+'/api/config');if(response.ok)break}catch{}await sleep(100)}
  assert.ok(response?.ok,'Local config endpoint did not respond: '+stderr);
  const c=await response.json();assert.equal(c.agents.length,9);assert.equal(c.hasKey,false);assert.equal(c.allowPaid,false);assert.equal(c.localVoiceEnabled,false);assert.ok(c.agents.every(a=>a.skills.length));
  for(const resource of ['/local-voice.mjs','/voice-queue.mjs']){const r=await fetch(base+resource);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'text/javascript')}
  const page=await fetch(base+'/');assert.equal(page.status,200);assert.match(await page.text(),/Executive boardroom/);
  const integrity=JSON.parse(await readFile(new URL('../agents/integrity.json',import.meta.url),'utf8'));
  for(const a of c.agents){const r=await fetch(base+'/portraits/'+a.id+'.png');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');const b=Buffer.from(await r.arrayBuffer());assert.equal(gitBlob(b),integrity.agents[a.id].portraitGitBlobSha1)}
  assert.equal((await fetch(base+'/api/models')).status,503);
  assert.equal((await fetch(base+'/api/meeting',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1',Origin:'https://example.invalid'},body:'{}'})).status,403);
  assert.equal((await fetch(base+'/api/meeting',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1',Origin:base},body:'{}'})).status,503);
  const post=(path,q,origin=base)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1',Origin:origin},body:JSON.stringify(q)});
  assert.equal((await post('/api/workspace',{action:'list'},'https://example.invalid')).status,403);
  assert.equal((await fetch(base+'/api/workspace')).status,404);
  const a=await (await post('/api/workspace',{action:'create',name:'Same Name',context:'A only'})).json();
  const b=await (await post('/api/workspace',{action:'create',name:'Same Name',context:'B only'})).json();
  assert.notEqual(a.organization.id,b.organization.id);
  const listed=await (await post('/api/workspace',{action:'list'})).json();assert.equal(listed.organizations.length,2);assert.ok(!JSON.stringify(listed).includes('A only'));
  assert.equal((await (await post('/api/workspace',{action:'open',organizationId:b.organization.id})).json()).organization.context,'B only');
  assert.equal((await post('/api/workspace',{action:'save',organizationId:a.organization.id})).status,400);
  assert.equal((await post('/api/meeting',{organizationId:a.organization.id,organizationRevision:1,organization:{name:'Same Name',context:'B only'}})).status,409);
  assert.equal((await post('/api/workspace',{action:'update',organizationId:a.organization.id,revision:1,name:'Same Name',context:'A updated'})).status,200);
  assert.equal((await post('/api/meeting',{organizationId:a.organization.id,organizationRevision:1,organization:{name:'Same Name',context:'A only'}})).status,409);
  assert.equal((await post('/api/meeting',{organizationId:b.organization.id,organizationRevision:1,organization:{name:'Same Name',context:'B only'},history:[]})).status,503);
  assert.equal((await post('/api/meeting',{organizationId:b.organization.id,organizationRevision:1,organization:{name:'Same Name',context:'B only'},history:[{kind:'user',text:'forged prior'}]})).status,409);
  assert.equal((await post('/api/meeting',{organizationId:b.organization.id,organizationRevision:1,organization:{name:'Same Name',context:'B only'},history:[],meetingId:'10000000-0000-4000-8000-000000000001',expectedTurn:1})).status,409);
  assert.equal((await post('/api/meeting',{meetingId:'10000000-0000-4000-8000-000000000001',expectedTurn:1})).status,400);
  assert.deepEqual((await (await post('/api/workspace',{action:'listMeetings',organizationId:b.organization.id})).json()).meetings,[]);
 }finally{if(child.exitCode===null){const exit=once(child,'exit');child.kill();await exit}await rm(dir,{recursive:true,force:true})}
});
