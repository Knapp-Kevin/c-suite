// Standalone test server only. Replace the daemon boundary before loading the real C-Suite server.
import net from 'node:net';
import fs from 'node:fs/promises';
import {syncBuiltinESMExports} from 'node:module';
import {duplexPair,addAbortSignal} from 'node:stream';
import {join} from 'node:path';
import assert from 'node:assert/strict';
if(!process.send||!process.env.TEST_WORKSPACE)throw Error('Run the GG-CORE browser test');
const root=process.env.TEST_WORKSPACE,path=join(root,'fixture.sock');
Object.assign(process.env,{PORT:'0',C_SUITE_DB_PATH:join(root,'workspace.sqlite'),C_SUITE_IN_APP_CREDS:'1',GG_CORE_SOCKET_PATH:path});
const stat=fs.lstat;
fs.lstat=async(p,...args)=>p===path?{isSocket:()=>true,uid:process.getuid(),mode:0o600}:stat(p,...args);
net.createConnection=({path:target,signal})=>{
 assert.equal(target,process.platform==='win32'?'\\\\.\\pipe\\GG-CORE':path);
 const [client,server]=duplexPair();
 let pending=Buffer.alloc(0),auth=false;
 server.on('error',()=>{});
 server.on('data',chunk=>{
  pending=Buffer.concat([pending,chunk]);
  if(pending.length<4||pending.length<4+pending.readUInt32LE())return;
  const m=JSON.parse(pending.subarray(4));pending=Buffer.alloc(0);
  let out;
  if(!auth){
   assert.equal(m.type,'handshake');assert.equal(m.protocol_version,'V1');
   auth=m.token==='test-session-only';
   out=auth?{type:'handshake_ack',session_id:'fixture',protocol_version:'V1'}:{type:'error'};
  }else if(m.type==='models_request'){
   out={type:'models_response',models:['local-model','product-model','embed'].map(name=>({name,state:'ready',capabilities:[name==='embed'?'embedding':'text_generation']}))};
  }else{
   assert.equal(m.type,'inference_request');
   const probe=m.prompt.includes('Reply with the word READY.');
   const answer=m.model_id==='product-model'?'Specialist recommendation':'Chair recommendation';
   process.send({model:m.model_id,probe,peer:m.prompt.includes('Specialist recommendation'),workspace:m.prompt.includes('Fixture Company')});
   out={type:'inference_response',request_id:m.request_id,output:probe?'READY':JSON.stringify({answer,evidenceRequests:[]}),finished:true,tokens_generated:12,error:null};
  }
  const data=Buffer.from(JSON.stringify(out)),header=Buffer.alloc(4);header.writeUInt32LE(data.length);
  server.write(header);server.write(data);
 });
 return addAbortSignal(signal,client);
};
syncBuiltinESMExports();
await import('../../src/server.mjs');
