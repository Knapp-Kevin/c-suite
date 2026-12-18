import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const isWin=process.platform==='win32';
const root=fileURLToPath(new URL('../',import.meta.url));
const psScript=join(root,'tools/install-desktop-win.ps1');

function runInstaller(args){
 return execFileSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',psScript,...args],{
  cwd:root,
  encoding:'utf8'
 });
}

function expectFail(args,pattern){
 assert.throws(()=>runInstaller(args),err=>{
  const msg=String(err.stderr||err.stdout||err.message);
  assert.match(msg,pattern);
  return true;
 });
}

test('Windows installer enforces ownership, reparse/path/overlap guards, full payload hashes, transactional rollback, and product-owned uninstall',{skip:!isWin},()=>{
 const tmp=mkdtempSync(join(tmpdir(),'csuite-inst-adv-'));
 try{
  const stageV1=join(tmp,'stage-v1');
  const stageCorrupt=join(tmp,'stage-corrupt');
  const installDir=join(tmp,'app-install');
  const externalDb=join(tmp,'external-data','workspace.sqlite');
  mkdirSync(join(tmp,'external-data'),{recursive:true});
  writeFileSync(externalDb,'sqlite-fixture-bytes');

  execFileSync(process.execPath,['tools/stage-tauri-bundle.mjs','--out',stageV1],{cwd:root,encoding:'utf8'});
  execFileSync(process.execPath,['tools/stage-tauri-bundle.mjs','--out',stageCorrupt],{cwd:root,encoding:'utf8'});

  // 1. Refuse unsafe system/user/drive roots
  expectFail(['-Action','uninstall','-InstallDir','C:\\'],/drive root/i);
  expectFail(['-Action','uninstall','-InstallDir',process.env.LOCALAPPDATA],/protected system or user root/i);
  expectFail(['-Action','install','-SourceDir',stageV1,'-InstallDir',tmpdir()],/protected system or user root/i);

  // 2. Refuse NTFS junction (reparse point) target and preserve decoy inside it
  const junctionReal=join(tmp,'junction-real');
  const junctionLink=join(tmp,'junction-link');
  mkdirSync(junctionReal,{recursive:true});
  writeFileSync(join(junctionReal,'decoy.txt'),'keep-me');
  symlinkSync(junctionReal,junctionLink,'junction');
  expectFail(['-Action','install','-SourceDir',stageV1,'-InstallDir',junctionLink],/reparse point/i);
  expectFail(['-Action','uninstall','-InstallDir',junctionLink],/reparse point/i);
  assert.equal(readFileSync(join(junctionReal,'decoy.txt'),'utf8'),'keep-me');

  // 3. Refuse source/destination overlap
  expectFail(['-Action','install','-SourceDir',stageV1,'-InstallDir',stageV1],/overlapping/i);
  expectFail(['-Action','install','-SourceDir',stageV1,'-InstallDir',join(stageV1,'nested')],/overlapping/i);

  // 4. Refuse non-empty unrelated directory without ownership marker
  const unrelatedDir=join(tmp,'unrelated-dir');
  mkdirSync(unrelatedDir,{recursive:true});
  writeFileSync(join(unrelatedDir,'unrelated.txt'),'important-data');
  expectFail(['-Action','install','-SourceDir',stageV1,'-InstallDir',unrelatedDir],/non-empty/i);
  expectFail(['-Action','upgrade','-SourceDir',stageV1,'-InstallDir',unrelatedDir],/ownership marker/i);
  expectFail(['-Action','uninstall','-InstallDir',unrelatedDir],/ownership marker/i);
  assert.equal(readFileSync(join(unrelatedDir,'unrelated.txt'),'utf8'),'important-data');

  // 5. Clean install + unrelated user file placed beside installation
  const installOut=JSON.parse(runInstaller(['-Action','install','-SourceDir',stageV1,'-InstallDir',installDir]));
  assert.equal(installOut.status,'ok');
  assert.ok(existsSync(join(installDir,'.c-suite-install.json')));
  writeFileSync(join(installDir,'user-note.txt'),'keep-user-note');
  const origServer=readFileSync(join(installDir,'src/server.mjs'),'utf8');

  // 6. Refuse corrupt/incomplete staged payload BEFORE modifying existing installation
  writeFileSync(join(stageCorrupt,'src/server.mjs'),origServer+'\n// tampered');
  expectFail(['-Action','upgrade','-SourceDir',stageCorrupt,'-InstallDir',installDir],/SHA-256 mismatch|byte length mismatch/i);
  assert.equal(readFileSync(join(installDir,'src/server.mjs'),'utf8'),origServer);

  rmSync(join(stageCorrupt,'src/anthropic-models.json'));
  expectFail(['-Action','upgrade','-SourceDir',stageCorrupt,'-InstallDir',installDir],/Missing staged file/i);
  assert.equal(readFileSync(join(installDir,'src/server.mjs'),'utf8'),origServer);

  // 7. Refuse tampered ownership marker on upgrade/uninstall
  const markerPath=join(installDir,'.c-suite-install.json');
  const savedMarker=readFileSync(markerPath,'utf8');
  const badMarker=JSON.parse(savedMarker);
  badMarker.productId='com.other.app';
  writeFileSync(markerPath,JSON.stringify(badMarker));
  expectFail(['-Action','uninstall','-InstallDir',installDir],/invalid ownership marker/i);
  assert.ok(existsSync(join(installDir,'src/server.mjs')));
  writeFileSync(markerPath,savedMarker);

  // 8. Transactional upgrade rollback restores original installation + preserves user-note.txt
  expectFail(['-Action','upgrade','-SourceDir',stageV1,'-InstallDir',installDir,'-SimulateFailureAfterBackup'],/Simulated upgrade failure/i);
  assert.equal(readFileSync(join(installDir,'src/server.mjs'),'utf8'),origServer);
  assert.equal(readFileSync(join(installDir,'user-note.txt'),'utf8'),'keep-user-note');
  assert.ok(existsSync(markerPath));
  assert.equal(readdirSync(tmp).filter(n=>n.startsWith('.csuite-')).length,0,'No leftover staging/backup dirs');

  // 9. Successful upgrade + product-owned uninstall preserves user-note.txt & external workspace.sqlite
  const upgOut=JSON.parse(runInstaller(['-Action','upgrade','-SourceDir',stageV1,'-InstallDir',installDir]));
  assert.equal(upgOut.status,'ok');
  assert.equal(readFileSync(join(installDir,'user-note.txt'),'utf8'),'keep-user-note');

  const unOut=JSON.parse(runInstaller(['-Action','uninstall','-InstallDir',installDir]));
  assert.equal(unOut.status,'ok');
  assert.equal(unOut.removedRoot,false);
  assert.equal(readFileSync(join(installDir,'user-note.txt'),'utf8'),'keep-user-note');
  assert.ok(!existsSync(join(installDir,'src')));
  assert.ok(!existsSync(join(installDir,'runtime')));
  assert.ok(!existsSync(markerPath));
  assert.equal(readFileSync(externalDb,'utf8'),'sqlite-fixture-bytes');

  // 10. Clean install + uninstall without unrelated files removes InstallDir cleanly
  const cleanDir=join(tmp,'app-clean');
  runInstaller(['-Action','install','-SourceDir',stageV1,'-InstallDir',cleanDir]);
  const unClean=JSON.parse(runInstaller(['-Action','uninstall','-InstallDir',cleanDir]));
  assert.equal(unClean.removedRoot,true);
  assert.ok(!existsSync(cleanDir));

  // 11. Reject unexpected unmanifested extra file inside staged payload
  const stageExtra=join(tmp,'stage-extra');
  const extraInstall=join(tmp,'app-extra');
  execFileSync(process.execPath,['tools/stage-tauri-bundle.mjs','--out',stageExtra],{cwd:root,encoding:'utf8'});
  writeFileSync(join(stageExtra,'public','unexpected-extra.txt'),'rogue-file');
  expectFail(['-Action','install','-SourceDir',stageExtra,'-InstallDir',extraInstall],/Unexpected unmanifested file/i);
  assert.ok(!existsSync(extraInstall));

  // 12. Preserve backup directory when rollback itself fails during upgrade
  const rbInstall=join(tmp,'app-rb');
  runInstaller(['-Action','install','-SourceDir',stageV1,'-InstallDir',rbInstall]);
  expectFail(['-Action','upgrade','-SourceDir',stageV1,'-InstallDir',rbInstall,'-SimulateFailureAfterBackup','-SimulateRollbackFailure'],/backup preserved at:/i);
  const backups=readdirSync(tmp).filter(n=>n.startsWith('.csuite-backup-'));
  assert.equal(backups.length,1,'Backup directory must be preserved when rollback fails');
  assert.ok(existsSync(join(tmp,backups[0],'src','server.mjs')));
 }finally{
  rmSync(tmp,{recursive:true,force:true});
 }
});
