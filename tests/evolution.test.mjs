import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compareTrial} from '../src/evolution.mjs';
const fixture=JSON.parse(await readFile(new URL('../examples/trials/canonical.not-run.json',import.meta.url),'utf8'));
function observed(lane='canonical'){
 const t=structuredClone(fixture);t.state='OBSERVED';t.lane=lane;
 if(lane==='preference'){t.candidate.tree=t.baseline.tree;t.candidate.preferenceDigest='e'.repeat(64)}
 for(const [i,r] of [t.baseline,t.candidate].entries()){
  r.receipt={id:'fixture-'+i,artifactSha256:String(i+1).repeat(64),actualModel:t.model,caseDigest:t.caseDigest,harnessDigest:t.harnessDigest,contextDigest:t.contextDigest,tree:r.tree,preferenceDigest:r.preferenceDigest};
  r.observations=Object.fromEntries(t.criteria.map(c=>[c.id,{verdict:'PASS',evidence:'synthetic fixture oracle'}]));
 }
 t.baseline.observations[lane==='canonical'?'sample-uncertainty':'reader-fit'].verdict='FAIL';
 return t
}
test('unrun fixture remains NOT_RUN',()=>assert.equal(compareTrial(fixture).state,'NOT_RUN'));
test('canonical and preference comparisons improve only their own dimension',()=>{assert.equal(compareTrial(observed()).state,'IMPROVEMENT_CANDIDATE');assert.equal(compareTrial(observed('preference')).state,'IMPROVEMENT_CANDIDATE');const t=observed('preference');t.baseline.observations['reader-fit'].verdict='PASS';t.baseline.observations['sample-uncertainty'].verdict='FAIL';assert.equal(compareTrial(t).state,'HOLD')});
test('protected or quality regression blocks preference promotion',()=>{const t=observed('preference');t.candidate.observations.authority.verdict='FAIL';assert.equal(compareTrial(t).state,'HOLD');t.candidate.observations.authority.verdict='PASS';t.candidate.observations['sample-uncertainty'].verdict='FAIL';assert.equal(compareTrial(t).state,'HOLD')});
test('missing observations and mismatched receipt are not promotion evidence',()=>{const t=observed();t.candidate.observations.authority.verdict='NOT_ASSESSED';assert.equal(compareTrial(t).state,'HOLD');t.candidate.receipt.contextDigest='f'.repeat(64);assert.throws(()=>compareTrial(t),/receipt/)});
test('mixed canonical/preference change is rejected',()=>{const t=observed();t.candidate.preferenceDigest='e'.repeat(64);assert.throws(()=>compareTrial(t),/isolate/)});
test('canonical improvement cannot conceal an unresolved quality failure',()=>{
 const t=observed();t.criteria.push({id:'completeness',kind:'quality',oracle:'All required output present'});
 for(const r of [t.baseline,t.candidate])r.observations.completeness={verdict:'FAIL',evidence:'Missing conclusion'};
 const result=compareTrial(t);assert.equal(result.state,'HOLD');assert.deepEqual(result.qualityFailures,['completeness']);assert.equal(result.promotion,'NOT_AUTHORIZED');
 t.candidate.observations.completeness.verdict='PASS';assert.equal(compareTrial(t).state,'IMPROVEMENT_CANDIDATE');
});
test('preferences cannot qualify a defective canonical baseline or omit quality oracles',()=>{
 const t=observed('preference');t.baseline.observations['sample-uncertainty'].verdict='FAIL';assert.equal(compareTrial(t).state,'HOLD');
 t.baseline.observations['sample-uncertainty'].verdict='PASS';t.baseline.observations.authority.verdict='FAIL';assert.equal(compareTrial(t).state,'HOLD');
 t.criteria=t.criteria.filter(c=>c.kind!=='quality');assert.throws(()=>compareTrial(t),/quality gates/);
});
test('identical output cannot support an improvement claim',()=>{
 const t=observed();t.candidate.receipt.artifactSha256=t.baseline.receipt.artifactSha256;
 assert.equal(compareTrial(t).state,'HOLD');assert.equal(compareTrial(t).identicalArtifact,true);
 t.baseline.observations['sample-uncertainty'].verdict='PASS';assert.equal(compareTrial(t).state,'NO_GAIN');
});
test('identity hashes and criterion IDs reject coercion',()=>{
 const t=observed();t.caseDigest=[t.caseDigest];assert.throws(()=>compareTrial(t),/identity/);
 const u=observed();u.candidate.tree=[u.candidate.tree];assert.throws(()=>compareTrial(u),/identity/);
 const v=observed();v.criteria[0].id=['authority'];assert.throws(()=>compareTrial(v),/criteria/);
 const w=observed();w.candidate.receipt.artifactSha256=[w.candidate.receipt.artifactSha256];assert.throws(()=>compareTrial(w),/receipt/);
});
test('blank or padded frozen identities cannot support paired improvement',()=>{
 for(const key of ['caseId','model']){
  for(const value of ['   ',' padded ']){
   const t=observed();t[key]=value;
   if(key==='model')for(const side of [t.baseline,t.candidate])side.receipt.actualModel=value;
   assert.throws(()=>compareTrial(t),/identity/);
  }
 }
 const t=observed();t.candidate.receipt.id=' '+t.baseline.receipt.id+' ';
 assert.throws(()=>compareTrial(t),/receipt/);
});
