import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

async function startStagedBackend({stageDir,sidecarBin,dbPath,probe,token}){
 const child=spawn(sidecarBin,['src/server.mjs'],{
  cwd:stageDir,
  env:{
   ...process.env,
   PORT:'0',
   C_SUITE_DB_PATH:dbPath,
   ALLOW_PAID_MODELS:'0',
   ANTHROPIC_API_KEY:'sk-ant-fixture-denied-secret',
   C_SUITE_OPENROUTER_FREE_ONLY:'1',
   C_SUITE_READY_PROBE:probe,
   C_SUITE_READY_TOKEN:token
  },
  stdio:['ignore','pipe','pipe']
 });
 let stdout='',stderr='';
 child.stdout.on('data',d=>{stdout+=d.toString('utf8')});
 child.stderr.on('data',d=>{stderr+=d.toString('utf8')});
 const ready=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('Timed out waiting for C_SUITE_READY; stderr='+stderr)),8000);
  child.on('exit',code=>{clearTimeout(timer);reject(new Error('Staged server exited early '+code+': '+stderr))});
  const poll=()=>{
   for(const line of stdout.split(/\r?\n/)){
    if(line.startsWith('C_SUITE_READY ')){
     clearTimeout(timer);
     resolve(JSON.parse(line.slice('C_SUITE_READY '.length)));
     return;
    }
   }
   setTimeout(poll,25);
  };
  poll();
 });
 assert.ok(!stdout.includes(probe)&&!stderr.includes(probe),'Ready probe must never leak');
 assert.ok(!stdout.includes(token)&&!stderr.includes(token),'Ready token must never leak');
 assert.ok(!stdout.includes('sk-ant-fixture')&&!stderr.includes('sk-ant-fixture'),'API key must never leak');
 return {child,port:ready.port,pid:ready.pid};
}

async function stopChild(child){
 if(child.exitCode!==null)return;
 child.kill();
 await new Promise(resolve=>child.once('exit',resolve));
}

