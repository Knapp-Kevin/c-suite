import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {linkSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prepareWorkspacePath} from '../src/workspace-file.mjs';

const win32=process.platform==='win32';

test('Windows database creation persists across reopen and rejects NTFS hardlink aliases',{skip:!win32},t=>{
 const dir=mkdtempSync(join(tmpdir(),'csuite-win32-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const dbPath=join(dir,'workspace.sqlite');
 assert.equal(prepareWorkspacePath(dbPath),dbPath);
 const db=new DatabaseSync(dbPath);
 try{db.exec("CREATE TABLE fixture (v TEXT); INSERT INTO fixture VALUES ('win32-ok')")}finally{db.close()}
 const reopened=new DatabaseSync(prepareWorkspacePath(dbPath));
 try{assert.equal(reopened.prepare('SELECT v FROM fixture').get().v,'win32-ok')}finally{reopened.close()}
 const target=join(dir,'original.sqlite'),alias=join(dir,'hardlink.sqlite');
 writeFileSync(target,'fixture');
 linkSync(target,alias);
 assert.throws(()=>prepareWorkspacePath(alias),/regular, unaliased/);
});

test('Windows prepareWorkspacePath rejects missing or non-directory parent',{skip:!win32},t=>{
 const dir=mkdtempSync(join(tmpdir(),'csuite-win32-parent-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const regularFile=join(dir,'not-a-dir');
 writeFileSync(regularFile,'x');
 assert.throws(()=>prepareWorkspacePath(join(regularFile,'workspace.sqlite')),/real directory/);
});

test('Windows newly created database does not grant Everyone write/modify/full ACLs',{skip:!win32},t=>{
 const dir=mkdtempSync(join(tmpdir(),'csuite-win32-acl-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const dbPath=prepareWorkspacePath(join(dir,'workspace.sqlite'));
 const acl=execFileSync('icacls',[dbPath],{encoding:'utf8'});
 assert.doesNotMatch(acl,/Everyone:.*\b(F|M|W)\b/i);
});
