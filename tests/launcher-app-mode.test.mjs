import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {createServer as createHttpServer} from 'node:http';

const root=fileURLToPath(new URL('../',import.meta.url));

test('app launcher starts without TTY, handles duplicate launch cleanly, and falls back when primary port is held by another app',{timeout:25000},async()=>{
 const profile=mkdtempSync(join(tmpdir(),'cs-app-launch-'));
 const testPort='4273';
 const baseUrl='http://127.0.0.1:'+testPort;
 const probe=createServer();
 try{await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(Number(testPort),'127.0.0.1',resolve)});await new Promise(resolve=>probe.close(resolve));}
 catch(e){rmSync(profile,{recursive:true,force:true});throw Error('Port '+testPort+' must be free before launcher qualification: '+e.code)}

 // 1. Standard --app launch on configured app port
 const child=spawn(process.execPath,['tools/start-api.mjs','--app'],{
  cwd:root,
  env:{...process.env,C_SUITE_PROFILE_DIR:profile,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort,OPENROUTER_API_KEY:'secret-should-clear',ALLOW_PAID_MODELS:'1'},
  stdio:['ignore','pipe','pipe']
 });
 let output='',errors='';
 child.stdout.on('data',d=>{output+=d});
 child.stderr.on('data',d=>{errors+=d});
 try{
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('App launcher timeout: '+output+' '+errors)),12000);
   child.stdout.on('data',()=>{if(output.includes('Open '+baseUrl+' to use the workspace.')){clearTimeout(timeout);resolve()}});
   child.once('exit',code=>{clearTimeout(timeout);reject(Error('App launcher exited '+code+': '+errors))});
  });
  const cfg=await (await fetch(baseUrl+'/api/config')).json();
  assert.equal(cfg.inAppCredentials,true);
  assert.equal(cfg.hasKey,false);
  assert.equal(cfg.allowPaid,false);
  assert.deepEqual(cfg.factoryDefault,{provider:'openrouter',model:'openrouter/free',allowPaid:false});
  assert.doesNotMatch(output+errors,/secret-should-clear/);

  // 2. Duplicate --app launch detects existing C-Suite and exits 0
  const dup=spawnSync(process.execPath,['tools/start-api.mjs','--app'],{
   cwd:root,
   env:{...process.env,C_SUITE_PROFILE_DIR:profile,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort},
   encoding:'utf8',
   timeout:8000
  });
  assert.equal(dup.status,0,dup.stderr);
  assert.match(dup.stdout,/C-Suite is already running at http:\/\/127\.0\.0\.1:4273/);
 }finally{
  if(child.exitCode===null){const done=once(child,'exit');child.kill();await done}
 }

 // 3. Primary port occupied by non-C-Suite server -> falls back cleanly to ephemeral port
 const blocker=createHttpServer((_req,res)=>{res.writeHead(200);res.end('other-app')});
 await new Promise(resolve=>blocker.listen(Number(testPort),'127.0.0.1',resolve));
 const child2=spawn(process.execPath,['tools/start-api.mjs','--app'],{
  cwd:root,
  env:{...process.env,C_SUITE_PROFILE_DIR:profile,C_SUITE_NO_BROWSER:'1',C_SUITE_APP_PORT:testPort},
  stdio:['ignore','pipe','pipe']
 });
 let out2='',err2='';
 child2.stdout.on('data',d=>{out2+=d});
 child2.stderr.on('data',d=>{err2+=d});
 try{
  const boundUrl=await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('Fallback launcher timeout: '+out2+' '+err2)),12000);
   child2.stdout.on('data',()=>{
    const m=/Open (http:\/\/127\.0\.0\.1:\d+) to use the workspace\./.exec(out2);
    if(m){clearTimeout(timeout);resolve(m[1])}
   });
   child2.once('exit',code=>{clearTimeout(timeout);reject(Error('Fallback launcher exited '+code+': '+err2))});
  });
  assert.notEqual(boundUrl,baseUrl);
  const cfg2=await (await fetch(boundUrl+'/api/config')).json();
  assert.equal(cfg2.inAppCredentials,true);
  assert.equal(cfg2.agents.length,9);
 }finally{
  if(child2.exitCode===null){const done=once(child2,'exit');child2.kill();await done}
  await new Promise(resolve=>blocker.close(resolve));
  rmSync(profile,{recursive:true,force:true});
 }
});
