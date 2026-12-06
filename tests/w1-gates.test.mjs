import test from 'node:test';
import assert from 'node:assert/strict';
import {classify,offlineEnv,executeGate,digest,disposition} from '../tools/w1-gates.mjs';
test('qualification environment excludes credentials, workspace paths and process injection',()=>{
 const env=offlineEnv({PATH:'/trusted',OPENROUTER_API_KEY:'secret',OPENAI_API_KEY:'secret',ANTHROPIC_API_KEY:'secret',NODE_OPTIONS:'--require evil',C_SUITE_DB_PATH:'real.sqlite',ALLOW_PAID_MODELS:'1',C_SUITE_TSC_JS:'/compiler',C_SUITE_PROVIDER_SMOKE_LIVE:'1'},'node');
 assert.equal(env.PATH,'/trusted');assert.equal(env.C_SUITE_TSC_JS,'/compiler');assert.equal(env.C_SUITE_NODE,'node');assert.equal(env.ALLOW_PAID_MODELS,'0');for(const key of ['OPENROUTER_API_KEY','OPENAI_API_KEY','ANTHROPIC_API_KEY'])assert.equal(env[key],'');for(const key of ['NODE_OPTIONS','C_SUITE_DB_PATH','C_SUITE_PROVIDER_SMOKE_LIVE'])assert.equal(Object.hasOwn(env,key),false);
});
test('qualification distinguishes failure, missing dependency, blocked and pass',()=>{
 assert.equal(classify({status:0}),'PASS');assert.equal(classify({status:1}),'FAIL');assert.equal(classify({status:77}),'FAIL');assert.equal(classify({status:77},{blockedExit:true}),'BLOCKED');assert.equal(classify({error:{code:'ENOENT'}},{optional:true}),'BLOCKED');assert.equal(classify({error:{code:'ETIMEDOUT'}},{optional:true}),'FAIL');assert.equal(classify({status:null,signal:'SIGTERM'}),'FAIL');assert.equal(disposition([{status:'PASS'},{status:'BLOCKED'}]),'BLOCKED');assert.equal(disposition([{status:'BLOCKED'},{status:'FAIL'}]),'FAIL');
});
test('actual subprocess receipts preserve stdout, stderr and nonzero exits',()=>{
 const r=executeGate(process.execPath,['-e','console.log("out");console.error("err");process.exit(3)'],{env:offlineEnv(process.env)});assert.equal(r.stdout.toString(),'out\n');assert.equal(r.stderr.toString(),'err\n');assert.equal(r.receipt.status,'FAIL');assert.equal(r.receipt.exitCode,3);assert.equal(r.receipt.stdoutSha256,digest(r.stdout));assert.equal(r.receipt.stderrSha256,digest(r.stderr));
 const timeout=executeGate(process.execPath,['-e','setTimeout(()=>{},2000)'],{env:offlineEnv(process.env),timeout:50});assert.equal(timeout.receipt.status,'FAIL');assert.equal(timeout.receipt.errorCode,'ETIMEDOUT');
});
