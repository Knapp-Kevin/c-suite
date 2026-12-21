// Source and desktop-browser launcher. Never load .env or persist a provider credential.
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {closeSync,existsSync,mkdirSync,openSync,readFileSync,realpathSync,renameSync,statSync,unlinkSync,writeFileSync,writeSync} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {launcherProfile} from './launcher-profile.mjs';
import {anthropicCatalogJson} from '../src/providers.mjs';

const [major,minor]=process.versions.node.split('.').map(Number);
if(major<22||(major===22&&minor<13))throw Error('Install Node.js 22.13 or newer.');
const args=process.argv.slice(2);
if(args.length>1||args.some(a=>!['--offline','--app','--console'].includes(a)))throw Error('Usage: node tools/start-api.mjs [--app | --offline | --console]');
const offline=args.includes('--offline');
const appMode=args.includes('--app');
if(!offline&&!appMode&&!process.stdin.isTTY)throw Error('Start from an interactive terminal, or use --app or --offline.');

function openBrowser(targetUrl){
 if(process.env.C_SUITE_NO_BROWSER==='1')return;
 try{
  const cmd=process.platform==='win32'?['cmd',['/c','start','',targetUrl]]:process.platform==='darwin'?['open',[targetUrl]]:['xdg-open',[targetUrl]];
  const child=spawn(cmd[0],cmd[1],{detached:true,stdio:'ignore'});
  child.on('error',()=>console.log('Open '+targetUrl+' in your browser manually.'));
  child.unref();
 }catch{
  console.log('Open '+targetUrl+' in your browser manually.');
 }
}

function canonicalProfilePath(p){
 const abs=resolve(p);
 const dir=dirname(abs);
 let realDir=dir;
 try{mkdirSync(dir,{recursive:true,mode:0o700});realDir=realpathSync(dir)}catch{}
 const joined=join(realDir,basename(abs));
 return process.platform==='win32'?joined.toLowerCase():joined;
}

function isPidAlive(pid){
 if(!Number.isInteger(pid)||pid<=0)return false;
 try{process.kill(pid,0);return true}catch(e){return e?.code==='EPERM'}
}

async function acquireLaunchLock(lockFile){
 const deadline=Date.now()+10000;
 while(true){
  try{
   const fd=openSync(lockFile,'wx',0o600);
   try{writeSync(fd,JSON.stringify({pid:process.pid,startedAt:Date.now()}))}finally{closeSync(fd)}
   return ()=>{try{unlinkSync(lockFile)}catch{}};
  }catch(e){
   if(e?.code!=='EEXIST')throw e;
   try{
    const st=statSync(lockFile);
    const info=JSON.parse(readFileSync(lockFile,'utf8'));
    if(Date.now()-st.mtimeMs>15000&&!isPidAlive(info?.pid)){unlinkSync(lockFile);continue}
   }catch{}
   if(Date.now()>deadline)throw Error('Timed out waiting for workspace startup lock');
   await delay(100);
  }
 }
}

async function detectRunningWorkspaceInstance(instanceFile,expectedDbHash){
 if(!existsSync(instanceFile))return null;
 let meta;
 try{meta=JSON.parse(readFileSync(instanceFile,'utf8'))}catch{return null}
 if(!meta||meta.productId!=='com.csuite.boardroom'||!Number.isInteger(meta.pid)||meta.pid<=0||!Number.isInteger(meta.port)||meta.port<1024||meta.port>65535||meta.workspaceDbHash!==expectedDbHash||typeof meta.instanceNonce!=='string'||!meta.instanceNonce){
  if(!isPidAlive(meta?.pid))try{unlinkSync(instanceFile)}catch{}
  return null;
 }
 if(!isPidAlive(meta.pid)){
  try{unlinkSync(instanceFile)}catch{}
  return null;
 }
 const baseUrl='http://127.0.0.1:'+meta.port;
 for(let attempt=0;attempt<3;attempt++){
  try{
   const res=await fetch(baseUrl+'/api/instance',{signal:AbortSignal.timeout(700),redirect:'error'});
   if(res.ok){
    const live=await res.json();
    if(live?.productId==='com.csuite.boardroom'&&live.pid===meta.pid&&live.workspaceDbHash===expectedDbHash&&live.instanceNonce===meta.instanceNonce){
     return baseUrl;
    }
    return null;
   }
  }catch{}
  await delay(100);
 }
 return null;
}

async function portAvailable(candidatePort){
 const probe=createServer();
 try{
  await new Promise((resolveDone,reject)=>{
   probe.once('error',reject);
   probe.listen(candidatePort,'127.0.0.1',()=>probe.close(resolveDone));
  });
  return true;
 }catch{return false}
}

