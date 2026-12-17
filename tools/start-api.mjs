// Interactive source launcher. Never load .env or persist a provider credential.
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {createServer} from 'node:net';
import {fileURLToPath} from 'node:url';
import {launcherProfile} from './launcher-profile.mjs';

const [major,minor]=process.versions.node.split('.').map(Number);
if(major<22||(major===22&&minor<13))throw Error('Install Node.js 22.13 or newer.');
if(!process.stdin.isTTY)throw Error('Start from an interactive terminal.');
const profile=launcherProfile({root:fileURLToPath(new URL('../',import.meta.url)),profileDir:process.env.C_SUITE_PROFILE_DIR});
const url='http://127.0.0.1:4173';
const probe=createServer();
await new Promise((resolve,reject)=>{
 probe.once('error',()=>reject(Error('Port 4173 unavailable. Close any earlier boardroom first.')));
 probe.listen(4173,'127.0.0.1',()=>probe.close(resolve));
});
console.log('C-Suite | Choose one provider or both. Press Enter to skip a key.');
console.log('Keys are hidden and held in memory. Close this window to stop the server.');
console.log('OpenRouter defaults to free-only. Paid inference requires an additional local opt-in.');
for(const name of ['OPENROUTER_API_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY','OPENAI_MODELS_JSON','ANTHROPIC_MODELS_JSON','C_SUITE_DB_PATH','C_SUITE_OPENROUTER_MAX_USD_PER_M'])delete process.env[name];
process.env.C_SUITE_DB_PATH=profile.path;
console.log('Workspace database: '+profile.path);
if(profile.external)console.log('Explicit persistent profile selected. Existing source-local data is unchanged; no migration occurs.');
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
}finally{reader.close()}
if(!process.env.OPENROUTER_API_KEY&&!process.env.ANTHROPIC_API_KEY)throw Error('At least one API key is required.');
process.env.ALLOW_PAID_MODELS=(process.env.ANTHROPIC_API_KEY||process.env.C_SUITE_OPENROUTER_MAX_USD_PER_M)?'1':'0';
process.env.C_SUITE_OPENROUTER_FREE_ONLY=process.env.C_SUITE_OPENROUTER_MAX_USD_PER_M?'0':'1';
process.env.PORT='4173';
if(process.env.ANTHROPIC_API_KEY){
 // USD per token. Use the higher long-context Haiku rates as a conservative estimate.
 process.env.ANTHROPIC_MODELS_JSON=JSON.stringify([
  {id:'claude-sonnet-5-5',context_length:1000000,pricing:{prompt:'0.000002',completion:'0.000010'}},
  {id:'claude-haiku-5-5',context_length:1000000,pricing:{prompt:'0.0000005',completion:'0.0000025'}},
  {id:'claude-opus-5-5',context_length:1000000,pricing:{prompt:'0.000004',completion:'0.000020'}}
 ]);
 console.log('Claude: Runtime settings > Allow paid inference > select Alex and Claude > load models > choose Haiku, Sonnet or Opus if available > Assign to executive.');
}
await import('../src/server.mjs');
console.log('Open '+url+' and start with a direct conversation. No consultation runs automatically.');
