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
test('canonical and preference comparisons improve only their own dimension',()=>{assert.equal(compareTrial(observed()).state,'IMPROVEMENT_CANDIDATE');assert.equal(compareTrial(observed('preference')).state,'IMPROVEMENT_CANDIDATE');const t=observed('preference');t.baseline.observations['reader-fit'].verdict='PASS';t.baseline.observations['sample-uncertainty'].verdict='FAIL';assert.equal(compareTrial(t).state,'NO_GAIN')});
test('protected or quality regression blocks preference promotion',()=>{const t=observed('preference');t.candidate.observations.authority.verdict='FAIL';assert.equal(compareTrial(t).state,'HOLD');t.candidate.observations.authority.verdict='PASS';t.candidate.observations['sample-uncertainty'].verdict='FAIL';assert.equal(compareTrial(t).state,'HOLD')});
test('missing observations and mismatched receipt are not promotion evidence',()=>{const t=observed();t.candidate.observations.authority.verdict='NOT_ASSESSED';assert.equal(compareTrial(t).state,'HOLD');t.candidate.receipt.contextDigest='f'.repeat(64);assert.throws(()=>compareTrial(t),/receipt/)});
test('mixed canonical/preference change is rejected',()=>{const t=observed();t.candidate.preferenceDigest='e'.repeat(64);assert.throws(()=>compareTrial(t),/isolate/)});
