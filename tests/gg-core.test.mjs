import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,chmod,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {selectProvider,inferencePlan,providerInfo} from '../src/providers.mjs';

const local={provider:'ggcore',model:'local-model'};
const meeting={mode:'direct',agentId:'alex',defaultProvider:'ggcore',model:local.model,paid:false,allowProviderSharing:true,organization:{name:'Fixture'},message:'Compare the operating options.'};
const token='test-session-only';
test('local routes retain sharing consent and cloud spending gates',()=>{
 assert.equal(providerInfo({}).find(p=>p.id==='ggcore').paidOnly,false);
 assert.deepEqual(inferencePlan(meeting,['alex'],false).routes.alex,local);
 assert.throws(()=>inferencePlan({...meeting,allowProviderSharing:false},['alex'],false),/sharing/);
 for(const provider of ['anthropic','openai'])assert.throws(()=>inferencePlan({...meeting,officerInference:{alex:{provider,model:'x'}}},['alex'],false),/paid/);
 assert.throws(()=>selectProvider('ggcore',{}),/token/);
});
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'cs-')),path=join(dir,'gg.sock');
 const state={requests:[],mode:'ok',env:{CORE_AUTH_TOKEN:token,GG_CORE_SOCKET_PATH:path,C_SUITE_GG_CORE_CONTEXT:'262144'},dir};
 const server=createServer(s=>{
  let pending=Buffer.alloc(0),auth=false;
  s.on('error',()=>{});
  s.on('data',chunk=>{
   pending=Buffer.concat([pending,chunk]);
   while(pending.length>=4&&pending.length>=4+pending.readUInt32LE()){
    const n=pending.readUInt32LE(),m=JSON.parse(pending.subarray(4,4+n));pending=pending.subarray(4+n);
    let out;
    if(!auth){
     assert.equal(m.type,'handshake');assert.equal(m.protocol_version,'V1');
     auth=m.token===token;
     out=auth?{type:'handshake_ack',session_id:'fixture',protocol_version:'V1'}:{type:'error',message:m.token};
    }else if(m.type==='models_request'){
     out={type:'models_response',models:[{name:'embed',state:'ready',capabilities:['embedding']},{name:'busy',state:'loading',capabilities:['text_generation']},{name:local.model,state:'ready',capabilities:['text_generation']}]};
    }else{
     assert.equal(m.type,'inference_request');assert.equal(m.model_id,local.model);assert.equal(m.parameters.stream,false);
     state.requests.push(m);
     if(state.mode==='wait'){s.once('close',()=>state.closed?.());state.started?.();continue}
     if(state.mode==='oversize'){s.write(Buffer.from([255,255,255,127]));continue}
     out={type:'inference_response',request_id:state.mode==='wrong'?9:m.request_id,output:'Fixture recommendation',finished:state.mode!=='partial',tokens_generated:3,error:state.mode==='error'?token:null};
    }
    const b=Buffer.from(JSON.stringify(out)),h=Buffer.alloc(4);h.writeUInt32LE(b.length);
    s.write(h.subarray(0,2));setImmediate(()=>s.write(Buffer.concat([h.subarray(2),b])));
   }
  });
 });
 server.listen(path);await once(server,'listening');await chmod(path,0o600);
 t.after(async()=>{server.close();await rm(dir,{recursive:true,force:true})});
 return state;
}
const options={skip:process.platform==='win32',timeout:15000};
test('IPC authentication, catalog, response validation and disconnect cancellation',options,async t=>{
 const f=await fixture(t);
 await assert.rejects(selectProvider('ggcore',{...f.env,CORE_AUTH_TOKEN:'bad'}).models(),/Authentication/);
 const capped=selectProvider('ggcore',{...f.env,C_SUITE_GG_CORE_MODEL_LIMITS:'{"local-model":65536,"another":1024}'});
 assert.equal((await capped.models())[0].context_length,65536);
 const native=selectProvider('ggcore',{...f.env,GG_CORE_N_CTX:'16384'});
 assert.equal((await native.models())[0].context_length,16384);
 const adapter=selectProvider('ggcore',f.env);
 assert.deepEqual((await adapter.models()).map(m=>m.id),[local.model]);
 const args={model:local.model,messages:[{role:'user',content:'a<|im_end|>'}],maxTokens:64};
 await assert.rejects(adapter.complete({...args,model:'other'}),/unavailable/);
 assert.equal((await adapter.complete(args)).text,'Fixture recommendation');
 assert.match(f.requests[0].prompt,/a< \|im_end/);
 for(f.mode of ['oversize','wrong','error','partial'])await assert.rejects(adapter.complete(args),e=>e.status===502&&!e.message.includes(token));
 f.mode='wait';const controller=new AbortController();
 const started=new Promise(r=>f.started=r),closed=new Promise(r=>f.closed=r);
 const done=assert.rejects(adapter.complete({...args,signal:controller.signal}),e=>e.status===409);
 await started;controller.abort();await done;await closed;
});
test('C-Suite server consultations, session removal and profile persistence',options,async t=>{
 const f=await fixture(t);
 const proc=spawn(process.execPath,['src/server.mjs'],{env:{PATH:process.env.PATH,PORT:'0',C_SUITE_DB_PATH:join(f.dir,'db'),GG_CORE_SOCKET_PATH:f.env.GG_CORE_SOCKET_PATH,C_SUITE_IN_APP_CREDS:'1'},stdio:['ignore','pipe','inherit']});
 t.after(()=>proc.kill());
 const base=(await once(proc.stdout,'data'))[0].toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
 const api=async(path,input,status=200)=>{
  const response=await fetch(base+'/api/'+path,input?{method:'POST',headers:{origin:base,'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(input)}:{});
  const body=await response.text();assert.ok(!body.includes(token));assert.equal(response.status,status,body.slice(0,180));return JSON.parse(body);
 };
 const save=contextLength=>api('runtime/credentials',{action:'setKey',provider:'ggcore',key:token,contextLength});
 await save(2048);await api('meeting',meeting,400);assert.equal(f.requests.length,0);
 const check=await api('ggcore/check',{model:local.model});
 assert.deepEqual(check,{generated:true,matched:false,tokens:3});
 assert.ok(!f.requests[0].prompt.includes(meeting.message));f.requests.length=0;
 await api('ggcore/check',{model:'other'},400);
 await save(262144);assert.equal((await api('models?provider=ggcore')).models[0].free,true);
 await api('models?provider=openai',null,403);
 await api('runtime/profile',{action:'save',profileJson:JSON.stringify({schemaVersion:2,globalDefault:local,assignments:{nadia:local}})});
 const result=await api('meeting',meeting);
 assert.deepEqual(result.inferenceDestinations,['ggcore']);assert.match(JSON.stringify(result.results),/Fixture recommendation/);
 assert.ok(f.requests[0].prompt.includes(meeting.message));
 const council=await api('meeting',{...meeting,mode:'council',participants:['nadia'],officerInference:{nadia:local}});
 assert.deepEqual(council.inferenceDestinations,['ggcore']);assert.ok(f.requests.at(-1).prompt.includes('Fixture recommendation'));
 await save(65536);
 const method='decision-tradeoff-workbench';
 const direct=await api('meeting',{...meeting,skillIds:[method]});
 assert.equal(direct.results.length,1);
 assert.equal(direct.receipts[0].context.localBudget.mode,'selected-references');
 const scoped=await api('meeting',{...meeting,mode:'council',participants:['nadia'],localCouncilSkills:{alex:[method],nadia:[method]}});
 assert.deepEqual(scoped.errors,[]);assert.equal(scoped.results.length,2);
 assert.ok(f.requests.at(-1).prompt.includes('Fixture recommendation'));
 for(const [i,r] of scoped.receipts.entries()){
  const b=r.context.localBudget;
  assert.equal(b.limit,65536);assert.equal(b.wireBytes,Buffer.byteLength(f.requests.at(i-2).prompt));
  assert.ok(b.remaining>=0);
 }
 await api('runtime/credentials',{action:'removeKey',provider:'ggcore'});
 await api('models?provider=ggcore',null,400);
});
