import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {createServer} from 'node:net';

const root=fileURLToPath(new URL('../',import.meta.url));
test('offline source launcher starts without a TTY, clears inherited keys, and confirms actual service readiness', {timeout:20000},async()=>{
 const profile=mkdtempSync(join(tmpdir(),'cs-offline-launch-'));
 // Isolate the port test from real installations; never terminate another process.
 const probe=createServer();
 try{await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(4173,'127.0.0.1',resolve)});await new Promise(resolve=>probe.close(resolve));}
 catch(e){rmSync(profile,{recursive:true,force:true});throw Error('Port 4173 must be free before launcher qualification: '+e.code)}
 const child=spawn(process.execPath,['tools/start-api.mjs','--offline'],{cwd:root,env:{...process.env,C_SUITE_PROFILE_DIR:profile,OPENROUTER_API_KEY:'fixture-router',ANTHROPIC_API_KEY:'fixture-anthropic',OPENAI_API_KEY:'fixture-openai',ALLOW_PAID_MODELS:'1',C_SUITE_LOCAL_VOICE:'1'},stdio:['ignore','pipe','pipe']});
 let output='',errors='';
 child.stdout.on('data',d=>{output+=d});
 child.stderr.on('data',d=>{errors+=d});
 try{
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('Launcher readiness timeout: '+output+' '+errors)),12000);
   child.stdout.on('data',()=>{if(output.includes('Open http://127.0.0.1:4173 to use the workspace.')){clearTimeout(timeout);resolve()}});
   child.once('exit',code=>{clearTimeout(timeout);reject(Error('Launcher exited '+code+': '+errors))});
  });
  const response=await fetch('http://127.0.0.1:4173/api/config');assert.equal(response.status,200);
  const config=await response.json();assert.equal(config.hasKey,false);assert.equal(config.allowPaid,false);assert.equal(config.localVoiceEnabled,false);assert.equal(config.agents.length,9);
  assert.ok(config.providers.every(p=>p.hasKey===false));
  assert.equal((await fetch('http://127.0.0.1:4173/')).status,200);
  assert.equal((await fetch('http://127.0.0.1:4173/api/ready')).status,404);
  const origin='http://127.0.0.1:4173';
  const workspace=async body=>{
   const r=await fetch(origin+'/api/workspace',{method:'POST',headers:{origin,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify(body)});
   assert.equal(r.status,200);return r.json();
  };
  const created=await workspace({action:'create',name:'Fictional Launcher Qualification',context:'Disposable offline fixture'});
  assert.ok(created.organization.id);
  const listed=await workspace({action:'list'});
  assert.ok(listed.organizations.some(x=>x.id===created.organization.id));
  const duplicate=spawnSync(process.execPath,['tools/start-api.mjs','--offline'],{cwd:root,env:{...process.env,C_SUITE_PROFILE_DIR:profile},encoding:'utf8',timeout:5000});
  assert.equal(duplicate.status,1);assert.match(duplicate.stderr,/Port 4173 unavailable/);
  assert.equal((await fetch(origin+'/api/config')).status,200);
  assert.doesNotMatch(output+errors,/fixture-router|fixture-anthropic|fixture-openai/);
 }finally{
  if(child.exitCode===null){const done=once(child,'exit');child.kill();await done}
  rmSync(profile,{recursive:true,force:true});
 }
});
