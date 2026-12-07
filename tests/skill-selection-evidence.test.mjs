import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cases} from '../research/skill-selection-benchmark.mjs';
import {compileEvidence} from '../research/skill-selection-evidence.mjs';
const raw=readFileSync(new URL('../benchmarks/skill-selection-evidence.json',import.meta.url),'utf8');
const alter=fn=>{const x=JSON.parse(raw);fn(x);return JSON.stringify(x)};
const corpus=compileEvidence(raw);
test('all 18 pinned cases have exactly one separate evidence and review packet',()=>{
 assert.equal(corpus.packets.length,18);assert.deepEqual(corpus.packets.map(p=>p.modelInput.id),cases.map(c=>c.id));
 for(const [i,p] of corpus.packets.entries()){assert.equal(p.modelInput.officer,cases[i].officer);assert.equal(p.modelInput.question,cases[i].question);assert.deepEqual(p.review.requiredMethods,cases[i].required);assert.equal(p.review.requireFullCore,cases[i].full);}
});
test('fictional source references, gaps and irrelevant control are explicit',()=>{
 for(const p of corpus.packets){const {records}=p.modelInput;assert.equal(records.length,3);assert.equal(new Set(records.map(r=>r.sourceId)).size,3);assert.ok(records.every(r=>r.evidenceStatus==='principal-supplied-unverified'&&r.revision===1));assert.equal(records[1].body,p.review.missingEvidence);assert.deepEqual(p.review.sourceRefs,records.map(({kind,sourceId,revision})=>({kind,sourceId,revision})));}
});
test('review-only method labels and answers are not injected into model packet',()=>{
 for(const p of corpus.packets){const text=JSON.stringify(p.modelInput);for(const key of ['requiredMethods','requireFullCore','roleChecks','hardStops','rationale'])assert.ok(!Object.hasOwn(p.modelInput,key));for(const check of p.review.roleChecks)assert.ok(!text.includes(JSON.stringify(check)));}
});
test('nonfictional, wrong version, extra keys and duplicate JSON keys are refused',()=>{
 for(const invalid of [alter(x=>x.fictional=false),alter(x=>x.schemaVersion=2),alter(x=>x.workspace='actual'),raw.replace('"fictional": true','"fictional": false, "fictional": true')])assert.throws(()=>compileEvidence(invalid));
});
test('missing, extra, duplicate and foreign case IDs fail closed',()=>{
 for(const invalid of [alter(x=>x.packets.pop()),alter(x=>x.packets.push(x.packets[0])),alter(x=>x.packets[1].id=x.packets[0].id),alter(x=>x.packets[0].id='foreign')])assert.throws(()=>compileEvidence(invalid));
});
test('blank facts, gaps and missing or duplicate review checks fail closed',()=>{
 for(const invalid of [alter(x=>x.packets[0].facts=' '),alter(x=>x.packets[0].gap=''),alter(x=>x.packets[0].checks=[]),alter(x=>x.packets[0].checks[1]=x.packets[0].checks[0]),alter(x=>x.packets[0].approval=true)])assert.throws(()=>compileEvidence(invalid));
});
test('digests bind model evidence and separate review criteria; order canonical by case',()=>{
 assert.deepEqual(compileEvidence(raw),corpus);assert.equal(new Set(corpus.packets.map(p=>p.digest)).size,18);assert.ok(corpus.packets.every(p=>/^[a-f0-9]{64}$/.test(p.digest)));
 assert.deepEqual(compileEvidence(alter(x=>x.packets.reverse())),corpus);
 const f=compileEvidence(alter(x=>x.packets[0].facts+=' Additional fictional note.'));assert.notEqual(f.packets[0].digest,corpus.packets[0].digest);
 const r=compileEvidence(alter(x=>x.packets[0].checks[0]+=' Revised reviewer check.'));assert.notEqual(r.packets[0].digest,corpus.packets[0].digest);
});
test('compiled packet is deeply frozen and bounded input rejected',()=>{
 assert.throws(()=>corpus.packets[0].modelInput.records[0].body='changed',TypeError);assert.throws(()=>corpus.packets[0].review.roleChecks.push('extra'),TypeError);assert.throws(()=>compileEvidence(' '.repeat(131073)));
});
