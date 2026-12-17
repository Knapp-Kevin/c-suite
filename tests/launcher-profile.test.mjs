import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,symlinkSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {launcherProfile} from '../tools/launcher-profile.mjs';
test('default path preserves the existing source-local database',()=>{
 assert.deepEqual(launcherProfile({root:'/release',platform:'linux'}),{path:'/release/local/workspace.sqlite',external:false});
 assert.deepEqual(launcherProfile({root:'C:\\release',profileDir:'',platform:'win32'}),{path:'C:\\release\\local\\workspace.sqlite',external:false});
});
test('persistent local directory is independent of extracted release path; no data migration',()=>{
 const d=mkdtempSync(join(tmpdir(),'cs-profile-'));try{
 const profileDir=join(d,'profile with spaces');mkdirSync(profileDir);writeFileSync(join(profileDir,'workspace.sqlite'),'fixture');
 const a=launcherProfile({root:join(d,'release-a'),profileDir,platform:'linux'}),b=launcherProfile({root:join(d,'release-b'),profileDir,platform:'linux'});
 assert.deepEqual(a,b);assert.equal(a.path,join(profileDir,'workspace.sqlite'));assert.equal(a.external,true);
 const alias=join(d,'alias');symlinkSync(profileDir,alias,'dir');assert.throws(()=>launcherProfile({root:d,profileDir:alias,platform:'linux'}),/existing real directory/);
 assert.throws(()=>launcherProfile({root:d,profileDir:join(profileDir,'workspace.sqlite'),platform:'linux'}),/existing real directory/);
 }finally{rmSync(d,{recursive:true,force:true})}
});
test('relative, UNC and device paths refused; Windows local drive path with spaces retained',()=>{
 const stat=()=>({isDirectory:()=>true,isSymbolicLink:()=>false});
 for(const profileDir of ['relative','C:relative','\\\\server\\share','\\\\?\\C:\\profile',' C:\\x','C:\\x\0'])assert.throws(()=>launcherProfile({root:'C:\\release',profileDir,platform:'win32',stat}),/absolute local directory/);
 assert.deepEqual(launcherProfile({root:'C:\\release',profileDir:'C:\\Users\\Example\\Profile Space',platform:'win32',stat}),{path:'C:\\Users\\Example\\Profile Space\\workspace.sqlite',external:true});
});

test('actual SQLite profile survives changing extracted release directory',async()=>{
 const {DatabaseSync}=await import('node:sqlite');
 const {prepareWorkspacePath}=await import('../src/workspace-file.mjs');
 const d=mkdtempSync(join(tmpdir(),'cs-sqlite-profile-'));try{
 const profileDir=join(d,'principal');mkdirSync(profileDir,{mode:0o700});
 const first=launcherProfile({root:join(d,'release-a'),profileDir});
 const db=new DatabaseSync(prepareWorkspacePath(first.path));
 try{db.exec("CREATE TABLE fixture (name TEXT); INSERT INTO fixture VALUES ('retained')")}finally{db.close()}
 const second=launcherProfile({root:join(d,'release-b'),profileDir});
 const reopened=new DatabaseSync(prepareWorkspacePath(second.path));
 try{assert.equal(reopened.prepare('SELECT name FROM fixture').get().name,'retained')}finally{reopened.close()}
 }finally{rmSync(d,{recursive:true,force:true})}
});
