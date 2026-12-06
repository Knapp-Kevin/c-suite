import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,copyFileSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {digest,offlineEnv} from '../tools/w1-gates.mjs';
const source=fileURLToPath(new URL('../',import.meta.url));
const python=process.env.C_SUITE_PYTHON??(process.platform==='win32'?'python':'python3');
function fixture(t,{profileExit=1,nativeFails=false,profileFailed=false,malformed=false}={}){
 const root=mkdtempSync(join(tmpdir(),'c-suite-w1-test-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const put=(path,content)=>{const target=join(root,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,content)};
 const script='skills/maintenance/repository-readme-architect/1.0.0/scripts/';
 put('.gitignore','local/\n');put('README.md','# Fixture\n');put('docs/readme-profile.json','{}\n');put('public/app.js','');put('compiler.mjs','');put('tools/check-types.mjs','');put('tools/qualify-browser.py','raise SystemExit(77)\n');
 put('tests/fixture.test.mjs',nativeFails?'throw Error("fixture failure");\n':'');
 put(script+'check_readme.py',`import os, sys\nassert sys.argv[1:] == ['--root', '.', '--readme', 'README.md']\nassert os.environ['OPENROUTER_API_KEY'] == ''\nassert sys.dont_write_bytecode\nprint('local fixture')\n`);
 put(script+'profile_acceptance.py',`import sys\nassert sys.argv[1:] == ['--root', '.', '--readme', 'README.md', '--contract', 'docs/readme-profile.json', '--profile', 'gold']\nassert sys.dont_write_bytecode\nprint(${JSON.stringify(malformed?'not JSON':JSON.stringify({profile:'gold',failed:profileFailed?1:0,quality_status:profileFailed?'FAIL':'HOLD',checks:[{key:'identity',status:profileFailed?'FAIL':'PASS',note:'fixture'},{key:'editorial',status:'HOLD',note:'fixture'}],completion_permitted:false,editorial_acceptance_status:'HOLD',technical_delivery_status:'NOT_RUN'}))})\nraise SystemExit(${profileExit})\n`);
 for(const path of ['tools/qualify-w1.mjs','tools/w1-gates.mjs'])copyFileSync(join(source,path),join(root,path));
 const env=offlineEnv(process.env),git=args=>execFileSync('git',args,{cwd:root,env,stdio:'pipe'});git(['init','-q']);git(['add','.']);git(['-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false','commit','-qm','fixture']);
 return interpreter=>{
  const result=spawnSync(process.execPath,['tools/qualify-w1.mjs'],{cwd:root,env:{...env,C_SUITE_TSC_JS:join(root,'compiler.mjs'),C_SUITE_PYTHON:interpreter},encoding:'utf8',timeout:30000});
  assert.equal(result.error,undefined);const dirs=readdirSync(join(root,'local'));assert.equal(dirs.length,1);const dir=join(root,'local',dirs[0]),receipt=JSON.parse(readFileSync(join(dir,'receipt.json'),'utf8'));const gates=Object.fromEntries(receipt.gates.map(g=>[g.id,g]));
  for(const id of ['readme-local','readme-profile']){assert.ok(gates[id],id+' missing');for(const stream of ['stdout','stderr'])assert.equal(gates[id][stream+'Sha256'],digest(readFileSync(join(dir,id+'.'+stream+'.log'))))}
  assert.equal(receipt.sourceCommit,git(['rev-parse','HEAD']).toString().trim());assert.equal(gates['source-integrity'].status,'PASS');assert.equal(gates['readme-reader'].status,'BLOCKED');return {result,gates,receipt};
 };
}
test('offline runner records missing Python as blocked, not a documentation pass',t=>{
 const {result,gates,receipt}=fixture(t)(join(tmpdir(),'c-suite-nonexistent-python-'+process.pid));assert.equal(result.status,2);assert.equal(receipt.disposition,'BLOCKED');for(const id of ['readme-local','readme-profile'])assert.equal(gates[id].status,'BLOCKED');
});
test('offline runner executes both README checks and preserves failure independently of native suite',t=>{
 const available=spawnSync(python,['--version'],{encoding:'utf8'});if(available.status!==0){t.skip('Python not available for subprocess fixture');return;}
 const good=fixture(t)(python);assert.equal(good.result.status,2);assert.equal(good.gates['readme-local'].status,'PASS');assert.equal(good.gates['readme-profile'].status,'BLOCKED');assert.equal(good.gates.browser.status,'BLOCKED');
 const bad=fixture(t,{profileFailed:true,nativeFails:true})(python);assert.equal(bad.result.status,1);assert.equal(bad.gates.native.status,'FAIL');assert.equal(bad.gates['readme-local'].status,'PASS');assert.equal(bad.gates['readme-profile'].status,'FAIL');assert.equal(bad.gates.browser.status,'BLOCKED');assert.equal(bad.receipt.disposition,'FAIL');
 for(const options of [{malformed:true},{profileExit:0},{profileExit:2}]){const invalid=fixture(t,options)(python);assert.equal(invalid.result.status,1);assert.equal(invalid.gates['readme-profile'].status,'FAIL');}
});
