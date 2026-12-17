import test from 'node:test';
import assert from 'node:assert/strict';
import {createRendererScheduler} from '../tools/renderer-scheduler.mjs';
function fixture(draw){
 let next=0;const frames=new Map(),calls=[],failures=[];
 const scheduler=createRendererScheduler({requestFrame:f=>{frames.set(++next,f);return next},cancelFrame:id=>frames.delete(id),draw:draw??(rebuild=>calls.push(rebuild)),onFailure:e=>failures.push(e)});
 function step(){const batch=[...frames.values()];frames.clear();batch.forEach(f=>f())}
 return {scheduler,frames,calls,failures,step};
}
test('coalesces selection and speaker changes, keeps static geometry flag, stays idle',()=>{
 const {scheduler:s,frames,calls,step}=fixture();
 for(let i=0;i<10;i++)s.invalidate(i===4);
 assert.equal(frames.size,1);step();assert.deepEqual(calls,[true]);
 for(let i=0;i<60;i++)step();assert.equal(frames.size,0);
 s.invalidate();step();assert.deepEqual(calls,[true,false]);assert.deepEqual(s.status(),{draws:2,uploads:1,pending:false,stopped:false});
});
test('explicit flush cancels queued frame and renders exactly once',()=>{
 const {scheduler:s,frames,calls,step}=fixture();s.invalidate(true);assert.equal(s.flush(),true);assert.equal(frames.size,0);step();assert.equal(s.flush(),false);assert.deepEqual(calls,[true]);
});
test('context loss cancels pending draw and refuses later invalidations',()=>{
 const {scheduler:s,frames,calls,step}=fixture();s.invalidate(true);s.stop();step();assert.equal(frames.size,0);assert.equal(s.invalidate(true),false);assert.equal(s.flush(),false);assert.deepEqual(calls,[]);
});
test('draw failure terminates scheduler without retry or queued work',()=>{
 const {scheduler:s,failures,frames,step}=fixture(()=>{throw Error('fixture failure')});s.invalidate(true);step();assert.equal(failures.length,1);assert.equal(s.status().stopped,true);assert.equal(s.invalidate(),false);assert.equal(frames.size,0);
});
