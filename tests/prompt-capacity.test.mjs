import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cases} from '../research/skill-selection-benchmark.mjs';
import {lowerBound,fullCoreBounds} from '../research/prompt-capacity.mjs';
const inventory=JSON.parse(readFileSync(new URL('../benchmarks/prompt-capacity-inventory.json',import.meta.url),'utf8'));
test('seven of nine full-core lower bounds exceed pinned structured byte limit',()=>{
 const rows=fullCoreBounds(inventory);assert.equal(rows.length,9);assert.equal(rows.filter(r=>r.status==='BYTE_LIMIT_EXCEEDED').length,7);
 assert.equal(rows.find(r=>r.officer==='marcus').bytes,147605);assert.equal(rows.find(r=>r.officer==='morgan').bytes,40767);
 assert.deepEqual(rows.filter(r=>r.status!=='BYTE_LIMIT_EXCEEDED').map(r=>r.officer),['morgan','daniel']);
});
test('all eighteen minimum-method case bounds compute without truncating content',()=>{
 const rows=cases.map(c=>lowerBound(inventory,c.officer,c.full?inventory.coreMethods[c.officer]:c.required));assert.equal(rows.length,18);assert.ok(rows.every(r=>r.bytes>=inventory.personaBytes[r.officer]));
 assert.equal(rows.find((_,i)=>cases[i].id==='alex-portfolio').bytes,91183);
 assert.equal(rows.find((_,i)=>cases[i].id==='morgan-ambiguous').bytes,40767);
});
test('under byte limit or exactly at limit is not evidence of fit',()=>{
 const r=lowerBound({...inventory,structuredPromptByteLimit:40767},'morgan',inventory.coreMethods.morgan);assert.equal(r.remainingUpperBound,0);assert.equal(r.status,'TOKENIZER_AND_COMPLETE_PROMPT_REQUIRED');
});
test('invalid size, duplicate method, unknown identity and incomplete inventory fail closed',()=>{
 for(const [i,o,m] of [[inventory,'other',['decision-record-steward']],[inventory,'alex',['unknown']],[inventory,'alex',[]],[inventory,'alex',['decision-record-steward','decision-record-steward']],[{...inventory,personaBytes:{alex:-1}},'alex',['decision-record-steward']],[{...inventory,structuredPromptByteLimit:0},'alex',['decision-record-steward']]])assert.throws(()=>lowerBound(i,o,m));
 assert.throws(()=>fullCoreBounds({...inventory,coreMethods:{alex:inventory.coreMethods.alex}}));
});
