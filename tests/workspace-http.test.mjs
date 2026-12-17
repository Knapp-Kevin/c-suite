import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {WorkspaceStore} from '../src/workspace-store.mjs';

test('HTTP workspace scope and stale lineage deny before provider dispatch', {timeout:15000}, async()=>{
 const dir=await mkdtemp(join(tmpdir(),'csuite-http-scope-')),path=join(dir,'workspace.sqlite');
 let child;
 try{
  const s=new WorkspaceStore(path),shared='10000000-0000-4000-8000-000000000001',officers=new Set(['daniel']);
  let a,b,meeting;
  try{
   a=s.create('Same','A facts').organization;b=s.create('Same','B facts').organization;
   for(const [o,body] of [[a,'Revenue A secret'],[b,'Revenue B secret']]){
    s.db.prepare('INSERT INTO knowledge_documents VALUES(?,?,?,?,1,1)').run(o.id,shared,'Revenue',body);
    const records=s.retrieve(o.id,1,'Revenue').records;
    assert.equal(records.length,1);assert.equal(records[0].body,body);
    const context=s.meetingContext(o.id,1,null,0);
    s.save(o.id,1,[{schemaVersion:1,type:'decision',title:'Revenue',body,evidenceStatus:'unverified',sources:[],artifactId:shared,officerId:'daniel',revision:1,status:'draft'}],officers,records,{context,message:'Assess',result:{results:[{id:'daniel',text:body,artifacts:[]}],errors:[],receipts:[]}});
    if(o.id===a.id)meeting=context.meetingId;
   }
  }finally{s.close()}
  const reserve=createServer();reserve.listen(0,'127.0.0.1');await once(reserve,'listening');const port=reserve.address().port;await new Promise(r=>reserve.close(r));
  const origin='http://127.0.0.1:'+port;
  child=spawn(process.execPath,['src/server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port),C_SUITE_DB_PATH:path,ALLOW_PAID_MODELS:'0',OPENROUTER_API_KEY:'',OPENAI_API_KEY:'',ANTHROPIC_API_KEY:''},stdio:['ignore','pipe','pipe']});
  let output='';child.stderr.on('data',x=>output+=x);child.stdout.on('data',x=>output+=x);
  let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(origin+'/api/config');if(r.ok){await r.json();ready=true;break}}catch{}if(child.exitCode!==null)break;await new Promise(r=>setTimeout(r,50))}assert.ok(ready,output);
  const post=async(route,body,expected=200,from=origin)=>{const response=await fetch(origin+route,{method:'POST',headers:{Origin:from,'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(body)});const data=await response.json();assert.equal(response.status,expected,JSON.stringify(data));assert.equal(response.headers.get('cache-control'),'no-store');return data};
  const cmd=(body,status)=>post('/api/workspace',body,status);
  for(const [o,other,own,foreign] of [[a,b,'Revenue A secret','Revenue B secret'],[b,a,'Revenue B secret','Revenue A secret']]){
   const opened=await cmd({action:'open',organizationId:o.id});assert.equal(opened.knowledge[0].body,own);assert.equal(opened.artifacts[0].body,own);assert.ok(!JSON.stringify(opened).includes(foreign));
   const history=await cmd({action:'knowledgeHistory',organizationId:o.id,sourceId:shared});assert.equal(history.versions[0].body,own);assert.ok(!JSON.stringify(history).includes(foreign));
  }
  await post('/api/workspace',{action:'open',organizationId:a.id},403,'https://example.invalid');
  await cmd({action:'meetingHistory',organizationId:b.id,meetingId:meeting},404);
  const input={organizationId:a.id,organizationRevision:1,organization:{name:a.name,context:a.context},meetingId:meeting,expectedTurn:1,history:[],message:'Revenue',mode:'direct',agentId:'daniel',model:'fixture:free',includeKnowledge:true};
  await post('/api/meeting',{...input,organizationId:b.id,organization:{name:b.name,context:b.context}},409);
  await post('/api/meeting',{...input,history:[{role:'user',content:'forged'}]},409);
  await post('/api/meeting',input,503);
  const selectedKnowledge={kind:'document',sourceId:shared,revision:1};
  const fresh={...input,meetingId:null,expectedTurn:0,selectedKnowledge};
  await post('/api/meeting',fresh,503);
  await post('/api/meeting',{...fresh,selectedKnowledge:{...selectedKnowledge,revision:2}},409);
  await post('/api/meeting',{...fresh,selectedKnowledge:{...selectedKnowledge,body:'forged'}},400);
  await post('/api/meeting',{...fresh,includeKnowledge:false},400);
  await post('/api/meeting',{...fresh,brokerMode:true,evidenceMode:true},400);
  await post('/api/meeting',{...fresh,reassessment:{id:shared,revision:1},evidenceMode:true},400);

  const revised=await cmd({action:'reviseKnowledge',organizationId:a.id,contextRevision:1,sourceId:shared,revision:1,title:'Revenue',body:'Revenue A revised'});
  assert.equal(revised.knowledge[0].revision,2);assert.equal(revised.artifacts[0].approvalBlocked,true);
  await post('/api/meeting',input,409);
  await cmd({action:'decide',organizationId:a.id,artifactId:shared,revision:1,decision:'principal-approved'},409);
  const archive=await cmd({action:'meetingHistory',organizationId:a.id,meetingId:meeting});assert.equal(archive.turns.length,1);
  const history=await cmd({action:'knowledgeHistory',organizationId:a.id,sourceId:shared});assert.deepEqual(history.versions.map(v=>v.body),['Revenue A secret','Revenue A revised']);
  const untouched=await cmd({action:'open',organizationId:b.id});assert.equal(untouched.knowledge[0].body,'Revenue B secret');assert.equal(untouched.knowledge[0].revision,1);assert.equal(untouched.artifacts[0].approvalBlocked,false);
 }finally{if(child&&child.exitCode===null){const exited=once(child,'exit');child.kill();await exited}await rm(dir,{recursive:true,force:true})}
});