const profile=launcherProfile({root:fileURLToPath(new URL('../',import.meta.url)),profileDir:process.env.C_SUITE_PROFILE_DIR});
const canonicalDb=canonicalProfilePath(profile.path);
const workspaceDbHash=createHash('sha256').update(canonicalDb).digest('hex').slice(0,16);
const instanceFile=canonicalDb+'.instance.json';
const lockFile=canonicalDb+'.launch.lock';
const basePort=(appMode&&/^\d+$/.test(process.env.C_SUITE_APP_PORT??''))?Number(process.env.C_SUITE_APP_PORT):4173;
const defaultUrl='http://127.0.0.1:'+basePort;

delete process.env.CORE_AUTH_TOKEN;
delete process.env.C_SUITE_LOCAL_SESSION;
for(const name of ['OPENROUTER_API_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY','OPENAI_MODELS_JSON','ANTHROPIC_MODELS_JSON','ANTHROPIC_MODEL_IDS','C_SUITE_DB_PATH','C_SUITE_OPENROUTER_MAX_USD_PER_M','C_SUITE_IN_APP_CREDS','C_SUITE_INSTANCE_NONCE'])delete process.env[name];
if(!(process.env.C_SUITE_ALLOW_LOOPBACK_MOCKS==='1'&&process.env.C_SUITE_NO_BROWSER==='1')){
 for(const name of ['C_SUITE_ALLOW_LOOPBACK_MOCKS','C_SUITE_OPENROUTER_BASE_URL','C_SUITE_ANTHROPIC_BASE_URL','C_SUITE_OPENAI_BASE_URL'])delete process.env[name];
}
process.env.C_SUITE_DB_PATH=profile.path;
// Optional local voice: Start-Sonic-Rift-Voice.cmd keeps its loopback bearer token here.
if(!process.env.C_SUITE_SONIC_RIFT_TOKEN){
 try{const t=readFileSync(fileURLToPath(new URL('../local/sonic-rift/api-token',import.meta.url)),'utf8').trim();if(/^[A-Za-z0-9_-]{32,128}$/.test(t))process.env.C_SUITE_SONIC_RIFT_TOKEN=t}catch{}
}

