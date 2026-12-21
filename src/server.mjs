import {localContext} from './gg-core.mjs';
import {createServer} from 'node:http';
import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';
import {meetingEvents} from './meeting-events.mjs';
import {meetingReplay,submissionId} from './meeting-replay.mjs';
import {assertActive,meetingCancellation} from './meeting-cancellation.mjs';
import {readFile,writeFile,rename,unlink,mkdir,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,basename} from 'node:path';
import {WorkspaceStore,StoreError} from './workspace-store.mjs';
import {loadLibrary} from './library.mjs';
import {BoardError,isFree,knownPrice,textModel,runMeeting} from './meeting.mjs';
import {selectProvider,providerInfo,PROVIDERS,inferencePlan,anthropicCatalogJson} from './providers.mjs';
import {directCatalog} from './direct-provider.mjs';
import {strictJson} from './strict-json.mjs';
import {createContextBroker} from './context-broker.mjs';
import {DEFAULT_SONIC_RIFT_URL,validateSonicRiftUrl,validateVoiceProfileJson,createSonicRiftClient} from './sonic-rift.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),port=Number(process.env.PORT??4173);
if(!Number.isInteger(port)||(port!==0&&(port<1024||port>65535)))throw Error('Invalid port');
let host='127.0.0.1:'+port,origin='http://'+host;
const sessionEnv={...process.env};
let allowPaid=sessionEnv.ALLOW_PAID_MODELS==='1';
let sessionEpoch=0;
const localSession=sessionEnv.C_SUITE_LOCAL_SESSION==='1';
const inAppCredentials=!localSession&&sessionEnv.C_SUITE_IN_APP_CREDS==='1';
const PROVIDER_KEY_VARS={ggcore:'CORE_AUTH_TOKEN',openrouter:'OPENROUTER_API_KEY',openai:'OPENAI_API_KEY',anthropic:'ANTHROPIC_API_KEY'};
const dbResolvedPath=resolve(root,sessionEnv.C_SUITE_DB_PATH??'local/workspace.sqlite');
const profileFilePath=dbResolvedPath+'.inference-profile.json';
const voiceProfileFilePath=dbResolvedPath+'.voice-profile.json';
const sessionVoice={endpoint:sessionEnv.C_SUITE_SONIC_RIFT_URL?validateSonicRiftUrl(sessionEnv.C_SUITE_SONIC_RIFT_URL):DEFAULT_SONIC_RIFT_URL,token:typeof sessionEnv.C_SUITE_SONIC_RIFT_TOKEN==='string'?sessionEnv.C_SUITE_SONIC_RIFT_TOKEN.trim():''};
// Match the launcher's parent-directory identity without redirecting database I/O.
const dbParent=dirname(dbResolvedPath);
const canonicalDb=resolve(await realpath(dbParent).catch(()=>dbParent),basename(dbResolvedPath));
const workspaceDbHash=createHash('sha256').update(process.platform==='win32'?canonicalDb.toLowerCase():canonicalDb).digest('hex').slice(0,16);
function validateProfileJson(raw){
 if(typeof raw!=='string'||raw.length>16000)throw new BoardError('Invalid inference profile');
 let p;try{p=strictJson(raw)}catch{throw new BoardError('Invalid inference profile')}
 if(!p||Array.isArray(p)||![1,2].includes(p.schemaVersion))throw new BoardError('Invalid inference profile');
 const checkRoute=(r,label)=>{
  if(!r||Array.isArray(r)||Object.keys(r).length!==2||!PROVIDERS.includes(r.provider)||typeof r.model!=='string'||!r.model.trim()||r.model!==r.model.trim()||r.model.length>200||/[\u0000-\u001f]/.test(r.model))throw new BoardError('Invalid '+label);
  return {provider:r.provider,model:r.model};
 };
 let globalDefault;
 if(p.schemaVersion===1){
  if(Object.keys(p).length!==2||!p.assignments||Array.isArray(p.assignments)||typeof p.assignments!=='object')throw new BoardError('Invalid inference profile');
  globalDefault={provider:'openrouter',model:'openrouter/free'};
 }else{
  if(Object.keys(p).length!==3||!p.globalDefault||!p.assignments||Array.isArray(p.assignments)||typeof p.assignments!=='object')throw new BoardError('Invalid inference profile');
  globalDefault=checkRoute(p.globalDefault,'globalDefault');
 }
 if(Object.keys(p.assignments).length>library.agents.size)throw new BoardError('Invalid inference profile');
 const assignments={};
 for(const [id,r] of Object.entries(p.assignments)){
  if(!library.agents.has(id))throw new BoardError('Invalid saved officer assignment');
  assignments[id]=checkRoute(r,'saved officer assignment');
 }
 return JSON.stringify({schemaVersion:2,globalDefault,assignments});
}
const instanceNonce=typeof sessionEnv.C_SUITE_INSTANCE_NONCE==='string'&&sessionEnv.C_SUITE_INSTANCE_NONCE.length>0?sessionEnv.C_SUITE_INSTANCE_NONCE:randomUUID();
function redactSecrets(text){
 let out=String(text??'');
 for(const k of Object.values(PROVIDER_KEY_VARS)){
  const secret=sessionEnv[k];
  if(typeof secret==='string'&&secret.length>=4)out=out.split(secret).join('[REDACTED]');
 }
 if(sessionVoice.token&&sessionVoice.token.length>=4)out=out.split(sessionVoice.token).join('[REDACTED]');
 return out;
}
const readyProbe=typeof sessionEnv.C_SUITE_READY_PROBE==='string'&&sessionEnv.C_SUITE_READY_PROBE.length>0?sessionEnv.C_SUITE_READY_PROBE:null;
const readyToken=typeof sessionEnv.C_SUITE_READY_TOKEN==='string'&&sessionEnv.C_SUITE_READY_TOKEN.length>0?sessionEnv.C_SUITE_READY_TOKEN:null;
function readyMatch(header){
 if(!readyProbe||!readyToken||typeof header!=='string')return false;
 const a=Buffer.from(header,'utf8'),b=Buffer.from(readyProbe,'utf8');
 return a.length===b.length&&timingSafeEqual(a,b);
}
const library=await loadLibrary(root),routerFor=(id,env=sessionEnv)=>selectProvider(id,env);
const assets=new Map([['/',['public/index.html','text/html']],['/app.js',['public/app.js','text/javascript']],['/boardroom-3d.mjs',['public/boardroom-3d.mjs','text/javascript']],['/voice-queue.mjs',['public/voice-queue.mjs','text/javascript']],['/local-voice.mjs',['public/local-voice.mjs','text/javascript']],['/sonic-rift-voice.mjs',['public/sonic-rift-voice.mjs','text/javascript']],['/style.css',['public/style.css','text/css']],['/presentation/models/manifest.json',['presentation/models/manifest.json','application/json; charset=utf-8']],['/presentation/models/boardroom-environment.glb',['presentation/models/boardroom-environment.glb','model/gltf-binary']]]);
for(const id of library.agents.keys()){assets.set('/portraits/'+id+'.png',['public/portraits/'+id+'.png','image/png']);assets.set('/presentation/models/'+id+'.glb',['presentation/models/'+id+'.glb','model/gltf-binary'])}
const json=(r,s,b)=>{r.writeHead(s,{'Content-Type':'application/json; charset=utf-8'});r.end(JSON.stringify(b))};
let busy=false,workspaceStore,activeMeeting=null;
const replay=meetingReplay();
async function store(){if(!workspaceStore){const dbPath=resolve(root,process.env.C_SUITE_DB_PATH??'local/workspace.sqlite');await mkdir(dirname(dbPath),{recursive:true,mode:0o700});workspaceStore=new WorkspaceStore(dbPath)}return workspaceStore}
async function body(req){let size=0,chunks=[];for await(const c of req){size+=c.length;if(size>400000)throw new BoardError('Request too large',413);chunks.push(c)}try{return strictJson(Buffer.concat(chunks).toString())}catch{throw new BoardError('Invalid JSON')}}
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 if(req.headers.host!==host)return json(res,403,{error:'Local host only'});
 const path=(req.url??'').split('?')[0];let emit=null,cancellation=null;
 try{
  if(req.method==='GET'&&assets.has(path)){const [p,m]=assets.get(path);let b;try{b=await readFile(resolve(root,p))}catch{return json(res,404,{error:'Not found'})}res.writeHead(200,{'Content-Type':m});return res.end(b)}
  if(req.method==='GET'&&path==='/api/ready'){if(!readyMatch(req.headers['x-csuite-ready-probe']))return json(res,404,{error:'Not found'});return json(res,200,{ok:true,pid:process.pid,readyToken})}
  if(req.method==='GET'&&path==='/api/instance')return json(res,200,{productId:'com.csuite.boardroom',pid:process.pid,workspaceDbHash,instanceNonce});
  if(req.method==='GET'&&path==='/api/config')return json(res,200,{allowPaid,inAppCredentials,...(localSession?{localSession:true}:{}),hasRuntimeProfile:true,sonicRiftSupported:true,factoryDefault:{provider:'openrouter',model:'openrouter/free',allowPaid:false},localVoiceEnabled:sessionEnv.C_SUITE_LOCAL_VOICE==='1',meetingEvents:true,hasKey:!!sessionEnv.OPENROUTER_API_KEY,providers:providerInfo(sessionEnv),agents:[...library.agents.values()].map(a=>({id:a.id,name:a.name,role:a.role,tagline:a.tagline,version:a.version,skills:a.skills.map(s=>({id:s.id,version:s.version,sourceTree:s.sourceTree,preferenceOptions:s.preferenceOptions})),crossoverSkills:a.crossoverSkills.map(s=>({id:s.id,version:s.version,sourceTree:s.sourceTree,preferenceOptions:s.preferenceOptions,reason:s.crossoverReason,capabilities:s.capabilities}))}))});
  if(req.method==='GET'&&path==='/api/models'){const envSnap={...sessionEnv},paidSnap=allowPaid;const id=new URL(req.url,origin).searchParams.get('provider')??'openrouter';if(!PROVIDERS.includes(id))throw new BoardError('Unknown inference provider');if(!['openrouter','ggcore'].includes(id)&&!paidSnap)throw new BoardError('Paid models disabled',403);const models=await routerFor(id,envSnap).models();return json(res,200,{provider:id,models:models.filter(m=>textModel(m)&&knownPrice(m)&&(paidSnap||id==='ggcore'||isFree(m))).map(m=>({id:m.id,context_length:m.context_length,pricing:m.pricing,free:id==='ggcore'||id==='openrouter'&&isFree(m),priceSource:m.priceSource??'provider-catalog'}))})}
  if(req.method==='POST'&&path==='/api/ggcore/check'){
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   if(busy)return json(res,409,{error:'Meeting or workspace operation already in progress'});
   busy=true;
   try{
    const {signal}=meetingCancellation(res,randomUUID());
    const input=await body(req);
    if(typeof input?.model!=='string'||Object.keys(input).length!==1)throw new BoardError('Choose one local model');
    const adapter=routerFor('ggcore',{...sessionEnv});
    const models=await adapter.models({signal});
    if(!models.some(m=>m.id===input.model))throw new BoardError('Select an available GG-CORE model');
    const reply=await adapter.complete({model:input.model,messages:[{role:'user',content:'Reply with the word READY.'}],maxTokens:32,signal});
    return json(res,200,{generated:true,matched:reply.text.trim()==='READY',tokens:reply.usage.completion_tokens});
   }finally{busy=false}
  }
  if(req.method==='POST'&&path==='/api/runtime/credentials'){
   if(!inAppCredentials&&!localSession)return json(res,404,{error:'Not found'});
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   if(busy)return json(res,409,{error:'Meeting or workspace operation already in progress'});
   const input=await body(req);
   if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.action!=='string')throw new BoardError('Invalid credential action');
   if(localSession&&(input.provider!=='ggcore'||!['setKey','removeKey'].includes(input.action)))throw new BoardError('Desktop session accepts only GG-CORE credentials',403);
   if(input.action==='setKey'){
    if(!PROVIDERS.includes(input.provider))throw new BoardError('Unknown inference provider');
    if(typeof input.key!=='string'||!input.key.trim()||input.key.length>512||/\s/.test(input.key))throw new BoardError('API key must be non-empty without whitespace');
    if(input.provider==='anthropic'&&input.extraModels!==undefined){
     if(typeof input.extraModels!=='string'||input.extraModels.length>1000)throw new BoardError('Invalid extra model IDs');
     anthropicCatalogJson(input.extraModels);
     if(input.extraModels.trim())sessionEnv.ANTHROPIC_MODEL_IDS=input.extraModels.trim();
     else delete sessionEnv.ANTHROPIC_MODEL_IDS;
    }
    if(input.provider==='openai'&&input.modelsJson!==undefined){
     if(typeof input.modelsJson!=='string'||input.modelsJson.length>16000)throw new BoardError('Invalid OpenAI model configuration');
     if(input.modelsJson.trim()){
      try{directCatalog(input.modelsJson)}catch(err){throw new BoardError(err.message,400)}
      sessionEnv.OPENAI_MODELS_JSON=input.modelsJson.trim();
     }else{
      delete sessionEnv.OPENAI_MODELS_JSON;
     }
    }
    if(input.provider==='ggcore')sessionEnv.C_SUITE_GG_CORE_CONTEXT=String(localContext(input.contextLength));
    sessionEnv[PROVIDER_KEY_VARS[input.provider]]=input.key;
    sessionEpoch++;
   }else if(input.action==='removeKey'){
    if(!PROVIDERS.includes(input.provider))throw new BoardError('Unknown inference provider');
    if(input.provider==='ggcore')delete sessionEnv.C_SUITE_GG_CORE_CONTEXT;
    delete sessionEnv[PROVIDER_KEY_VARS[input.provider]];
    if(input.provider==='anthropic')delete sessionEnv.ANTHROPIC_MODEL_IDS;
    if(input.provider==='openai')delete sessionEnv.OPENAI_MODELS_JSON;
    sessionEpoch++;
   }else if(input.action==='setPolicy'){
    if(typeof input.allowPaid!=='boolean')throw new BoardError('allowPaid must be boolean');
    allowPaid=input.allowPaid;
    sessionEnv.ALLOW_PAID_MODELS=allowPaid?'1':'0';
    sessionEnv.C_SUITE_OPENROUTER_FREE_ONLY=allowPaid?'0':'1';
    sessionEpoch++;
   }else{
    throw new BoardError('Unknown credential action');
   }
   return json(res,200,{ok:true,sessionEpoch,allowPaid,hasKey:!!sessionEnv.OPENROUTER_API_KEY,providers:providerInfo(sessionEnv)});
  }
  if(req.method==='GET'&&path==='/api/runtime/profile'){
   try{
    const raw=await readFile(profileFilePath,'utf8');
    try{return json(res,200,{profile:validateProfileJson(raw)})}catch{return json(res,200,{profile:raw})}
   }catch(e){
    if(e?.code==='ENOENT')return json(res,200,{profile:null});
    throw new BoardError('Failed to read workspace inference profile',500);
   }
  }
  if(req.method==='POST'&&path==='/api/runtime/profile'){
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   if(busy)return json(res,409,{error:'Meeting or workspace operation already in progress'});
   const input=await body(req);
   if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.action!=='string')throw new BoardError('Invalid profile action');
   if(input.action==='save'){
    const normalized=validateProfileJson(input.profileJson);
    await mkdir(dirname(profileFilePath),{recursive:true,mode:0o700});
    const tmp=profileFilePath+'.tmp-'+randomUUID();
    await writeFile(tmp,normalized,{mode:0o600});
    await rename(tmp,profileFilePath);
    return json(res,200,{ok:true,profile:normalized});
   }
   if(input.action==='delete'){
    try{await unlink(profileFilePath)}catch(e){if(e?.code!=='ENOENT')throw new BoardError('Failed to delete workspace inference profile',500)}
    return json(res,200,{ok:true});
   }
   throw new BoardError('Unknown profile action');
  }
  if(req.method==='GET'&&path==='/api/voice/profile'){
   let profile=null;
   try{
    const raw=await readFile(voiceProfileFilePath,'utf8');
    try{profile=validateVoiceProfileJson(raw,new Set(library.agents.keys()),{dropBlocked:true});sessionVoice.endpoint=JSON.parse(profile).endpoint}catch{profile=raw}
   }catch(e){if(e?.code!=='ENOENT')throw new BoardError('Failed to read voice profile',500)}
   return json(res,200,{profile,endpoint:sessionVoice.endpoint,hasToken:!!sessionVoice.token});
  }
  if(req.method==='POST'&&path==='/api/voice/profile'){
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   if(busy)return json(res,409,{error:'Meeting or workspace operation already in progress'});
   const input=await body(req);
   if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.action!=='string')throw new BoardError('Invalid voice profile action');
   if(input.action==='save'){
    const normalized=validateVoiceProfileJson(input.profileJson,new Set(library.agents.keys()));
    sessionVoice.endpoint=JSON.parse(normalized).endpoint;
    await mkdir(dirname(voiceProfileFilePath),{recursive:true,mode:0o700});
    const tmp=voiceProfileFilePath+'.tmp-'+randomUUID();
    await writeFile(tmp,normalized,{mode:0o600});
    await rename(tmp,voiceProfileFilePath);
    return json(res,200,{ok:true,profile:normalized,endpoint:sessionVoice.endpoint,hasToken:!!sessionVoice.token});
   }
   if(input.action==='delete'){
    try{await unlink(voiceProfileFilePath)}catch(e){if(e?.code!=='ENOENT')throw new BoardError('Failed to delete voice profile',500)}
    return json(res,200,{ok:true,endpoint:sessionVoice.endpoint,hasToken:!!sessionVoice.token});
   }
   if(input.action==='setConfig'){
    if(input.endpoint!==undefined)sessionVoice.endpoint=validateSonicRiftUrl(input.endpoint);
    if(input.token!==undefined){
     if(typeof input.token!=='string'||input.token.length>512||/\s/.test(input.token))throw new BoardError('Sonic Rift token must not contain whitespace');
     sessionVoice.token=input.token;
    }
    return json(res,200,{ok:true,endpoint:sessionVoice.endpoint,hasToken:!!sessionVoice.token});
   }
   if(input.action==='clearToken'){
    sessionVoice.token='';
    return json(res,200,{ok:true,endpoint:sessionVoice.endpoint,hasToken:false});
   }
   throw new BoardError('Unknown voice profile action');
  }
  if(req.method==='GET'&&path==='/api/voice/sonic-rift/health'){
   const client=createSonicRiftClient({baseUrl:sessionVoice.endpoint,token:sessionVoice.token});
   try{return json(res,200,{reachable:true,endpoint:client.origin,hasToken:!!sessionVoice.token,health:await client.health()})}
   catch(e){return json(res,502,{reachable:false,endpoint:client.origin,hasToken:!!sessionVoice.token,error:redactSecrets(e.message)})}
  }
  if(req.method==='GET'&&path==='/api/voice/sonic-rift/models'){
   const client=createSonicRiftClient({baseUrl:sessionVoice.endpoint,token:sessionVoice.token});
   return json(res,200,{models:await client.models()});
  }
  if(req.method==='GET'&&path==='/api/voice/sonic-rift/voices'){
   const client=createSonicRiftClient({baseUrl:sessionVoice.endpoint,token:sessionVoice.token});
   return json(res,200,{voices:await client.voices()});
  }
  if(req.method==='POST'&&path==='/api/voice/sonic-rift/speech'){
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   const input=await body(req);
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['input','model','voice','speed'].includes(k)))throw new BoardError('Only speech text, model, voice, and speed are permitted');
   const ctrl=new AbortController();
   // The request stream has already closed once its body is read; the response closes when the client disconnects.
   res.once('close',()=>{if(!res.writableFinished)ctrl.abort()});
   const client=createSonicRiftClient({baseUrl:sessionVoice.endpoint,token:sessionVoice.token});
   const result=await client.synthesize({input:input.input,model:input.model,voice:input.voice,speed:input.speed??1,signal:ctrl.signal});
   res.writeHead(200,{'Content-Type':result.contentType,'Content-Length':String(result.audio.length),'X-Audio-Watermark':result.watermark,'Cache-Control':'no-store'});
   return res.end(result.audio);
  }
  if(req.method==='POST'&&path==='/api/workspace'){
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   if(busy)return json(res,409,{error:'Meeting or workspace operation already in progress'});
   busy=true;try{const input=await body(req),result=(await store()).command(input);if(!['list','open','listMeetings','meetingHistory','knowledgeHistory','documentHistory','decisionHistory','evidenceRegister','deletionPreview','listScenarios','getScenario'].includes(input.action))replay.clear();return json(res,200,result)}finally{busy=false}
  }
  if(req.method==='POST'&&path==='/api/meeting/replay'){
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   const input=await body(req);
   if(!input||Object.keys(input).length!==3||!['organizationId','organizationRevision','submissionId'].every(k=>Object.hasOwn(input,k)))throw new BoardError('Exact submission and workspace scope required');
   const id=submissionId(input.submissionId),db=await store(),scope=db.assertRevision(input.organizationId,input.organizationRevision);
   const found=replay.get(scope,id);if(found?.status==='replay'||found?.status==='active')return json(res,200,found);
   const committed=db.committedSubmission(scope.id,id);return json(res,200,committed?{status:'committed',...committed}:{status:'unavailable'});
  }
  if(req.method==='POST'&&path==='/api/meeting/cancel'){
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   const input=await body(req);
   if(!input||Object.keys(input).length!==1||typeof input.turnId!=='string')throw new BoardError('Exact turn ID required');
   if(!activeMeeting||activeMeeting.turnId!==input.turnId)throw new BoardError('Turn no longer active; inspect its result or saved archive',409);
   const first=activeMeeting.cancel();
   return json(res,200,{requested:true,alreadyRequested:!first,turnId:input.turnId});
  }
  if(req.method==='POST'&&path==='/api/meeting'){
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   if(busy)return json(res,409,{error:'Meeting already in progress'});
   busy=true;cancellation=meetingCancellation(res,randomUUID());activeMeeting=cancellation;const signal=cancellation.signal;try{
    const input=await body(req);assertActive(signal);let saved=null,db,meetingContext=null,reassessment=null,knowledge={algorithm:'disabled',records:[],matched:0,omitted:0};
    if(input?.brokerMode!==undefined&&typeof input.brokerMode!=='boolean')throw new StoreError('Invalid broker mode');
    if(input?.brokerMode&&(!input.includeKnowledge||input.evidenceMode!==true))throw new StoreError('Context broker requires explicit saved knowledge and evidence mode');
    if(input?.includeKnowledge!==undefined&&typeof input.includeKnowledge!=='boolean')throw new StoreError('Invalid knowledge selection');
    if(Object.hasOwn(input??{},'organizationId')||Object.hasOwn(input??{},'organizationRevision')){
     db=await store();saved=db.assertRevision(input.organizationId,input.organizationRevision);
     if(input.organization?.name!==saved.name||input.organization?.context!==saved.context)throw new StoreError('Workspace context changed; reopen or explicitly update',409);
     if(input.history!==undefined&&(!Array.isArray(input.history)||input.history.length))throw new StoreError('Saved meeting history is server-owned; reopen or start a new meeting',409);
     meetingContext=db.meetingContext(saved.id,saved.revision,input.meetingId??null,input.expectedTurn??0);
     input.history=meetingContext.history;
    }
    if(!saved&&(Object.hasOwn(input??{},'meetingId')||Object.hasOwn(input??{},'expectedTurn')))throw new StoreError('Meeting cursor requires saved workspace');
    if(Object.hasOwn(input??{},'selectedKnowledge')){
     if(!saved||input.includeKnowledge!==true||input.brokerMode||input.reassessment!==undefined)throw new StoreError('Pinned knowledge requires explicit saved knowledge without broker or reassessment');
     knowledge=db.retrievePinned(saved.id,saved.revision,input.selectedKnowledge);
    }else if(input?.includeKnowledge){if(!saved)throw new StoreError('Select a saved workspace before including knowledge');knowledge=db.retrieve(saved.id,saved.revision,input.message)}
    if(input.reassessment!==undefined){
     if(!saved||input.mode!=='direct'||input.evidenceMode!==true||input.includeKnowledge!==true)throw new StoreError('Reassessment requires saved direct consultation and explicit evidence/knowledge sharing');
     const selected=db.reassessment(saved.id,saved.revision,input.reassessment,input.agentId);reassessment=selected.requirement;
     // Mandatory support is never silently displaced by relevance ranking.
     const support=selected.records,chars=support.reduce((n,r)=>n+JSON.stringify(r).length,0);
     if(chars>12000)throw new StoreError('Reassessment supporting records exceed initial context budget; review the supporting sources',409);
     const other=db.retrieve(saved.id,saved.revision,input.message,{exclude:reassessment.sourceRefs,maxRecords:4-support.length,maxChars:12000-chars});
     knowledge={algorithm:'lexical-v1',records:[...support,...other.records],matched:support.length+other.matched,omitted:other.omitted};
    }
    if(saved&&!db.refsCurrent(saved.id,db.mergeRefs(meetingContext.refs,knowledge.records)))throw new StoreError('Meeting source lineage is stale or exceeds its validation budget; start a new meeting',409);
    const stream=req.headers.accept==='application/x-ndjson';
    const key=req.headers['x-boardroom-submission'];let remember=null;
    if(key!==undefined){
     if(!saved||!stream)throw new BoardError('Submission recovery requires a saved streaming meeting');
     submissionId(key);
     if(db.committedSubmission(saved.id,key))throw new StoreError('Submission already committed; recover instead',409);
     assertActive(signal);remember=replay.begin(saved,key);
    }
    if(stream){
     res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'});res.flushHeaders();
     emit=meetingEvents(meetingContext?.meetingId??randomUUID(),event=>{remember?.(event);if(!res.destroyed)res.write(JSON.stringify(event)+'\n')},cancellation.turnId);
     emit('turn.started');
    }
    // Legacy clients retain the original no-key diagnostic; explicit mappings never fall back.
    const envSnap={...sessionEnv},paidSnap=allowPaid;
    const defaultProvider=input?.defaultProvider??'openrouter';
    if(input?.officerInference===undefined&&defaultProvider==='openrouter'&&!envSnap.OPENROUTER_API_KEY)routerFor('openrouter',envSnap);
    const plan=inferencePlan(input,library.agents.keys(),paidSnap),catalogs=new Map();
    const resolveInference=async id=>{
     assertActive(signal);const route=plan.routes[id];if(!route)throw new BoardError('Officer has no authorized inference assignment');
     if(!catalogs.has(route.provider)){const adapter=routerFor(route.provider,envSnap);catalogs.set(route.provider,{adapter,models:await adapter.models({signal})})}
     assertActive(signal);const {adapter,models}=catalogs.get(route.provider);
     return {provider:route.provider,model:models.find(m=>m.id===route.model),complete:async args=>{assertActive(signal);const result=await adapter.complete({...args,signal});assertActive(signal);return result}};
    };
    // Consent covers every potential destination, including prior history and CEO synthesis.
    if(saved&&meetingContext.expectedTurn>0){const prior=db.meetingHistory(saved.id,meetingContext.meetingId).turns.at(-1);const previous=prior?.inferenceDestinations??['openrouter'];if((plan.destinations.some(p=>!previous.includes(p))||previous.some(p=>!plan.destinations.includes(p)))&&input.allowProviderSharing!==true)throw new StoreError('New provider destination requires explicit context-sharing consent',409)}
    const broker=input.brokerMode?createContextBroker(knowledge,(query,options)=>db.retrieve(saved.id,saved.revision,query,options),records=>{db.assertRevision(saved.id,saved.revision);if(!db.refsCurrent(saved.id,db.mergeRefs(meetingContext.refs,records)))throw new StoreError('Broker source lineage changed',409)}):null;
    const result=await runMeeting({...input,model:plan.routes[input.mode==='direct'?input.agentId:'alex']?.model??input.model},{library,resolveInference,allowPaid:paidSnap,knowledge,broker,reassessment,signal,onProgress:(type,payload)=>emit?.(type,payload)});
    assertActive(signal);
    if(reassessment)result.reassessment=reassessment;
    if(key!==undefined)result.submissionId=key;
    result.officerInference=plan.routes;result.inferenceDestinations=plan.destinations;
    if(saved){try{
     const records=db.save(saved.id,saved.revision,result.results.flatMap(x=>x.artifacts??[]),library.agents,broker?broker.records():knowledge.records,{context:meetingContext,message:input.message.trim(),result}),byId=new Map(records.map(x=>[x.artifactId,x]));
     for(const x of result.results)if(x.artifacts)x.artifacts=x.artifacts.map(a=>byId.get(a.artifactId));
     result.persistence={status:'saved',organizationId:saved.id,meetingId:meetingContext.meetingId,turn:meetingContext.expectedTurn+1};
    }catch{result.persistence={status:'failed',organizationId:saved.id,error:'Meeting and drafts not saved; export this meeting and start a new meeting before retrying'}}}
    if(saved&&result.persistence?.status==='saved'){try{result.evidenceRequirements=db.evidenceRegister(saved.id)}catch{result.evidenceRegisterUnavailable=true}}
    if(emit){const finish=emit;emit=null;finish('turn.completed',{result});return res.end()}
    return json(res,200,result);
   }finally{activeMeeting=null;busy=false}
  }
  return json(res,404,{error:'Not found'});
 }catch(e){const cancelled=!!cancellation?.signal.aborted;const error=redactSecrets(cancelled?'Meeting cancelled before local commit; provider work or charges may still occur':(e instanceof BoardError||e instanceof StoreError)?e.message:'Local server error');if(emit){emit(cancelled?'turn.cancelled':'turn.failed',{error});if(!res.destroyed)return res.end();return}if(res.destroyed)return;if(res.headersSent){res.destroy();return}return json(res,cancelled?409:(e instanceof BoardError||e instanceof StoreError)?e.status:500,{error,...(cancelled?{cancelled:true}:{})})}
});
server.requestTimeout=30000;server.headersTimeout=15000;
const shutdown=()=>{try{workspaceStore?.close?.()}catch{}server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),1000).unref()};
process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
server.listen(port,'127.0.0.1',()=>{const addr=server.address();const bound=addr&&typeof addr==='object'?addr.port:port;globalThis.__CSUITE_BOUND_PORT__=bound;host='127.0.0.1:'+bound;origin='http://'+host;console.log('C-Suite boardroom: '+origin);if(readyProbe&&readyToken)console.log('C_SUITE_READY '+JSON.stringify({port:bound,pid:process.pid,workspaceDbHash,instanceNonce}))});
