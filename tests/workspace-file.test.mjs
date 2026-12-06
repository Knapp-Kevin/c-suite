import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {chmodSync,lstatSync,linkSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prepareWorkspacePath} from '../src/workspace-file.mjs';
const posix=process.platform!=='win32';
function fixture(t,mode=0o700){const dir=mkdtempSync(join(tmpdir(),'csuite-file-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));if(posix)chmodSync(dir,mode);return join(dir,'workspace.sqlite')}
const permissions=p=>lstatSync(p).mode&0o777;
function save(path){const db=new DatabaseSync(path);try{db.exec("CREATE TABLE IF NOT EXISTS fixture (v TEXT); INSERT INTO fixture VALUES ('fictional')");return db.prepare('SELECT count(*) AS n FROM fixture').get().n}finally{db.close()}}
test('new database is exclusively created and retains data through SQLite reopen',t=>{const p=fixture(t,0o755);assert.equal(prepareWorkspacePath(p),p);if(posix)assert.equal(permissions(p),0o600);assert.equal(save(p),1);assert.equal(save(prepareWorkspacePath(p)),2);if(posix)assert.equal(permissions(p),0o600);assert.equal(prepareWorkspacePath(':memory:'),':memory:')});
test('legacy file in private directory remains usable without silently modifying its mode',{skip:!posix},t=>{const p=fixture(t);assert.equal(save(p),1);chmodSync(p,0o644);assert.equal(save(prepareWorkspacePath(p)),2);assert.equal(permissions(p),0o644)});
test('readable file or sidecar in nonprivate directory fails closed without chmod',{skip:!posix},t=>{const p=fixture(t,0o755);writeFileSync(p,'existing',{mode:0o644});chmodSync(p,0o644);assert.throws(()=>prepareWorkspacePath(p),/must be private/);assert.equal(permissions(p),0o644);chmodSync(p,0o600);writeFileSync(p+'-wal','sidecar',{mode:0o644});chmodSync(p+'-wal',0o644);assert.throws(()=>prepareWorkspacePath(p),/must be private/);assert.equal(permissions(p+'-wal'),0o644)});
test('group/other writable directory is rejected',{skip:!posix},t=>{const p=fixture(t,0o777);assert.throws(()=>prepareWorkspacePath(p),/not group\/other writable/)});
test('symlink and hardlink aliases are rejected',{skip:!posix},t=>{const p=fixture(t);const target=p+'.original';writeFileSync(target,'fictional',{mode:0o600});symlinkSync(target,p);assert.throws(()=>prepareWorkspacePath(p),/regular, unaliased/);rmSync(p);linkSync(target,p);assert.throws(()=>prepareWorkspacePath(p),/regular, unaliased/)});
test('new SQLite rollback journal retains private mode in a readable directory',{skip:!posix},t=>{const p=fixture(t,0o755);const db=new DatabaseSync(prepareWorkspacePath(p));try{db.exec('CREATE TABLE fixture (v TEXT); BEGIN IMMEDIATE; INSERT INTO fixture VALUES (\'fictional\');');assert.equal(permissions(p+'-journal')&0o077,0);db.exec('ROLLBACK')}finally{db.close()}});
