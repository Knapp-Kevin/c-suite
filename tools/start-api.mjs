// Source and desktop-browser launcher. Never load .env or persist a provider credential.
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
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
  if(process.platform==='win32')spawn('cmd',['/c','start','',targetUrl],{detached:true,stdio:'ignore'}).unref();
  else if(process.platform==='darwin')spawn('open',[targetUrl],{detached:true,stdio:'ignore'}).unref();
  else spawn('xdg-open',[targetUrl],{detached:true,stdio:'ignore'}).unref();
 }catch{}
}

async function detectRunningCSuite(baseUrl){
 try{
  const res=await fetch(baseUrl+'/api/config',{signal:AbortSignal.timeout(1200),redirect:'error'});
  if(!res.ok)return false;
  const cfg=await res.json();
  return Array.isArray(cfg?.agents)&&cfg.agents.length===9&&Array.isArray(cfg?.providers);
 }catch{return false}
}

async function portAvailable(candidatePort){
 const probe=createServer();
 try{
  await new Promise((resolve,reject)=>{
   probe.once('error',reject);
   probe.listen(candidatePort,'127.0.0.1',()=>probe.close(resolve));
  });
  return true;
 }catch{return false}
}

const profile=launcherProfile({root:fileURLToPath(new URL('../',import.meta.url)),profileDir:process.env.C_SUITE_PROFILE_DIR});
const basePort=(appMode&&/^\d+$/.test(process.env.C_SUITE_APP_PORT??''))?Number(process.env.C_SUITE_APP_PORT):4173;
const defaultUrl='http://127.0.0.1:'+basePort;

if(appMode){
 if(await detectRunningCSuite(defaultUrl)){
  console.log('C-Suite is already running at '+defaultUrl);
  openBrowser(defaultUrl);
  process.exit(0);
 }
}

const basePortFree=await portAvailable(basePort);
let targetPort=String(basePort);
if(!basePortFree){
 if(!appMode)throw Error('Port 4173 unavailable. Close any earlier boardroom first.');
 console.log('Port '+basePort+' is in use by another application; starting C-Suite on an available local port.');
 targetPort='0';
}

console.log(offline?'C-Suite | Offline workspace; no provider credentials loaded.':appMode?'C-Suite | Starting local executive workspace (configure providers in Runtime settings).':'C-Suite | Choose one provider or both. Press Enter to skip a key; skip both for offline use.');
console.log('Keys are held in server memory only for this session. Close this window to stop the server.');
console.log('Factory default: OpenRouter (openrouter/free), paid inference disabled.');
for(const name of ['OPENROUTER_API_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY','OPENAI_MODELS_JSON','ANTHROPIC_MODELS_JSON','ANTHROPIC_MODEL_IDS','C_SUITE_DB_PATH','C_SUITE_OPENROUTER_MAX_USD_PER_M','C_SUITE_IN_APP_CREDS'])delete process.env[name];
process.env.C_SUITE_DB_PATH=profile.path;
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
const readyProbe=randomUUID(),readyToken=randomUUID();
process.env.C_SUITE_READY_PROBE=readyProbe;process.env.C_SUITE_READY_TOKEN=readyToken;
delete globalThis.__CSUITE_BOUND_PORT__;
await import('../src/server.mjs');
let ready=false,boundUrl=defaultUrl;
for(let i=0;i<50;i++){
 const boundPort=globalThis.__CSUITE_BOUND_PORT__;
 if(Number.isInteger(boundPort)&&boundPort>0){
  boundUrl='http://127.0.0.1:'+boundPort;
  try{const response=await fetch(boundUrl+'/api/ready',{headers:{'x-csuite-ready-probe':readyProbe},signal:AbortSignal.timeout(250),redirect:'error'});
  if(response.ok){const state=await response.json();if(state.ok===true&&state.pid===process.pid&&state.readyToken===readyToken){ready=true;break}}}catch{}
 }
 await delay(100);
}
if(!ready){console.error('C-Suite did not confirm local readiness.');process.exit(1)}
console.log('Open '+boundUrl+' to use the workspace. No consultation runs automatically.');
if(appMode)openBrowser(boundUrl);
