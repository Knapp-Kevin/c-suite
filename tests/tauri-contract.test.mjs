import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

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

 const cap=JSON.parse(await readFile(new URL('../src-tauri/capabilities/default.json',import.meta.url),'utf8'));
 assert.deepEqual(cap.permissions,['core:default']);
 assert.deepEqual(cap.remote,{urls:['http://127.0.0.1:*']});

 const cargo=await readFile(new URL('../src-tauri/Cargo.toml',import.meta.url),'utf8');
 assert.match(cargo,/tauri\s*=\s*\{\s*version\s*=\s*"2"/);
 assert.match(cargo,/keyring\s*=\s*\{\s*version\s*=\s*"3"/);
 assert.doesNotMatch(cargo,/tauri-plugin-shell/);

 const lib=await readFile(new URL('../src-tauri/src/lib.rs',import.meta.url),'utf8');
 for(const sym of ['desktop_status','save_provider_key','delete_provider_key','CREATE_NO_WINDOW','RunEvent::Exit']){
  assert.ok(lib.includes(sym),'Missing Rust symbol: '+sym);
 }

 const png=await readFile(new URL('../src-tauri/icons/icon.png',import.meta.url));
 assert.deepEqual([...png.subarray(0,8)],[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
 const ico=await readFile(new URL('../src-tauri/icons/icon.ico',import.meta.url));
 assert.deepEqual([...ico.subarray(0,4)],[0x00,0x00,0x01,0x00]);
});
