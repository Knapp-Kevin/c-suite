import test from 'node:test';
import assert from 'node:assert/strict';
import {selectKnowledge,knowledgeRefs} from '../src/knowledge.mjs';
test('deterministic relevance, whole records, bounds and no arbitrary fallback',()=>{
 const rows=Array.from({length:7},(_,i)=>({kind:'document',sourceId:String(i),revision:1,title:i===6?'Revenue':'Other',body:'Revenue cash'}));
 const a=selectKnowledge(rows,'revenue cash');assert.equal(a.records.length,4);assert.equal(a.records[0].sourceId,'6');assert.equal(a.matched,7);assert.equal(a.omitted,3);assert.deepEqual(a,selectKnowledge([...rows].reverse(),'revenue cash'));assert.equal(selectKnowledge(rows,'unrelated').records.length,0);assert.equal(selectKnowledge(rows,'the and').records.length,0);assert.equal(knowledgeRefs(a.records).length,4);
 const big=selectKnowledge([{kind:'document',sourceId:'a',revision:1,title:'cash',body:'x'.repeat(12001)}],'cash');assert.equal(big.records.length,0);assert.equal(big.omitted,1);
});

test('secondary gap lookup preserves boundaries and literal priority on fresh vocabulary',()=>{
 const doc=(sourceId,body)=>({kind:'document',sourceId,revision:1,title:'Brief',body});
 const fact=doc('f','Latency fell by 20%'),gap=doc('a','Cold-start distribution was not provided');
 const unrelated=doc('z','Missing buyer authorization'),known=doc('b','Cold-start distribution included');
 const rows=[unrelated,known,gap,fact];
 assert.deepEqual(selectKnowledge(rows,'Latency').records,[fact,gap]);
 assert.deepEqual(selectKnowledge([gap],'Latency').records,[]);
 assert.deepEqual(selectKnowledge(rows,'Latency',{exclude:knowledgeRefs([gap])}).records,[fact]);
 const limited=selectKnowledge(rows,'Latency',{maxRecords:1});
 assert.deepEqual(limited.records,[fact]);assert.equal(limited.omitted,1);
 assert.deepEqual(selectKnowledge(rows,'Latency',{maxChars:JSON.stringify(fact).length}).records,[fact]);
 assert.deepEqual(selectKnowledge([fact,{...gap,kind:'decision'}],'Latency').records,[fact]);
});

test('a literal hit that cannot fit never authorizes a secondary gap alone',()=>{
 const docs=['Benchmark '+'x'.repeat(500),'Unknown workload coverage'].map((body,i)=>({kind:'document',sourceId:String(i),title:'Test',body,revision:1}));
 const packet=selectKnowledge(docs,'Benchmark',{maxChars:200});
 assert.deepEqual(packet.records,[]);assert.equal(packet.omitted,1);
});
