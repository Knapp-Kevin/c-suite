import {chatPrompt} from './local-context.mjs';
import {createConnection} from 'node:net';
import {lstat} from 'node:fs/promises';
import {dirname,isAbsolute} from 'node:path';
import {BoardError} from './errors.mjs';
import {strictJson} from './strict-json.mjs';
import {assertActive} from './meeting-cancellation.mjs';

const limit=4*1024*1024;
const failure=(message='Invalid daemon response')=>new BoardError('GG-CORE: '+message,502);
export function localContext(raw){
 if(typeof raw!=="number"&&(typeof raw!=="string"||!/^[0-9]+$/.test(raw)))throw new BoardError("Invalid GG-CORE context");
 const n=Number(raw);
 if(!Number.isSafeInteger(n)||n<1||n>16777216)throw new BoardError('Enter the effective GG-CORE context in tokens');
 return n;
}
async function endpoint(env){
 if(process.platform==='win32')return '\\\\.\\pipe\\GG-CORE';
 const path=env.GG_CORE_SOCKET_PATH||'/var/run/gg-core/GG-CORE.sock';
 if(!isAbsolute(path)||path.includes('\0')||Buffer.byteLength(path)>103)throw failure('Invalid local socket path');
 const [dir,sock]=await Promise.all([lstat(dirname(path)),lstat(path)]);
 if(!dir.isDirectory()||dir.uid!==process.getuid()||(dir.mode&0o022)||!sock.isSocket()||sock.uid!==process.getuid()||(sock.mode&0o077))throw failure('Use a private socket owned by the current user');
 return path;
}
function frame(value){
 const data=Buffer.from(JSON.stringify(value));
 if(data.length>limit)throw failure('IPC request too large');
 const header=Buffer.alloc(4);header.writeUInt32LE(data.length);
 return Buffer.concat([header,data]);
}
async function exchange(env,request,signal){
 assertActive(signal);
 const deadline=AbortSignal.timeout(request.type==='models_request'?6000:125000);
 const stop=signal?AbortSignal.any([signal,deadline]):deadline;
 let socket;
 try{
  const path=await endpoint(env);
  stop.throwIfAborted();
  socket=createConnection({path,signal:stop});
  socket.write(frame({type:'handshake',token:env.CORE_AUTH_TOKEN,protocol_version:'V1'}));
  // One operation per connection. A disconnect also cancels outstanding generation.
  let authenticated=false,header=Buffer.alloc(4),body=null,used=0;
  for await(const chunk of socket){
   let offset=0;
   while(offset<chunk.length){
    const target=body??header;
    const n=chunk.copy(target,used,offset,offset+target.length-used);
    offset+=n;used+=n;
    if(used<target.length)continue;
    used=0;
    if(!body){
     const size=header.readUInt32LE();
     if(!size||size>limit)throw failure();
     body=Buffer.alloc(size);continue;
    }
    const reply=strictJson(new TextDecoder('utf-8',{fatal:true}).decode(body));
    if(offset!==chunk.length||!reply||typeof reply!=='object')throw failure();
    if(authenticated)return reply;
    if(reply.type!=='handshake_ack'||reply.protocol_version!=='V1'||typeof reply.session_id!=='string'||!reply.session_id.trim())throw failure('Authentication or protocol negotiation failed');
    authenticated=true;body=null;
    socket.write(frame(request));
   }
  }
  throw failure('Daemon disconnected');
 }catch(err){
  assertActive(signal);
  if(deadline.aborted)throw failure('Request timed out');
  if(err instanceof BoardError)throw err;
  throw failure('Check the local daemon, IPC endpoint and protocol');
 }finally{socket?.destroy()}
}
export function ggCore(env){
 if(!env.CORE_AUTH_TOKEN)throw new BoardError('Configure the GG-CORE session token');
 const context=localContext(env.C_SUITE_GG_CORE_CONTEXT??Math.min(Number(env.GG_CORE_N_CTX??2048),Number(env.GG_CORE_MAX_CONTEXT??4096),Number(env.GG_CORE_MAX_CONTEXT_TOKENS??4096)));
 const limits=[context,...['GG_CORE_N_CTX','GG_CORE_MAX_CONTEXT','GG_CORE_MAX_CONTEXT_TOKENS'].filter(k=>env[k]!==undefined).map(k=>localContext(env[k]))];
 const caps=new Map();
 if(env.C_SUITE_GG_CORE_MODEL_LIMITS!==undefined){
  try{
   const data=strictJson(env.C_SUITE_GG_CORE_MODEL_LIMITS);
   if(!data||Array.isArray(data)||typeof data!=='object')throw Error();
   for(const [name,n] of Object.entries(data)){
    if(!name||name.trim()!==name||name.length>200)throw Error();
    caps.set(name,localContext(n));
   }
  }catch{throw new BoardError('Invalid GG-CORE model limits')}
 }
 const capacity=id=>Math.min(...limits,caps.get(id)??context);
 const available=new Set();
 return {
  async models({signal}={}){
   available.clear();
   const reply=await exchange(env,{type:'models_request'},signal);
   if(reply.type!=='models_response'||!Array.isArray(reply.models)||reply.error!=null)throw failure();
   for(const m of reply.models){
    if(m?.state!=='ready'||!Array.isArray(m.capabilities)||!m.capabilities.includes('text_generation'))continue;
    if(typeof m.name!=='string'||!m.name.trim()||m.name.trim()!==m.name||m.name.length>200||/[\x00-\x1f]/.test(m.name)||available.has(m.name))throw failure();
    available.add(m.name);
   }
   if(!available.size)throw failure('Load a ready text-generation model on a capability-aware daemon');
   return [...available].map(id=>({id,context_length:capacity(id),architecture:{input_modalities:['text'],output_modalities:['text']},pricing:{prompt:'0',completion:'0'},priceSource:'local-ipc'}));
  },
  async complete({model,messages,maxTokens,signal}){
   if(!available.has(model))throw failure('Selected model is unavailable');
   // The V1 endpoint accepts a raw prompt. Escape role delimiters in untrusted content.
   const prompt=chatPrompt(messages);
   if(Buffer.byteLength(prompt)+maxTokens>capacity(model))throw new BoardError('GG-CORE context too small');
   const r=await exchange(env,{type:'inference_request',request_id:1,model_id:model,prompt,parameters:{max_tokens:maxTokens,temperature:0.3,top_p:0.9,top_k:40,stream:false,timeout_ms:120000}},signal);
   if(r.type!=='inference_response'||r.request_id!==1||r.error!=null||r.error_code!=null||r.finished!==true||typeof r.output!=='string'||!r.output.trim()||r.output.length>18000||!Number.isSafeInteger(r.tokens_generated)||r.tokens_generated<0||r.tokens_generated>maxTokens)throw failure('Generation failed or returned an incomplete response');
   return {model,finished:true,text:r.output,usage:{completion_tokens:r.tokens_generated},finishReason:'unknown'};
  }
 };
}
