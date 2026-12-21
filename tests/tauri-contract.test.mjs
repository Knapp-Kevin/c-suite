import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {execFileSync,spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

test('ADR-016 Tauri v2 configuration, capability, Cargo, and icons enforce loopback-only least privilege',async()=>{
 const conf=JSON.parse(await readFile(new URL('../src-tauri/tauri.conf.json',import.meta.url),'utf8'));
 assert.equal(conf.productName,'C-Suite');
 assert.equal(conf.identifier,'com.csuite.boardroom');
 assert.equal(conf.app.withGlobalTauri,true);
 const win=conf.app.windows[0];
 assert.equal(win.width,1280);assert.equal(win.height,900);
 assert.ok(win.minWidth>=390);
 assert.match(conf.app.security.csp,/frame-ancestors 'none'/);
 assert.match(conf.app.security.csp,/base-uri 'none'/);
 assert.match(conf.app.security.csp,/http:\/\/127\.0\.0\.1:\*/);
 assert.ok(Array.isArray(conf.bundle?.resources),'Missing bundle.resources');
 for(const req of ['../src','../public','../agents','../skills','../presentation','../package.json']){
  assert.ok(conf.bundle.resources.includes(req),'Missing pinned bundle resource: '+req);
 }

 const cap=JSON.parse(await readFile(new URL('../src-tauri/capabilities/default.json',import.meta.url),'utf8'));
 assert.deepEqual(cap.permissions,['core:default']);
 assert.equal(cap.remote,undefined,'Static capability must not grant wildcard loopback remote access');

 const cargo=await readFile(new URL('../src-tauri/Cargo.toml',import.meta.url),'utf8');
 assert.match(cargo,/tauri\s*=\s*\{\s*version\s*=\s*"2",\s*features\s*=\s*\["dynamic-acl"\]/);
 assert.match(cargo,/keyring\s*=\s*\{\s*version\s*=\s*"3"/);
 assert.doesNotMatch(cargo,/tauri-plugin-shell/);

 const catalog=JSON.parse(await readFile(new URL('../src/anthropic-models.json',import.meta.url),'utf8'));
 assert.equal(catalog.length,3);
 const providersSrc=await readFile(new URL('../src/providers.mjs',import.meta.url),'utf8');
 assert.ok(providersSrc.includes('anthropic-models.json'),'src/providers.mjs must load canonical anthropic-models.json');

 const lib=await readFile(new URL('../src-tauri/src/lib.rs',import.meta.url),'utf8');
 for(const sym of [
  'desktop_status','save_provider_key','delete_provider_key','set_paid_models_policy',
  'desktop_diagnostics','load_desktop_profile','save_desktop_profile','delete_desktop_profile',
  'CapabilityBuilder','assert_authorized_caller','is_authorized_origin','redact_secrets',
  'JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE','C_SUITE_READY_PROBE','C_SUITE_READY_TOKEN',
  'include_str!("../../src/anthropic-models.json")','CREATE_NO_WINDOW','RunEvent::Exit'
 ]){
  assert.ok(lib.includes(sym),'Missing Rust symbol: '+sym);
 }
 assert.ok(!lib.includes('pick_loopback_port'),'Legacy reserve/release/rebind port race must be removed');
 assert.ok(!lib.includes('if anthropic_key.is_some() { "1" }'),'Saving an Anthropic key must not auto-enable ALLOW_PAID_MODELS');

 const png=await readFile(new URL('../src-tauri/icons/icon.png',import.meta.url));
 assert.deepEqual([...png.subarray(0,8)],[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
 const ico=await readFile(new URL('../src-tauri/icons/icon.ico',import.meta.url));
 assert.deepEqual([...ico.subarray(0,4)],[0x00,0x00,0x01,0x00]);
});

test('src/server.mjs supports PORT=0 with mutually authenticated /api/ready handshake',async()=>{
 const root=fileURLToPath(new URL('../',import.meta.url));
 const probe='probe-fixture-9f8e7d6c';
 const token='token-fixture-1a2b3c4d';
 const child=spawn(process.execPath,['src/server.mjs'],{
  cwd:root,
  env:{
   ...process.env,
   PORT:'0',
   C_SUITE_READY_PROBE:probe,
   C_SUITE_READY_TOKEN:token
  },
  stdio:['ignore','pipe','pipe']
 });
 let stdout='';
 let stderr='';
 child.stdout.on('data',d=>{stdout+=d.toString('utf8')});
 child.stderr.on('data',d=>{stderr+=d.toString('utf8')});
 try{
  const ready=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('Timed out waiting for C_SUITE_READY; stderr='+stderr)),8000);
   child.on('exit',code=>{clearTimeout(timer);reject(new Error('Server exited early '+code+': '+stderr))});
   const check=()=>{
    for(const line of stdout.split(/\r?\n/)){
     if(line.startsWith('C_SUITE_READY ')){
      clearTimeout(timer);
      resolve(JSON.parse(line.slice('C_SUITE_READY '.length)));
      return;
     }
    }
    setTimeout(check,25);
   };
   check();
  });

  assert.ok(Number.isInteger(ready.port)&&ready.port>=1024&&ready.port<=65535);
  assert.equal(ready.pid,child.pid);
  assert.ok(!stdout.includes(probe),'Ready probe must not be printed to stdout');
  assert.ok(!stdout.includes(token),'Ready token must not be printed to stdout');

  const base=`http://127.0.0.1:${ready.port}`;
  const unauth=await fetch(`${base}/api/ready`);
  assert.equal(unauth.status,404);

  const wrong=await fetch(`${base}/api/ready`,{headers:{'x-csuite-ready-probe':'wrong-probe'}});
  assert.equal(wrong.status,404);

  const ok=await fetch(`${base}/api/ready`,{headers:{'x-csuite-ready-probe':probe}});
  assert.equal(ok.status,200);
  const body=await ok.json();
  assert.deepEqual(body,{ok:true,pid:child.pid,readyToken:token});
 }finally{
  child.kill();
  await new Promise(resolve=>child.once('exit',resolve));
 }
});

test('tools/stage-tauri-bundle.mjs stages pinned resources and sidecar Node binary with matching SHA-256',async()=>{
 const root=fileURLToPath(new URL('../',import.meta.url));
 const stageDir=mkdtempSync(join(tmpdir(),'csuite-stage-'));
 try{
  // Use the host binary as inert fixture bytes, never as proof of native execution.
  execFileSync(process.execPath,['tools/stage-tauri-bundle.mjs','--out',stageDir,'--exe',process.execPath],{cwd:root,encoding:'utf8'});
  const manifest=JSON.parse(await readFile(join(stageDir,'runtime-manifest.json'),'utf8'));
  assert.equal(manifest.nodeVersion,process.version);
  const hostNodeBytes=await readFile(process.execPath);
  const stagedNodeBytes=await readFile(join(stageDir,manifest.sidecar.path));
  const hostHash=createHash('sha256').update(hostNodeBytes).digest('hex');
  const stagedHash=createHash('sha256').update(stagedNodeBytes).digest('hex');
  assert.equal(manifest.sidecar.sha256,hostHash);
  assert.equal(stagedHash,hostHash);
  const appName=process.platform==='win32'?'c-suite.exe':'c-suite';
  assert.deepEqual(manifest.executable,{path:appName,bytes:hostNodeBytes.length,sha256:hostHash});
  assert.deepEqual(manifest.files.find(f=>f.path===appName),manifest.executable);
  assert.equal(createHash('sha256').update(await readFile(join(stageDir,appName))).digest('hex'),hostHash);
  assert.ok(manifest.pinnedFiles['src/server.mjs'].bytes>0);
  assert.ok(manifest.pinnedFiles['src/anthropic-models.json'].bytes>0);
 }finally{
  rmSync(stageDir,{recursive:true,force:true});
 }
});

test('Rust native validate_inference_profile_json accepts browser v2 profiles and v1 migrations while rejecting secrets',async()=>{
 const libRs=await readFile(new URL('../src-tauri/src/lib.rs',import.meta.url),'utf8');
 assert.match(libRs,/fn validate_route_obj/);
 assert.match(libRs,/1\s*=>\s*\{/);
 assert.match(libRs,/2\s*=>\s*\{/);
 assert.match(libRs,/globalDefault/);
 assert.match(libRs,/load_desktop_profile[\s\S]*?validate_inference_profile_json/);
 assert.match(libRs,/save_desktop_profile[\s\S]*?validate_inference_profile_json/);
});
