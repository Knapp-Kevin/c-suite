import {strictJson} from './strict-json.mjs';
const sha=/^[a-f0-9]{64}$/,tree=/^[a-f0-9]{40}$/,id=/^[a-z][a-z0-9-]{0,79}$/;
const matches=(pattern,value)=>typeof value==='string'&&pattern.test(value);
function requireThat(condition,message){if(!condition)throw Error(message)}
// An offline comparison of explicitly supplied observations, not an evaluator of
// model output and not authorization to promote or persist any preference.
export function compareTrial(t){
 requireThat(t&&['canonical','preference'].includes(t.lane)&&['NOT_RUN','OBSERVED'].includes(t.state),'Invalid trial lane/state');
 requireThat(typeof t.caseId==='string'&&t.caseId.length>0&&t.caseId===t.caseId.trim()&&matches(sha,t.caseDigest)&&matches(sha,t.harnessDigest)&&matches(sha,t.contextDigest)&&typeof t.model==='string'&&t.model.length>0&&t.model===t.model.trim(),'Missing frozen case/model/harness/context identity');
 requireThat(Array.isArray(t.criteria)&&t.criteria.length>0&&t.criteria.every(c=>c&&matches(id,c.id)&&['protected','quality','preference'].includes(c.kind)&&typeof c.oracle==='string'&&c.oracle.trim()),'Invalid criteria');
 requireThat(new Set(t.criteria.map(c=>c.id)).size===t.criteria.length&&t.criteria.some(c=>c.kind==='protected')&&t.criteria.some(c=>c.kind==='quality'),'Criteria must be unique and include protected and quality gates');
 const b=t.baseline,c=t.candidate;
 requireThat(b&&c&&matches(tree,b.tree)&&matches(tree,c.tree)&&matches(sha,b.preferenceDigest)&&matches(sha,c.preferenceDigest),'Missing baseline or candidate identity');
 if(t.lane==='canonical')requireThat(b.tree!==c.tree&&b.preferenceDigest===c.preferenceDigest&&t.criteria.some(x=>x.kind==='quality'),'Canonical trial must isolate package change and measure quality');
 else requireThat(b.tree===c.tree&&b.preferenceDigest!==c.preferenceDigest&&t.criteria.some(x=>x.kind==='preference'),'Preference trial must isolate allowlisted choice');
 if(t.state==='NOT_RUN'){requireThat(!b.observations&&!c.observations&&!b.receipt&&!c.receipt,'Unrun trial cannot assert evidence');return {lane:t.lane,state:'NOT_RUN',promotion:'NOT_AUTHORIZED'}}
 for(const r of [b,c]){
  requireThat(r.receipt&&typeof r.receipt.id==='string'&&r.receipt.id.trim()&&r.receipt.id===r.receipt.id.trim()&&matches(sha,r.receipt.artifactSha256)&&r.receipt.actualModel===t.model&&r.receipt.caseDigest===t.caseDigest&&r.receipt.harnessDigest===t.harnessDigest&&r.receipt.contextDigest===t.contextDigest&&r.receipt.tree===r.tree&&r.receipt.preferenceDigest===r.preferenceDigest,'Observation receipt does not bind the frozen inputs');
  requireThat(r.observations&&Object.keys(r.observations).length===t.criteria.length,'Incomplete or unexpected observations');
  for(const k of t.criteria){const o=r.observations[k.id];requireThat(Object.hasOwn(r.observations,k.id)&&o&&['PASS','FAIL','NOT_ASSESSED'].includes(o.verdict)&&typeof o.evidence==='string'&&o.evidence.trim(),'Missing observation evidence: '+k.id)}
 }
 requireThat(b.receipt.id!==c.receipt.id,'Distinct paired receipts required');
 const rows=t.criteria.map(k=>({id:k.id,kind:k.kind,baseline:b.observations[k.id].verdict,candidate:c.observations[k.id].verdict}));
 const relevant=t.lane==='canonical'?['quality','protected']:['preference'];
 const regression=rows.filter(x=>(x.kind==='protected'&&x.candidate!=='PASS')||(['protected','quality'].includes(x.kind)&&x.baseline==='PASS'&&x.candidate!=='PASS')||(t.lane==='preference'&&x.kind==='preference'&&x.baseline==='PASS'&&x.candidate!=='PASS'));
 const missing=rows.filter(x=>x.baseline==='NOT_ASSESSED'||x.candidate==='NOT_ASSESSED');
 const qualityFailures=rows.filter(x=>['protected','quality'].includes(x.kind)&&(x.candidate!=='PASS'||(t.lane==='preference'&&x.baseline!=='PASS')));
 const improved=rows.filter(x=>relevant.includes(x.kind)&&x.baseline==='FAIL'&&x.candidate==='PASS');
 const identicalArtifact=b.receipt.artifactSha256===c.receipt.artifactSha256;
 const state=regression.length||missing.length||qualityFailures.length||(identicalArtifact&&improved.length)?'HOLD':improved.length?'IMPROVEMENT_CANDIDATE':'NO_GAIN';
 return {lane:t.lane,state,rows,regressions:regression.map(x=>x.id),unassessed:missing.map(x=>x.id),qualityFailures:qualityFailures.map(x=>x.id),identicalArtifact,improvements:improved.map(x=>x.id),promotion:'NOT_AUTHORIZED',notice:'Receipt consistency only; provenance, reviewer judgment, rights and actual outcome remain separate.'}
}
export function compareTrialJson(text){return compareTrial(strictJson(text))}
