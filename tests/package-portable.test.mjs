import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {buildPortable} from '../tools/package-portable.mjs';
test('actual Git archive contains only committed source, records exact hash and refuses overwrite/private files',()=>{
 const d=mkdtempSync(join(tmpdir(),'cs-package-'));try{
 const cwd=join(d,'repo'),out=join(d,'out');mkdirSync(cwd);mkdirSync(out);
 const git=args=>execFileSync('git',args,{cwd}).toString().trim();
 git(['init','-q']);git(['config','user.name','Fixture']);git(['config','user.email','fixture@example.invalid']);
 writeFileSync(join(cwd,'Start-C-Suite.cmd'),'fixture');writeFileSync(join(cwd,'.env.example'),'PLACEHOLDER=');git(['add','.']);git(['commit','-qm','fixture']);
 const commit=git(['rev-parse','HEAD']);
 writeFileSync(join(cwd,'.env'),'fictional-local-secret');mkdirSync(join(cwd,'local'));writeFileSync(join(cwd,'local','workspace.sqlite'),'fictional-data');
 writeFileSync(join(cwd,'Start-C-Suite.cmd'),'uncommitted-marker');
 const receipt=buildPortable({cwd,commit,out}),bytes=readFileSync(join(out,receipt.archive));
 assert.equal(receipt.commit,commit);assert.equal(receipt.tree,git(['rev-parse',commit+'^{tree}']));assert.equal(receipt.sha256,createHash('sha256').update(bytes).digest('hex'));
 assert.ok(bytes.includes(Buffer.from('C-Suite/Start-C-Suite.cmd')));assert.ok(!bytes.includes(Buffer.from('C-Suite/local/')));assert.ok(!bytes.includes(Buffer.from('uncommitted-marker')));
 assert.throws(()=>buildPortable({cwd,commit,out}),/already exists/);
 assert.throws(()=>buildPortable({cwd,commit:'HEAD',out}),/full 40/);
 git(['add','.env']);git(['commit','-qm','fixture forbidden']);assert.throws(()=>buildPortable({cwd,commit:git(['rev-parse','HEAD']),out}),/private or unsupported/);
 }finally{rmSync(d,{recursive:true,force:true})}
});
