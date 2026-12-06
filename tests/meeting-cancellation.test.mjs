import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {meetingCancellation,assertActive,providerSignal} from '../src/meeting-cancellation.mjs';
test('explicit cancellation and early disconnect stop dispatch; finished close is harmless',()=>{
 const response=new EventEmitter(),active=meetingCancellation(response,'turn-a');
 assert.equal(active.turnId,'turn-a');assert.equal(active.signal.aborted,false);
 const combined=providerSignal(active.signal);assert.equal(combined.aborted,false);
 assert.equal(active.cancel(),true);assert.equal(combined.aborted,true);assert.equal(active.cancel(),false);assert.throws(()=>assertActive(active.signal),/cancelled/);assert.throws(()=>providerSignal(active.signal),/cancelled/);
 const disconnected=new EventEmitter(),other=meetingCancellation(disconnected,'turn-b');disconnected.emit('close');assert.equal(other.signal.aborted,true);
 const finished=new EventEmitter(),last=meetingCancellation(finished,'turn-c');finished.writableFinished=true;finished.emit('close');assert.equal(last.signal.aborted,false);
});
