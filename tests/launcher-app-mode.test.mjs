import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {createServer as createHttpServer} from 'node:http';

const root=fileURLToPath(new URL('../',import.meta.url));

async function waitForLauncher(child,label){
 let output='',errors='';
 child.stdout.on('data',d=>{output+=d});
 child.stderr.on('data',d=>{errors+=d});
 const boundUrl=await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error(label+' timeout: '+output+' '+errors)),12000);
  child.stdout.on('data',()=>{
   const m=/Open (http:\/\/127\.0\.0\.1:\d+) to use the workspace\./.exec(output);
   if(m){clearTimeout(timeout);resolve(m[1])}
  });
  child.once('exit',code=>{clearTimeout(timeout);reject(Error(label+' exited '+code+': '+errors))});
 });
 return {boundUrl,getOutput:()=>output,getErrors:()=>errors};
}

test('app launcher enforces workspace-scoped instance identity across duplicate, multi-workspace, spoofed-port, stale-file, and shutdown cases',{timeout:35000},async()=>{
 const profileA=mkdtempSync(join(tmpdir(),'Cs-App-A-'));
 const profileB=mkdtempSync(join(tmpdir(),'cs-app-b-'));
 const testPort='4273';
 const baseUrl='http://127.0.0.1:'+testPort;
 const probe=createServer();
 try{await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(Number(testPort),'127.0.0.1',resolve)});await new Promise(resolve=>probe.close(resolve));}
 catch(e){rmSync(profileA,{recursive:true,force:true});rmSync(profileB,{recursive:true,force:true});throw Error('Port '+testPort+' must be free: '+e.code)}

 const instanceFileA=join(profileA,'workspace.sqlite.instance.json');

 // 0. Stale instance file from a dead PID is cleaned up on fresh launch
 writeFileSync(instanceFileA,JSON.stringify({productId:'com.csuite.boardroom',pid:999999,port:49999,workspaceDbHash:'dead',instanceNonce:'stale'}));

 // 1. Standard --app launch on configured app port
 const childA=spawn(process.execPath,['tools/start-api.mjs','--app'],{
  cwd:root,
  env:{...process.env,C_SUITE_PROFILE_DIR:profileA,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort,OPENROUTER_API_KEY:'secret-should-clear',ALLOW_PAID_MODELS:'1'},
  stdio:['ignore','pipe','pipe']
 });
 let childB=null;
 try{
  const resA=await waitForLauncher(childA,'App A');
  assert.equal(resA.boundUrl,baseUrl);
  assert.ok(existsSync(instanceFileA),'Live instance metadata file must exist');
  const identity=await (await fetch(baseUrl+'/api/instance')).json();
  assert.equal(identity.workspaceDbHash,JSON.parse(readFileSync(instanceFileA,'utf8')).workspaceDbHash);
  const cfg=await (await fetch(baseUrl+'/api/config')).json();
  assert.equal(cfg.inAppCredentials,true);
  assert.equal(cfg.hasKey,false);
  assert.equal(cfg.allowPaid,false);
  assert.doesNotMatch(resA.getOutput()+resA.getErrors(),/secret-should-clear/);

  // Create a saved organization in Workspace A to verify isolation
  const orgRes=await fetch(baseUrl+'/api/workspace',{method:'POST',headers:{origin:baseUrl,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({action:'create',name:'Workspace A Org',context:'A only'})});
  assert.equal(orgRes.status,200);

  // 2. Same-workspace duplicate --app launch attaches cleanly and exits 0
  const dupA=spawnSync(process.execPath,['tools/start-api.mjs','--app'],{
   cwd:root,
   env:{...process.env,C_SUITE_PROFILE_DIR:profileA,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort},
   encoding:'utf8',
   timeout:8000
  });
  assert.equal(dupA.status,0,dupA.stderr);
  assert.match(dupA.stdout,/C-Suite is already running for this workspace at http:\/\/127\.0\.0\.1:4273/);

  // 3. Different workspace (Profile B) while Profile A holds primary port -> starts isolated on ephemeral port
  childB=spawn(process.execPath,['tools/start-api.mjs','--app'],{
   cwd:root,
   env:{...process.env,C_SUITE_PROFILE_DIR:profileB,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort},
   stdio:['ignore','pipe','pipe']
  });
  const resB=await waitForLauncher(childB,'App B');
  assert.notEqual(resB.boundUrl,baseUrl);
  const listB=await (await fetch(resB.boundUrl+'/api/workspace',{method:'POST',headers:{origin:resB.boundUrl,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({action:'list'})})).json();
  assert.equal(listB.organizations.length,0,'Workspace B must remain isolated from Workspace A');

  // 4. Duplicate launch for Workspace B attaches to Workspace B's ephemeral port!
  const dupB=spawnSync(process.execPath,['tools/start-api.mjs','--app'],{
   cwd:root,
   env:{...process.env,C_SUITE_PROFILE_DIR:profileB,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort},
   encoding:'utf8',
   timeout:8000
  });
  assert.equal(dupB.status,0,dupB.stderr);
  assert.ok(dupB.stdout.includes('C-Suite is already running for this workspace at '+resB.boundUrl));

  // 4b. Canonical path case alias on Windows attaches to the same workspace
  if(process.platform==='win32'){
   const dupAlias=spawnSync(process.execPath,['tools/start-api.mjs','--app'],{
    cwd:root,
    env:{...process.env,C_SUITE_PROFILE_DIR:profileB.toUpperCase(),C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort},
    encoding:'utf8',
    timeout:8000
   });
   assert.equal(dupAlias.status,0,dupAlias.stderr);
   assert.ok(dupAlias.stdout.includes('C-Suite is already running for this workspace at '+resB.boundUrl));
  }
 }finally{
  if(childB&&childB.exitCode===null){const done=once(childB,'exit');childB.kill();await done}
  if(childA.exitCode===null){const done=once(childA,'exit');childA.kill();await done}
 }

 // 4c. Simultaneous concurrent launches for the same workspace: atomic lock ensures 1 owner + 1 attach
 const profileRace=mkdtempSync(join(tmpdir(),'cs-app-race-'));
 const race1=spawn(process.execPath,['tools/start-api.mjs','--app'],{cwd:root,env:{...process.env,C_SUITE_PROFILE_DIR:profileRace,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort},stdio:['ignore','pipe','pipe']});
 const race2=spawn(process.execPath,['tools/start-api.mjs','--app'],{cwd:root,env:{...process.env,C_SUITE_PROFILE_DIR:profileRace,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort},stdio:['ignore','pipe','pipe']});
 try{
  const collect=c=>new Promise((resolve,reject)=>{
   let out='',err='';
   c.stdout.on('data',d=>{
    out+=d;
    if(out.includes('Open http://127.0.0.1:'))resolve({kind:'owner',out,child:c});
   });
   c.stderr.on('data',d=>{err+=d});
   c.once('exit',code=>{
    if(code===0&&out.includes('C-Suite is already running for this workspace'))resolve({kind:'attached',out,child:c});
    else reject(Error('Concurrent launcher exited '+code+': '+out+' '+err));
   });
  });
  const [r1,r2]=await Promise.all([collect(race1),collect(race2)]);
  const kinds=[r1.kind,r2.kind].sort();
  assert.deepEqual(kinds,['attached','owner'],'Exactly one concurrent launch owns and one attaches');
 }finally{
  for(const c of [race1,race2]){if(c.exitCode===null){const done=once(c,'exit');c.kill();await done}}
  rmSync(profileRace,{recursive:true,force:true});
 }

 // 5. Spoofed /api/config server with 9 agents + providers on primary port -> NOT mistaken for C-Suite!
 const spoofer=createHttpServer((req,res)=>{
  if(req.url==='/api/config'){
   res.writeHead(200,{'Content-Type':'application/json'});
   res.end(JSON.stringify({agents:Array.from({length:9},(_,i)=>({id:'fake'+i})),providers:[{id:'openrouter',hasKey:false}]}));
   return;
  }
  res.writeHead(404);res.end();
 });
 await new Promise(resolve=>spoofer.listen(Number(testPort),'127.0.0.1',resolve));
 const childSpoof=spawn(process.execPath,['tools/start-api.mjs','--app'],{
  cwd:root,
  env:{...process.env,C_SUITE_PROFILE_DIR:profileA,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort},
  stdio:['ignore','pipe','pipe']
 });
 try{
  const resSpoof=await waitForLauncher(childSpoof,'App over spoof');
  assert.notEqual(resSpoof.boundUrl,baseUrl);
  // Persisted Workspace A organization survived restart!
  const listA=await (await fetch(resSpoof.boundUrl+'/api/workspace',{method:'POST',headers:{origin:resSpoof.boundUrl,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({action:'list'})})).json();
  assert.equal(listA.organizations.length,1);
  assert.equal(listA.organizations[0].name,'Workspace A Org');
 }finally{
  if(childSpoof.exitCode===null){const done=once(childSpoof,'exit');childSpoof.kill();await done}
  await new Promise(resolve=>spoofer.close(resolve));
  rmSync(profileA,{recursive:true,force:true});
  rmSync(profileB,{recursive:true,force:true});
 }
});
