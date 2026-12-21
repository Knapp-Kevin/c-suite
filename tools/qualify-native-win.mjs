// Windows-only, interactive desktop. No policy changes, live inference or real profiles.
import {execFileSync,spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir,release} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';

const [source,expected,option,...extra]=process.argv.slice(2);
if(!source||!/^[0-9a-f]{64}$/i.test(expected??'')||extra.length||(option&&option!=='--voice'))
 throw Error('Usage: node tools/qualify-native-win.mjs PATH_TO_EXE APPROVED_SHA256 [--voice]');
if(process.platform!=='win32')throw Error('Requires an interactive Windows desktop');
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const exe=resolve(source),pin=expected.toLowerCase();
assert.equal(hash(exe),pin,'Application does not match approved SHA-256');
const root=fileURLToPath(new URL('../',import.meta.url));
const work=mkdtempSync(join(tmpdir(),'cs-desktop-'));
const profile=join(work,'profile'),db=join(profile,'workspace.sqlite'),stage=join(work,'stage');
const install=join(work,'app'),app=join(install,'c-suite.exe'),node=join(install,'runtime','node.exe');
mkdirSync(profile);
console.log('Isolated qualification directory',work);
const ps=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
const env={...process.env};
for(const key of Object.keys(env))if(/^(C_SUITE_|WEBVIEW2_|OPENROUTER_|ANTHROPIC_|SONIC_RIFT_|ALLOW_PAID_MODELS|NODE_OPTIONS)/i.test(key))delete env[key];
Object.assign(env,{C_SUITE_APP_DATA_DIR:profile,C_SUITE_DB_PATH:db,WEBVIEW2_USER_DATA_FOLDER:join(work,'webview')});
const steps=[];
const receipt={platform:release(),node:process.version,application:pin,steps,voice:'unverified',status:'INCOMPLETE'};
function record(step){
 steps.push(step);
 writeFileSync(join(work,'receipt.json'),JSON.stringify(receipt,null,2));
 console.log(step);
}
function installAction(action){
 const args=['-NoProfile','-NonInteractive','-ExecutionPolicy','RemoteSigned','-File',join(root,'tools','install-desktop-win.ps1'),'-Action',action,'-InstallDir',install];
 if(action!=='uninstall')args.push('-SourceDir',stage);
 execFileSync(ps,args,{env,timeout:180000,stdio:'inherit'});
 if(action!=='uninstall'){
  assert.equal(hash(app),pin);
  assert.equal(hash(node),hash(process.execPath));
 }else assert.ok(!existsSync(app)&&!existsSync(node)&&existsSync(db));
 record(action);
}
function query(pid,script){
 return execFileSync(ps,['-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop';"+script],
  {env:{...env,QUALIFY_PID:String(pid)},encoding:'utf8',timeout:15000}).trim();
}
const inspect=`
 $p=Get-Process -Id $env:QUALIFY_PID
 if($p.MainWindowHandle -eq [IntPtr]::Zero){return}
 $kids=@(Get-CimInstance Win32_Process -Filter "ParentProcessId=$env:QUALIFY_PID")
 $server=@($kids | Where-Object Name -eq 'node.exe')
 if($server.Count -ne 1 -or !($kids | Where-Object Name -eq 'msedgewebview2.exe')){return}
 $listeners=@(Get-NetTCPConnection -State Listen -OwningProcess $server[0].ProcessId -ErrorAction SilentlyContinue)
 if(!$listeners.Count){return}
 Add-Type -AssemblyName UIAutomationClient
 Add-Type -AssemblyName UIAutomationTypes
 $window=[System.Windows.Automation.AutomationElement]::FromHandle($p.MainWindowHandle)
 $buttons=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Button)
 $names=@($window.FindAll([System.Windows.Automation.TreeScope]::Descendants,$buttons) | ForEach-Object {$_.Current.Name})
 if($names -notcontains 'Consult' -or $names -notcontains 'Settings'){return}
 @{pid=$server[0].ProcessId;path=$server[0].ExecutablePath;addresses=@($listeners.LocalAddress);port=$listeners[0].LocalPort} | ConvertTo-Json -Compress
`;
let org;
async function cycle(mode){
 assert.equal(hash(app),pin);
 assert.equal(hash(node),hash(process.execPath));
 const started=Date.now();
 const child=spawn(app,[],{cwd:install,env,stdio:'ignore'});
 let failure;
 child.on('error',e=>{failure=e});
 const alive=()=>child.exitCode===null&&child.signalCode===null&&!failure;
 try{
  let result;
  while(alive()&&Date.now()-started<60000){
   await wait(500);
   if(alive()&&(result=query(child.pid,inspect)))break;
  }
  if(failure)throw failure;
  assert.ok(result&&alive(),'No installed WebView2 navigation and sidecar observed');
  const info=JSON.parse(result);
  assert.equal(info.path.toLowerCase(),node.toLowerCase());
  assert.deepEqual(info.addresses,['127.0.0.1']);
  const base='http://127.0.0.1:'+info.port;
  async function request(data){
   const res=await fetch(base+'/api/workspace',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
    headers:{Origin:base,'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(data)});
   assert.equal(res.status,200);
   return res.json();
  }
  record({mode,observedReadyMs:Date.now()-started,webviewNavigation:true,loopback:true});
  if(!org){
   org=(await request({action:'create',name:'Desktop exercise',context:'Fictional qualification'})).organization;
   await request({action:'addKnowledge',organizationId:org.id,revision:org.revision,title:'Fixture',body:'Local test only.'});
  }
  const saved=await request({action:'open',organizationId:org.id});
  assert.equal(saved.organization.name,org.name);
  assert.equal(saved.knowledge[0].body,'Local test only.');
  assert.deepEqual(saved.organization.id,org.id);
  assert.ok(existsSync(db));
  if(mode==='normal'&&option==='--voice'){
   console.log('Run the documented voice checks now. Close the window when finished. Record observations separately.');
   while(alive())await wait(500);
  }else if(mode==='crash')assert.ok(child.kill());
  else assert.equal(query(child.pid,'(Get-Process -Id $env:QUALIFY_PID).CloseMainWindow()'),'True');
  for(let i=0;i<100&&alive();i++)await wait(100);
  assert.ok(!alive(),'Window failed to stop');
  if(mode!=='crash')assert.equal(child.exitCode,0);
  const gone=query(info.pid,'$p=Get-Process -Id $env:QUALIFY_PID -ErrorAction SilentlyContinue; if($p){$p.WaitForExit(10000)}else{$true}');
  assert.equal(gone,'True','Installed sidecar survived host exit');
  record(mode+' workspace and shutdown verified');
 }finally{if(alive())child.kill()}
}
execFileSync(process.execPath,[join(root,'tools','stage-tauri-bundle.mjs'),'--out',stage,'--exe',exe],{cwd:root,env,stdio:'inherit'});
const manifest=join(stage,'runtime-manifest.json');
assert.equal(JSON.parse(readFileSync(manifest,'utf8')).executable.sha256,pin);
receipt.manifest=hash(manifest);
record('staged');
installAction('install');
await cycle('normal');
installAction('upgrade');
await cycle('crash');
await cycle('recovery');
const before=hash(db);
installAction('uninstall');
assert.equal(hash(db),before);
receipt.status='PASS';
record('database unchanged on uninstall');
