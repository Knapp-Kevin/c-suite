import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorkspaceStore} from '../src/workspace-store.mjs';
import {backupWorkspace,restoreWorkspace} from '../src/workspace-recovery.mjs';

function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'w1-follow-')),file=join(dir,'source.sqlite');
 const db=new WorkspaceStore(file);
 t.after(()=>{if(db.db.isOpen)db.close();rmSync(dir,{recursive:true,force:true})});
 const org=db.create('Same','First').organization.id,other=db.create('Same','Second').organization.id;
 const draft={schemaVersion:1,artifactId:randomUUID(),officerId:'daniel',revision:1,status:'draft',type:'decision',title:'Runway',body:'Review spend',evidenceStatus:'hypothetical',sources:[]};
 db.save(org,1,[draft],new Set(['daniel']));
 const command={action:'recordFollowUp',organizationId:org,contextRevision:1,artifactId:draft.artifactId,
  artifactRevision:1,expectedRevision:0,status:'scheduled',due:'2028-02-29',note:'Review funding'};
 return {dir,file,db,org,other,command,send:changes=>db.command({...command,...changes})};
}

test('review scheduling respects organization, date, record and optimistic revision boundaries',t=>{
 const {db,org,other,send,command}=fixture(t);
 for(const changes of [{organizationId:other},{due:'2027-02-29'},{due:'tomorrow'},{note:' '},{note:'x'.repeat(501)},
  {contextRevision:2},{artifactRevision:2},{status:'approved'},{status:'completed'},{status:'cancelled'},{actor:'alex'}]){
  assert.throws(()=>send(changes));
 }
 assert.deepEqual(db.open(org).followUps,[]);
 send({});
 assert.throws(()=>send({expectedRevision:1,status:'completed'}),/Draft/);
 assert.throws(()=>send({}),/changed/);
 send({expectedRevision:1,status:'cancelled',note:'No review needed'});
 assert.deepEqual(db.open(other).followUps,[]);
 db.decide(org,command.artifactId,1,'rejected');
 assert.throws(()=>send({artifactRevision:2,expectedRevision:2}),/unavailable/);
});

test('approval does not complete a review, carry its date or authorize duplicate completion',t=>{
 const {db,org,command,send}=fixture(t);
 send({});
 db.decide(org,command.artifactId,1,'principal-approved');
 const current={artifactRevision:2,expectedRevision:1};
 assert.throws(()=>send({...current,status:'completed'}),/matching/);
 send({...current,note:'Check balances'});
 const done={artifactRevision:2,expectedRevision:2,status:'completed',note:'Fictional proof received'};
 assert.throws(()=>send({...done,due:'2029-01-01'}),/matching/);
 send(done);
 assert.throws(()=>send({...done,expectedRevision:3}),/matching/);
 const workspace=db.open(org);
 assert.deepEqual(workspace.followUps.map(x=>x.status),['scheduled','scheduled','completed']);
 assert.equal(workspace.decisions.length,1);
 assert.equal(workspace.artifacts[0].status,'principal-approved');
 assert.deepEqual(db.retrieve(org,1,'Fictional proof received').records,[]);
});

test('v7 backup migrates without losing decisions and v8 recovery preserves scoped follow-ups',t=>{
 const {dir,file,db,org,other,command}=fixture(t);
 db.db.exec('DROP TABLE decision_followups; PRAGMA user_version=7');
 db.close();
 const old=backupWorkspace(file,join(dir,'legacy.sqlite'));
 assert.equal(old.schemaVersion,7);
 const migrated=new WorkspaceStore(old.path);
 try{
  assert.equal(migrated.open(org).artifacts[0].artifactId,command.artifactId);
  assert.deepEqual(migrated.open(org).followUps,[]);
  const preview=migrated.deletionPreview(org);
  migrated.command(command);
  assert.throws(()=>migrated.deleteWorkspace(org,1,org,preview.digest),/changed/);
 }finally{migrated.close()}
 const backup=backupWorkspace(old.path,join(dir,'saved.sqlite'));
 assert.equal(backup.schemaVersion,8);
 const restored=new WorkspaceStore(restoreWorkspace(backup.path,join(dir,'restored.sqlite'),backup.sha256).path);
 try{
  assert.equal(restored.open(org).followUps[0].note,command.note);
  const preview=restored.deletionPreview(org);
  assert.equal(preview.counts.decision_followups,1);
  restored.deleteWorkspace(org,1,org,preview.digest);
  assert.deepEqual(restored.followUps(org),[]);
  assert.equal(restored.open(other).organization.context,'Second');
  assert.deepEqual(restored.db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{restored.close()}
});
