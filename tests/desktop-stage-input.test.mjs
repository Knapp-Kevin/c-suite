import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('invalid executable input or a stale stage fails before copying any resources',t=>{
 const root=mkdtempSync(join(tmpdir(),'cs-stage-input-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const tool=fileURLToPath(new URL('../tools/stage-tauri-bundle.mjs',import.meta.url));
 const out=join(root,'out'),empty=join(root,'empty.exe');
 writeFileSync(empty,'');
 function reject(dir,args,expected){
  const result=spawnSync(process.execPath,[tool,'--out',dir,...args],{encoding:'utf8'});
  assert.equal(result.status,1);
  assert.match(result.stderr,expected);
  assert.equal(existsSync(join(dir,'runtime-manifest.json')),false);
 }
 reject(out,['--exe'],/Missing --exe/);
 reject(out,['--exe',join(root,'missing.exe')],/Missing --exe/);
 reject(out,['--exe',root],/nonempty --exe/);
 reject(out,['--exe',empty],/nonempty --exe/);
 assert.equal(existsSync(out),false);
 reject(root,[],/output must be empty/);
 assert.equal(readFileSync(empty).length,0);
});
