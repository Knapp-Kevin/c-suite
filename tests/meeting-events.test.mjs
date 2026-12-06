import test from 'node:test';
import assert from 'node:assert/strict';
import {meetingEvents} from '../src/meeting-events.mjs';
test('server event envelope is sequential and terminal',()=>{
 const seen=[],emit=meetingEvents('meeting',e=>seen.push(e));assert.throws(()=>emit('officer.started'),/start first/);
 emit('turn.started');emit('officer.started',{officerId:'alex',phase:'plan',call:1});emit('turn.completed',{result:{results:[],errors:[],receipts:[]}});
 assert.deepEqual(seen.map(x=>x.sequence),[1,2,3]);assert.ok(seen.every(x=>x.meetingId==='meeting'&&x.turnId===seen[0].turnId&&x.eventId===x.turnId+':'+x.sequence));assert.throws(()=>emit('turn.completed'),/terminal/);
});

test('cancellation is a terminal event tied to the exact server turn',()=>{
 const seen=[],emit=meetingEvents('meeting',e=>seen.push(e),'known-turn');
 emit('turn.started');emit('turn.cancelled',{error:'Meeting cancelled before local commit'});
 assert.equal(seen[1].turnId,'known-turn');assert.equal(seen[1].type,'turn.cancelled');assert.throws(()=>emit('turn.completed'),/terminal/);
});
