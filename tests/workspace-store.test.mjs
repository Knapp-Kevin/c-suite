import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorkspaceStore} from '../src/workspace-store.mjs';
const sharedId='10000000-0000-4000-8000-000000000001';
const secondId='10000000-0000-4000-8000-000000000002';
const draft=(body,id=sharedId,type='decision')=>({schemaVersion:1,type,title:'Review',body,evidenceStatus:'unverified',sources:[],artifactId:id,officerId:'daniel',revision:1,status:'draft'});
const officers=new Set(['daniel']);
test('persistent organization isolation, revision and decision audit',()=>{
 const dir=mkdtempSync(join(tmpdir(),'c-suite-store-'));let store;
 try{
  const path=join(dir,'workspace.sqlite');store=new WorkspaceStore(path);
  const a=store.create('Same name','A confidential facts').organization,b=store.create('Same name','B contradictory facts').organization;
  assert.notEqual(a.id,b.id);assert.equal(store.list().length,2);assert.ok(!JSON.stringify(store.list()).includes('confidential'));
  store.save(a.id,1,[draft('A private decision')],officers);store.save(b.id,1,[draft('B private decision')],officers);
  assert.equal(store.open(a.id).artifacts[0].body,'A private decision');assert.equal(store.open(b.id).artifacts[0].body,'B private decision');
  store.save(a.id,1,[draft('A only',secondId)],officers);
  assert.throws(()=>store.decide(b.id,secondId,1,'principal-approved'),/Decision not found/);
  assert.throws(()=>store.decide(a.id,sharedId,1,'approved'),/Invalid decision action/);
  const approved=store.decide(a.id,sharedId,1,'principal-approved');assert.equal(approved.artifacts.find(x=>x.artifactId===sharedId).status,'principal-approved');assert.equal(approved.decisions.length,1);assert.equal(approved.decisions[0].revision,2);
  assert.equal(store.open(b.id).artifacts[0].status,'draft');assert.equal(store.open(b.id).decisions.length,0);
  assert.throws(()=>store.decide(a.id,sharedId,1,'rejected'),/no longer eligible/);
  const updated=store.update(a.id,1,'Same name','A revised facts');assert.equal(updated.organization.revision,2);
  assert.throws(()=>store.save(a.id,1,[draft('stale',secondId)],officers),/Workspace changed/);
  assert.throws(()=>store.update(a.id,1,'overwrite','stale'),/Workspace changed/);
  assert.equal(store.open(b.id).organization.context,'B contradictory facts');
  store.close();store=new WorkspaceStore(path);
  assert.equal(store.open(a.id).organization.context,'A revised facts');assert.equal(store.open(a.id).decisions[0].action,'principal-approved');assert.equal(store.open(b.id).artifacts[0].body,'B private decision');
 }finally{store?.close();rmSync(dir,{recursive:true,force:true})}
});
test('batch rollback, nondecision denial and command schema',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('Test','').organization;
  assert.throws(()=>s.save(a.id,1,[draft('one'),draft('duplicate')],officers));assert.equal(s.open(a.id).artifacts.length,0);
  assert.throws(()=>s.save(a.id,1,[{...draft('bad'),status:'principal-approved'}],officers),/Invalid draft attribution/);
  assert.throws(()=>s.save(a.id,1,[{...draft('bad'),officerId:'unknown'}],officers),/Invalid draft attribution/);
  s.save(a.id,1,[draft('document',sharedId,'document')],officers);
  assert.throws(()=>s.decide(a.id,sharedId,1,'principal-approved'),/no longer eligible/);
  assert.throws(()=>s.command({action:'open',organizationId:a.id,artifactId:sharedId}),/Invalid workspace command/);
  assert.throws(()=>s.command({action:'open',organizationId:'../../other'}),/Invalid record identifier/);
  assert.throws(()=>s.command({action:'save',organizationId:a.id}),/Unknown workspace command/);
  assert.equal(s.command({action:'list'}).organizations.length,1);
 }finally{s.close()}
});

test('provenance binds approval to organization revision and active source revisions',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('A','initial').organization,b=s.create('B','other').organization;
  const ar=s.addKnowledge(a.id,1,'Revenue outlook','Revenue pipeline assumption 40').knowledge[0];
  s.addKnowledge(b.id,1,'Revenue outlook','Revenue pipeline SECRET B');
  const selected=s.retrieve(a.id,1,'revenue pipeline');
  assert.equal(selected.records.length,1);assert.equal(selected.records[0].sourceId,ar.id);assert.ok(!JSON.stringify(selected).includes('SECRET B'));
  s.save(a.id,1,[draft('A decision')],officers,selected.records);
  assert.deepEqual(s.open(a.id).artifacts[0].sourceRefs,[{kind:'document',sourceId:ar.id,revision:1}]);
  assert.equal(s.open(a.id).artifacts[0].contextRevision,1);
  s.revokeKnowledge(a.id,ar.id,1);
  assert.equal(s.retrieve(a.id,1,'revenue').records.length,0);
  assert.equal(s.open(a.id).artifacts[0].approvalBlocked,true);
  assert.throws(()=>s.decide(a.id,sharedId,1,'principal-approved'),/stale or unknown/);
  assert.throws(()=>s.save(a.id,1,[draft('stale source',secondId)],officers,selected.records),/Knowledge changed/);
  assert.equal(s.decide(a.id,sharedId,1,'rejected').artifacts[0].status,'rejected');
  s.save(a.id,1,[draft('fresh',secondId)],officers);
  s.update(a.id,1,'A','changed');
  assert.throws(()=>s.decide(a.id,secondId,1,'principal-approved'),/stale or unknown/);
  assert.equal(s.open(a.id).artifacts.find(x=>x.artifactId===secondId).approvalBlocked,true);
  assert.throws(()=>s.revokeKnowledge(b.id,ar.id,1),/missing or changed/);
 }finally{s.close()}
});
test('retrieval distinguishes approved decisions from unapproved generated documents',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('A','').organization;
  s.save(a.id,1,[draft('Revenue approved plan'),draft('Revenue draft document',secondId,'document')],officers);
  assert.equal(s.retrieve(a.id,1,'revenue').records.length,0);
  s.decide(a.id,sharedId,1,'principal-approved');
  const records=s.retrieve(a.id,1,'revenue').records;assert.equal(records.length,1);assert.equal(records[0].kind,'decision');assert.equal(records[0].revision,2);assert.match(records[0].evidenceStatus,/historical/);
 }finally{s.close()}
});