test('Stage 1 staged bundle lifecycle: authenticated readiness, paid-policy separation, origin guard, restart persistence, and SQLite recovery',async()=>{
 const root=fileURLToPath(new URL('../',import.meta.url));
 const tmpRoot=mkdtempSync(join(tmpdir(),'csuite-lifecycle-'));
 const stageDir=join(tmpRoot,'stage');
 const profileDir=join(tmpRoot,'profile');
 mkdirSync(profileDir,{recursive:true});
 const dbPath=join(profileDir,'workspace.sqlite');
 const backupPath=join(tmpRoot,'backup.sqlite');
 const restoredPath=join(tmpRoot,'restored.sqlite');

 try{
  execFileSync(process.execPath,['tools/stage-tauri-bundle.mjs','--out',stageDir],{cwd:root,encoding:'utf8'});
  const sidecarBin=join(stageDir,'runtime',process.platform==='win32'?'node.exe':'node');

  // Launch 1
  const probe1='probe-lifecycle-1';
  const token1='token-lifecycle-1';
  const run1=await startStagedBackend({stageDir,sidecarBin,dbPath,probe:probe1,token:token1});
  let orgId;
  try{
   const base1=`http://127.0.0.1:${run1.port}`;
   assert.equal((await fetch(`${base1}/api/ready`)).status,404);
   const okReady=await fetch(`${base1}/api/ready`,{headers:{'x-csuite-ready-probe':probe1}});
   assert.equal(okReady.status,200);
   assert.deepEqual(await okReady.json(),{ok:true,pid:run1.pid,readyToken:token1});

   // Saved Anthropic key does NOT enable paid inference when ALLOW_PAID_MODELS=0
   const cfg=await (await fetch(`${base1}/api/config`)).json();
   assert.equal(cfg.allowPaid,false);
   const paidModels=await fetch(`${base1}/api/models?provider=anthropic`);
   assert.equal(paidModels.status,403);

   // Untrusted origin is rejected on POST /api/workspace
   const crossOrigin=await fetch(`${base1}/api/workspace`,{
    method:'POST',
    headers:{
     'Content-Type':'application/json',
     'Origin':'http://127.0.0.1:9999',
     'x-boardroom-request':'1'
    },
    body:JSON.stringify({action:'list'})
   });
   assert.equal(crossOrigin.status,403);

   // Create organization and knowledge source
   const createRes=await fetch(`${base1}/api/workspace`,{
    method:'POST',
    headers:{
     'Content-Type':'application/json',
     'Origin':base1,
     'x-boardroom-request':'1'
    },
    body:JSON.stringify({action:'create',name:'Lifecycle Org',context:'Desktop persistence test'})
   });
   assert.equal(createRes.status,200);
   const created=await createRes.json();
   orgId=created.organization.id;

   const knowRes=await fetch(`${base1}/api/workspace`,{
    method:'POST',
    headers:{
     'Content-Type':'application/json',
     'Origin':base1,
     'x-boardroom-request':'1'
    },
    body:JSON.stringify({
     action:'addKnowledge',
     organizationId:orgId,
     revision:created.organization.revision,
     title:'Q4 Balance',
     body:'Cash balance is $2.4M.'
    })
   });
   assert.equal(knowRes.status,200);
  }finally{
   await stopChild(run1.child);
  }

  // Launch 2 on new ephemeral port verifies SQLite persistence across restarts
  const probe2='probe-lifecycle-2';
  const token2='token-lifecycle-2';
  const run2=await startStagedBackend({stageDir,sidecarBin,dbPath,probe:probe2,token:token2});
  try{
   const base2=`http://127.0.0.1:${run2.port}`;
   const listRes=await fetch(`${base2}/api/workspace`,{
    method:'POST',
    headers:{
     'Content-Type':'application/json',
     'Origin':base2,
     'x-boardroom-request':'1'
    },
    body:JSON.stringify({action:'list'})
   });
   assert.equal(listRes.status,200);
   const listed=await listRes.json();
   assert.ok(listed.organizations.some(o=>o.id===orgId&&o.name==='Lifecycle Org'));

   const openRes=await fetch(`${base2}/api/workspace`,{
    method:'POST',
    headers:{
     'Content-Type':'application/json',
     'Origin':base2,
     'x-boardroom-request':'1'
    },
    body:JSON.stringify({action:'open',organizationId:orgId})
   });
   assert.equal(openRes.status,200);
   const opened=await openRes.json();
   assert.equal(opened.knowledge.length,1);
   assert.equal(opened.knowledge[0].title,'Q4 Balance');
  }finally{
   await stopChild(run2.child);
  }

  // SQLite backup and restore recovery check
  const backupOut=JSON.parse(execFileSync(sidecarBin,[
   join(root,'tools/workspace-recovery.mjs'),'backup',dbPath,backupPath
  ],{cwd:root,encoding:'utf8'}));
  assert.ok(backupOut.sha256);
  const restoreOut=JSON.parse(execFileSync(sidecarBin,[
   join(root,'tools/workspace-recovery.mjs'),'restore',backupPath,restoredPath,backupOut.sha256
  ],{cwd:root,encoding:'utf8'}));
  assert.equal(restoreOut.sha256,backupOut.sha256);

  // Launch 3 against restored SQLite DB confirms recovered data
  const run3=await startStagedBackend({stageDir,sidecarBin,dbPath:restoredPath,probe:'probe-3',token:'token-3'});
  try{
   const base3=`http://127.0.0.1:${run3.port}`;
   const openRestored=await fetch(`${base3}/api/workspace`,{
    method:'POST',
    headers:{'Content-Type':'application/json','Origin':base3,'x-boardroom-request':'1'},
    body:JSON.stringify({action:'open',organizationId:orgId})
   });
   assert.equal(openRestored.status,200);
   const restored=await openRestored.json();
   assert.equal(restored.organization.name,'Lifecycle Org');
   assert.equal(restored.knowledge[0].title,'Q4 Balance');
  }finally{
   await stopChild(run3.child);
  }

  // Windows install -> upgrade -> uninstall lifecycle preserving external user SQLite data
  if(process.platform==='win32'){
   const installDir=join(tmpRoot,'installed');
   const psArgs=['-NoProfile','-ExecutionPolicy','Bypass','-File',join(root,'tools/install-desktop-win.ps1')];
   execFileSync('powershell',[...psArgs,'-Action','install','-SourceDir',stageDir,'-InstallDir',installDir],{cwd:root,encoding:'utf8'});
   assert.ok(existsSync(join(installDir,'runtime/node.exe')));
   execFileSync('powershell',[...psArgs,'-Action','upgrade','-SourceDir',stageDir,'-InstallDir',installDir],{cwd:root,encoding:'utf8'});
   assert.ok(existsSync(join(installDir,'runtime-manifest.json')));
   execFileSync('powershell',[...psArgs,'-Action','uninstall','-InstallDir',installDir],{cwd:root,encoding:'utf8'});
   assert.ok(!existsSync(installDir),'Uninstall must remove installed directory');
   assert.ok(existsSync(dbPath),'Uninstall without -PurgeData must preserve user SQLite profile');
  }
 }finally{
  rmSync(tmpRoot,{recursive:true,force:true});
 }
});
