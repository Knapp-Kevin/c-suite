// Interactive source launcher. Never load .env or persist a provider credential.
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {createServer} from 'node:net';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {launcherProfile} from './launcher-profile.mjs';
import {anthropicCatalogJson} from '../src/providers.mjs';

const [major,minor]=process.versions.node.split('.').map(Number);
if(major<22||(major===22&&minor<13))throw Error('Install Node.js 22.13 or newer.');
const args=process.argv.slice(2);
if(args.length>1||args.some(a=>a!=='--offline'))throw Error('Usage: node tools/start-api.mjs [--offline]');
const offline=args.includes('--offline');
if(!offline&&!process.stdin.isTTY)throw Error('Start from an interactive terminal, or use --offline.');
const profile=launcherProfile({root:fileURLToPath(new URL('../',import.meta.url)),profileDir:process.env.C_SUITE_PROFILE_DIR});
const url='http://127.0.0.1:4173';
const probe=createServer();
await new Promise((resolve,reject)=>{
 probe.once('error',()=>reject(Error('Port 4173 unavailable. Close any earlier boardroom first.')));
 probe.listen(4173,'127.0.0.1',()=>probe.close(resolve));
});
console.log(offline?'C-Suite | Offline workspace; no provider credentials loaded.':'C-Suite | Choose one provider or both. Press Enter to skip a key; skip both for offline use.');
console.log('Keys are hidden and held in memory. Close this window to stop the server.');
console.log('OpenRouter defaults to free-only. Paid inference requires an additional local opt-in.');
for(const name of ['OPENROUTER_API_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY','OPENAI_MODELS_JSON','ANTHROPIC_MODELS_JSON','ANTHROPIC_MODEL_IDS','C_SUITE_DB_PATH','C_SUITE_OPENROUTER_MAX_USD_PER_M'])delete process.env[name];
process.env.C_SUITE_DB_PATH=profile.path;
console.log('Workspace database: '+profile.path);
if(profile.external)console.log('Explicit persistent profile selected. Existing source-local data is unchanged; no migration occurs.');
if(!offline){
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
  process.stdout.write('Optional extra Claude exact model IDs (comma-separated, Enter for Haiku/Sonnet/Opus 5.5 defaults): ');
  const extra=(await reader.question('')).trim();
  process.stdout.write('\n');
  process.env.ANTHROPIC_MODELS_JSON=anthropicCatalogJson(extra);
 }
}finally{reader.close()}
}
if(!process.env.OPENROUTER_API_KEY&&!process.env.ANTHROPIC_API_KEY)console.log('Starting offline: inference is disabled.');
if(offline)process.env.C_SUITE_LOCAL_VOICE='0';
process.env.ALLOW_PAID_MODELS=(process.env.ANTHROPIC_API_KEY||process.env.C_SUITE_OPENROUTER_MAX_USD_PER_M)?'1':'0';
process.env.C_SUITE_OPENROUTER_FREE_ONLY=process.env.C_SUITE_OPENROUTER_MAX_USD_PER_M?'0':'1';
process.env.PORT='4173';
if(process.env.ANTHROPIC_API_KEY){
 console.log('Claude: Runtime settings > Allow paid inference > select Claude (Anthropic) > Load provider models > choose Haiku, Sonnet or Opus > Assign to executive or Assign to all executives.');
}
// Confirm this exact process owns the ready loopback service before announcing success.
const readyProbe=randomUUID(),readyToken=randomUUID();
process.env.C_SUITE_READY_PROBE=readyProbe;process.env.C_SUITE_READY_TOKEN=readyToken;
await import('../src/server.mjs');
let ready=false;
for(let i=0;i<40;i++){
 try{const response=await fetch(url+'/api/ready',{headers:{'x-csuite-ready-probe':readyProbe},signal:AbortSignal.timeout(250),redirect:'error'});
 if(response.ok){const state=await response.json();if(state.ok===true&&state.pid===process.pid&&state.readyToken===readyToken){ready=true;break}}}catch{}
 await delay(100);
}
if(!ready){console.error('C-Suite did not confirm local readiness.');process.exit(1)}
console.log('Open '+url+' to use the workspace. No consultation runs automatically.');
