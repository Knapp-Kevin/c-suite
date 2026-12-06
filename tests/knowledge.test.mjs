import test from 'node:test';
import assert from 'node:assert/strict';
import {selectKnowledge,knowledgeRefs} from '../src/knowledge.mjs';
test('deterministic relevance, whole records, bounds and no arbitrary fallback',()=>{
 const rows=Array.from({length:7},(_,i)=>({kind:'document',sourceId:String(i),revision:1,title:i===6?'Revenue':'Other',body:'Revenue cash'}));
 const a=selectKnowledge(rows,'revenue cash');assert.equal(a.records.length,4);assert.equal(a.records[0].sourceId,'6');assert.equal(a.matched,7);assert.equal(a.omitted,3);assert.deepEqual(a,selectKnowledge([...rows].reverse(),'revenue cash'));assert.equal(selectKnowledge(rows,'unrelated').records.length,0);assert.equal(selectKnowledge(rows,'the and').records.length,0);assert.equal(knowledgeRefs(a.records).length,4);
 const big=selectKnowledge([{kind:'document',sourceId:'a',revision:1,title:'cash',body:'x'.repeat(12001)}],'cash');assert.equal(big.records.length,0);assert.equal(big.omitted,1);
});