const releaseLock=appMode?await acquireLaunchLock(lockFile):()=>{};
let boundUrl=defaultUrl;
try{
 if(appMode){
  const runningUrl=await detectRunningWorkspaceInstance(instanceFile,workspaceDbHash);
  if(runningUrl){
   console.log('C-Suite is already running for this workspace at '+runningUrl);
   openBrowser(runningUrl);
   releaseLock();
   process.exit(0);
  }
 }

 const basePortFree=await portAvailable(basePort);
 let targetPort=String(basePort);
 if(!basePortFree){
  if(!appMode)throw Error('Port 4173 unavailable. Close any earlier boardroom first.');
  console.log('Port '+basePort+' is in use by another workspace or application; starting C-Suite on an available local port.');
  targetPort='0';
 }

 console.log(offline?'C-Suite | Offline workspace; no provider credentials loaded.':appMode?'C-Suite | Starting local executive workspace (configure providers in Settings).':'C-Suite | Choose one provider or both. Press Enter to skip a key; skip both for offline use.');
 console.log('Keys are held in server memory only for this session. Close this window to stop the server.');
 console.log('Factory default: OpenRouter (openrouter/free), paid inference disabled.');
 console.log('Workspace database: '+profile.path);
 if(profile.external)console.log('Explicit persistent profile selected. Existing source-local data is unchanged; no migration occurs.');

 if(!offline&&!appMode){
  const reader=createInterface({input:process.stdin,output:new Writable({write(_c,_e,done){done()}}),terminal:true,historySize:0});
  reader.on('SIGINT',()=>process.exit(130));
  try{
   for(const [name,label] of [['OPENROUTER_API_KEY','OpenRouter'],['ANTHROPIC_API_KEY','Claude (Anthropic)']]){
    process.stdout.write(label+' API key: ');
    const key=(await reader.question('')).trim();
    process.stdout.write('\n');
    if(!key)continue;
    if(/\s/.test(key))throw Error('Invalid key format. Restart this launcher.');
    process.env[name]=key;
   }
   if(process.env.OPENROUTER_API_KEY){
    process.stdout.write('OpenRouter paid rates in USD per million input/output tokens (two decimals separated by space, Enter for free-only): ');
    const caps=(await reader.question('')).trim();
    process.stdout.write('\n');
    if(caps){
     if(!/^\d+(?:\.\d{1,6})? +\d+(?:\.\d{1,6})?$/.test(caps))throw Error('Invalid rate limits. Restart this launcher.');
     const [prompt,completion]=caps.split(/ +/).map(Number);
     if(![prompt,completion].every(n=>Number.isFinite(n)&&n>0&&n<=1000))throw Error('Rate limits must be positive and at most 1000 USD per million tokens.');
     process.env.C_SUITE_OPENROUTER_MAX_USD_PER_M=JSON.stringify({prompt,completion});
     console.log('OpenRouter paid price ceilings: '+prompt+' input / '+completion+' output USD per million tokens. Use a provider API key credit cap for total spending.');
    }
   }
   if(process.env.ANTHROPIC_API_KEY){
    process.stdout.write('Optional extra Claude exact model IDs (comma-separated, Enter for Haiku/Sonnet/Opus defaults): ');
    const extra=(await reader.question('')).trim();
    process.stdout.write('\n');
    process.env.ANTHROPIC_MODELS_JSON=anthropicCatalogJson(extra);
   }
  }finally{reader.close()}
 }

 if(offline){
  process.env.C_SUITE_LOCAL_VOICE='0';
  console.log('Starting offline: inference is disabled.');
 }
 if(appMode){
  process.env.C_SUITE_IN_APP_CREDS='1';
  process.env.ALLOW_PAID_MODELS='0';
  process.env.C_SUITE_OPENROUTER_FREE_ONLY='1';
 }else{
  if(!offline&&!process.env.OPENROUTER_API_KEY&&!process.env.ANTHROPIC_API_KEY)console.log('Starting offline: inference is disabled.');
  process.env.ALLOW_PAID_MODELS=(process.env.ANTHROPIC_API_KEY||process.env.C_SUITE_OPENROUTER_MAX_USD_PER_M)?'1':'0';
  process.env.C_SUITE_OPENROUTER_FREE_ONLY=process.env.C_SUITE_OPENROUTER_MAX_USD_PER_M?'0':'1';
 }
 process.env.PORT=targetPort;
 if(process.env.ANTHROPIC_API_KEY){
  console.log('Claude: Runtime settings > Allow paid inference > select Claude (Anthropic) > Load provider models > choose Haiku, Sonnet or Opus > Assign to executive or Assign to all executives.');
 }
 // Confirm this exact process owns the ready loopback service before announcing success.
 const readyProbe=randomUUID(),readyToken=randomUUID(),instanceNonce=randomUUID();
 process.env.C_SUITE_READY_PROBE=readyProbe;process.env.C_SUITE_READY_TOKEN=readyToken;process.env.C_SUITE_INSTANCE_NONCE=instanceNonce;
 delete globalThis.__CSUITE_BOUND_PORT__;
 await import('../src/server.mjs');
 let ready=false,boundPort=basePort;
 for(let i=0;i<50;i++){
  const p=globalThis.__CSUITE_BOUND_PORT__;
  if(Number.isInteger(p)&&p>0){
   boundPort=p;
   boundUrl='http://127.0.0.1:'+p;
   try{const response=await fetch(boundUrl+'/api/ready',{headers:{'x-csuite-ready-probe':readyProbe},signal:AbortSignal.timeout(250),redirect:'error'});
   if(response.ok){const state=await response.json();if(state.ok===true&&state.pid===process.pid&&state.readyToken===readyToken){ready=true;break}}}catch{}
  }
  await delay(100);
 }
 if(!ready){console.error('C-Suite did not confirm local readiness.');process.exit(1)}
 if(appMode){
  const tmpInst=instanceFile+'.tmp-'+randomUUID();
  writeFileSync(tmpInst,JSON.stringify({productId:'com.csuite.boardroom',pid:process.pid,port:boundPort,workspaceDbHash,instanceNonce,startedAt:new Date().toISOString()})+'\n',{mode:0o600});
  renameSync(tmpInst,instanceFile);
  const cleanup=()=>{try{const cur=JSON.parse(readFileSync(instanceFile,'utf8'));if(cur?.instanceNonce===instanceNonce)unlinkSync(instanceFile)}catch{}};
  process.once('exit',cleanup);
  process.once('SIGINT',()=>{cleanup();process.exit(0)});
  process.once('SIGTERM',()=>{cleanup();process.exit(0)});
 }
}finally{
 releaseLock();
}
console.log('Open '+boundUrl+' to use the workspace. No consultation runs automatically.');
if(appMode)openBrowser(boundUrl);
