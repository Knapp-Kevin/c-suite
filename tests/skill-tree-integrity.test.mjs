import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,cp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gitPackageTree,gitBlob,loadLibrary} from '../src/library.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const registry=JSON.parse(await readFile(join(root,'skills/registry.json'),'utf8'));

test('all current runtime package manifests reconstruct exact pinned Git trees and load intact',async()=>{
 assert.ok(registry.packages.length>0);
 for(const p of registry.packages){
  assert.equal(gitPackageTree(p.files),p.sourceTree,p.id);
  assert.equal(gitPackageTree([...p.files].reverse()),p.sourceTree,p.id);
 }
 const library=await loadLibrary(root);
 assert.equal(library.packages.size,registry.packages.length);
 assert.equal(library.agents.size,9);
});

test('tree commitment rejects duplicate, unsafe, malformed and conflicting manifest paths',()=>{
 const sha=gitBlob(Buffer.from('fixture')),file=path=>({path,gitBlobSha1:sha});
 for(const files of [[],[file('a'),file('a')],[file('a'),file('a/b')],[file('a/b'),file('a')],[file('../a')],[file('/a')],[file('a//b')],[file('a/./b')],[file('a\\b')],[file('a\0b')],[{path:'a',gitBlobSha1:'bad'}]])assert.throws(()=>gitPackageTree(files));
});

test('actual library loader refuses coherent changed file hashes under an unchanged source-tree pin',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'csuite-skill-tree-'));
 try{
  for(const name of ['agents','skills'])await cp(join(root,name),join(dir,name),{recursive:true});
  const manifest=JSON.parse(await readFile(join(dir,'skills/registry.json'),'utf8'));
  const p=manifest.packages[0],f=p.files.find(x=>x.path==='SKILL.md');
  const path=join(dir,p.path,f.path);
  const bytes=Buffer.concat([await readFile(path),Buffer.from('\nSynthetic integrity regression fixture.\n')]);
  await writeFile(path,bytes);
  f.gitBlobSha1=gitBlob(bytes);
  await writeFile(join(dir,'skills/registry.json'),JSON.stringify(manifest));
  await assert.rejects(loadLibrary(dir),/Skill package tree mismatch/);
 }finally{await rm(dir,{recursive:true,force:true})}
});
