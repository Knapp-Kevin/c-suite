import test from 'node:test';
import assert from 'node:assert/strict';
import {meetingReplay} from '../src/meeting-replay.mjs';
import {meetingEvents} from '../src/meeting-events.mjs';
import {WorkspaceStore} from '../src/workspace-store.mjs';
const id='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',a={id:'A',revision:1},b={id:'B',revision:1};
test('replay preserves event identity and denies repeat dispatch and cross-scope lookup',()=>{
 let now=0;const journal=meetingReplay({clock:()=>now,ttl:10,maxTurns:2});
 const captured=[],record=journal.begin(a,id),emit=meetingEvents('meeting',e=>{captured.push(e);record(e)},'turn');
 emit('turn.started');assert.deepEqual(journal.get(a,id),{status:'active'});assert.equal(journal.get(b,id),null);assert.equal(journal.get({...a,revision:2},id),null);
 assert.throws(()=>journal.begin(a,id),/already attempted/);emit('officer.started',{officerId:'alex',phase:'response',call:1});emit('turn.completed',{result:{submissionId:id,results:[],errors:[],receipts:[]}});
 assert.deepEqual(journal.get(a,id),{status:'replay',events:captured});const replay=journal.get(a,id);replay.events[0].meetingId='tampered';assert.deepEqual(journal.get(a,id).events,captured);
 now=10;assert.equal(journal.get(a,id),null);assert.throws(()=>journal.get(a,'bad'),/Invalid submission/);
});
test('overflow and eviction fail closed; mutation clears retained data',()=>{
 const journal=meetingReplay({maxTurns:1,maxBytes:300});const record=journal.begin(a,id);record({type:'turn.started'});assert.throws(()=>journal.begin(a,other),/capacity busy/);record({type:'turn.completed',payload:'x'.repeat(500)});assert.deepEqual(journal.get(a,id),{status:'unavailable'});
 const next=journal.begin(a,other);next({type:'turn.cancelled'});assert.equal(journal.get(a,id),null);assert.equal(journal.get(a,other).status,'replay');journal.clear();assert.equal(journal.get(a,other),null);
});
test('committed submission is scoped and prevents duplicate saved turn even with new cursor',()=>{
 const s=new WorkspaceStore(':memory:');try{const a=s.create('A','').organization,b=s.create('B','').organization,officers=new Set(['daniel']);const result={submissionId:id,results:[{id:'daniel',text:'answer'}],errors:[],receipts:[]};const c=s.meetingContext(a.id,1,null,0);
 s.save(a.id,1,[],officers,[],{context:c,message:'question',result});assert.deepEqual(s.committedSubmission(a.id,id),{meetingId:c.meetingId,turn:1});assert.equal(s.committedSubmission(b.id,id),null);
 assert.throws(()=>s.save(a.id,1,[],officers,[],{context:s.meetingContext(a.id,1,null,0),message:'repeat',result}),/already committed/);assert.equal(s.listMeetings(a.id).meetings.length,1);
 s.save(b.id,1,[],officers,[],{context:s.meetingContext(b.id,1,null,0),message:'other',result});assert.equal(s.listMeetings(b.id).meetings.length,1);assert.throws(()=>s.committedSubmission(a.id,'bad'),/Invalid record/);
 }finally{s.close()}
});
