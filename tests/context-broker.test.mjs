import test from 'node:test';
import assert from 'node:assert/strict';
import {createContextBroker} from '../src/context-broker.mjs';
import {selectKnowledge} from '../src/knowledge.mjs';
const row=(id,title,body)=>({kind:'document',sourceId:id,revision:1,title,body}),base={algorithm:'lexical-v1',records:[row('a','Constraints','Budget fixed')],matched:1,omitted:0};
test('broker retains baseline, adds whole task records, and expands only for required workspace evidence',()=>{
 const rows=[...base.records,row('b','Runway','Cash balance unknown'),row('c','Cash balance','Unverified 40 units'),row('d','Brand','Positioning')],checked=[];
 const b=createContextBroker(base,(q,o)=>selectKnowledge(rows,q,o),records=>checked.push(records.map(x=>x.sourceId)));
 const p=b.task('Runway','Strategy','daniel');assert.equal(p.records.length,2);assert.deepEqual(p.records[0],base.records[0]);assert.equal(p.records[1].sourceId,'b');b.record(p);
 assert.equal(b.expand(p,[{source:'principal',priority:'required',need:'Cash balance'}],'daniel'),null);
 assert.equal(b.expand(p,[{source:'workspace',priority:'helpful',need:'Cash balance'}],'daniel'),null);
 const next=b.expand(p,[{source:'workspace',priority:'required',need:'Cash balance'}],'daniel');assert.ok(next.records.some(x=>x.sourceId==='c'));b.record(next);
 assert.equal(b.expand(next,[{source:'workspace',priority:'required',need:'Brand'}],'daniel'),null);
 assert.deepEqual(b.records().map(x=>x.sourceId),['a','b','c']);assert.equal(checked.length,2);assert.equal(b.receipt().extraCalls,1);
});
test('broker never records a denied source packet and limits aggregate and per-packet selection',()=>{
 const rows=Array.from({length:30},(_,i)=>row('id'+i,'topic'+i,'topic'+i)),b=createContextBroker(base,(q,o)=>selectKnowledge(rows,q,o),records=>{if(records.some(x=>x.sourceId==='id0'))throw Error('revoked')});
 const denied=b.task('topic0','Strategy','daniel');assert.throws(()=>b.record(denied),/revoked/);assert.equal(b.records().length,1);
 for(let i=1;i<25;i++)b.record(b.task('topic'+i,'Strategy','daniel'));
 assert.ok(b.records().length<=12);assert.ok(b.receipt().lookups<=8);
});

test('broker enforces packet size and turn-level unique revision cap',()=>{
 const rows=Array.from({length:30},(_,i)=>row('id'+i,'common topic '+i,'common '+i+' '+('x'.repeat(5000)))),empty={algorithm:'lexical-v1',records:[],matched:0,omitted:0};
 const b=createContextBroker(empty,(q,o)=>selectKnowledge(rows,q,o),()=>{});
 for(let i=0;i<8;i++){const packet=b.task('common topic '+(i*2),'Strategy','officer'+i);assert.ok(packet.records.length<=2);b.record(packet)}
 assert.ok(b.records().length<=12);assert.equal(b.receipt().lookups,8);
});
