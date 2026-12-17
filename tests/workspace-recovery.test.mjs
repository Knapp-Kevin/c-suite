import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {WorkspaceStore} from '../src/workspace-store.mjs';
import {DatabaseSync} from 'node:sqlite';
import {backupWorkspace,restoreWorkspace} from '../src/workspace-recovery.mjs';
test('backup and restore preserve all saved organizations without overwrite',()=>{
 const dir=mkdtempSync(join(tmpdir(),'c-suite-recovery-'));let s,restored;
 try{const source=join(dir,'original.sqlite'),backup=join(dir,'backup.sqlite'),target=join(dir,'restored.sqlite');s=new WorkspaceStore(source);
 const a=s.create('A','A private').organization,b=s.create('B','B private').organization;s.addKnowledge(a.id,1,'Revenue','Facts');
 const receipt=backupWorkspace(source,backup);assert.equal(receipt.organizations,2);assert.match(receipt.sha256,/^[0-9a-f]{64}$/);
 assert.throws(()=>backupWorkspace(source,backup));assert.throws(()=>restoreWorkspace(backup,target,'0'.repeat(64)),/checksum/);
 writeFileSync(target+'-wal','stale journal');assert.throws(()=>restoreWorkspace(backup,target,receipt.sha256),/sidecar/);rmSync(target+'-wal');
 const r=restoreWorkspace(backup,target,receipt.sha256);assert.equal(r.sha256,receipt.sha256);assert.throws(()=>restoreWorkspace(backup,target,receipt.sha256));
 restored=new WorkspaceStore(target);assert.equal(restored.open(a.id).knowledge[0].body,'Facts');assert.equal(restored.open(b.id).organization.context,'B private');restored.update(a.id,1,'A','Recovered only');assert.equal(s.open(a.id).organization.context,'A private');
 const damaged=join(dir,'damaged.sqlite');writeFileSync(damaged,Buffer.concat([readFileSync(backup),Buffer.from('tamper')]));assert.throws(()=>restoreWorkspace(damaged,join(dir,'bad.sqlite'),receipt.sha256),/checksum/);
 }finally{restored?.close();s?.close();rmSync(dir,{recursive:true,force:true})}
});
test('scoped deletion requires unchanged complete preview and preserves other organization',()=>{
 const s=new WorkspaceStore(':memory:');try{
 const a=s.create('Same','A only').organization,b=s.create('Same','B only').organization;
 const id='10000000-0000-4000-8000-000000000001',draft={schemaVersion:1,type:'decision',title:'Revenue',body:'Proposal',evidenceStatus:'unverified',sources:[],artifactId:id,officerId:'daniel',revision:1,status:'draft'};
 const officers=new Set(['daniel']);s.save(a.id,1,[draft],officers);s.save(b.id,1,[draft],officers);
 const old=s.deletionPreview(a.id);s.addKnowledge(a.id,1,'Revenue','New source');assert.throws(()=>s.deleteWorkspace(a.id,1,a.id,old.digest),/changed/);
 const p=s.deletionPreview(a.id);assert.equal(p.counts.artifacts,1);assert.equal(p.counts.knowledge_documents,1);
 assert.throws(()=>s.deleteWorkspace(a.id,1,b.id,p.digest),/Exact/);assert.throws(()=>s.deleteWorkspace(b.id,1,b.id,p.digest),/changed/);
 const r=s.deleteWorkspace(a.id,1,a.id,p.digest);assert.equal(r.deleted,true);assert.throws(()=>s.open(a.id),/not found/);assert.equal(s.open(b.id).artifacts.length,1);assert.equal(s.list().length,1);
 }finally{s.close()}
});

test('v4 backup restores prior turns and migrates to empty evidence register',()=>{
 const dir=mkdtempSync(join(tmpdir(),'c-suite-v4-'));let s,db;
 try{
  const source=join(dir,'original.sqlite');s=new WorkspaceStore(source);const a=s.create('Legacy','Facts').organization,c=s.meetingContext(a.id,1,null,0);
  s.save(a.id,1,[],new Set(['daniel']),[],{context:c,message:'Historic question',result:{results:[{id:'daniel',text:'Historic answer'}],errors:[],receipts:[]}});s.close();s=null;
  db=new DatabaseSync(source);db.exec('DROP TABLE decision_followups; DROP TABLE scenario_retrospectives; DROP TABLE hypothetical_scenarios; DROP TABLE knowledge_revisions; DROP TABLE evidence_dispositions; DROP TABLE evidence_requirements; PRAGMA user_version=4;');db.close();db=null;
  const backup=backupWorkspace(source,join(dir,'v4.sqlite'));assert.equal(backup.schemaVersion,4);
  const restored=restoreWorkspace(backup.path,join(dir,'restored.sqlite'),backup.sha256);assert.equal(restored.schemaVersion,4);
  s=new WorkspaceStore(restored.path);assert.equal(s.meetingHistory(a.id,c.meetingId).turns.length,1);assert.deepEqual(s.evidenceRegister(a.id),[]);assert.equal(s.deletionPreview(a.id).counts.evidence_requirements,0);
 }finally{db?.close();s?.close();rmSync(dir,{recursive:true,force:true})}
});

test('v5 migration and v6 backup retain versioned source history',()=>{
 const dir=mkdtempSync(join(tmpdir(),'c-suite-v6-'));let s,db,restored;
 try{
  const path=join(dir,'original.sqlite');s=new WorkspaceStore(path);const a=s.create('A','').organization,source=s.addKnowledge(a.id,1,'Revenue','Original').knowledge[0];s.close();s=null;
  db=new DatabaseSync(path);db.exec('DROP TABLE decision_followups; DROP TABLE scenario_retrospectives; DROP TABLE hypothetical_scenarios; DROP TABLE knowledge_revisions; PRAGMA user_version=5;');db.close();db=null;
  const old=backupWorkspace(path,join(dir,'v5.sqlite'));assert.equal(old.schemaVersion,5);
  const oldRestored=restoreWorkspace(old.path,join(dir,'v5-restored.sqlite'),old.sha256);assert.equal(oldRestored.schemaVersion,5);
  s=new WorkspaceStore(oldRestored.path);assert.equal(s.knowledgeHistory(a.id,source.id).versions.length,1);
  s.reviseKnowledge(a.id,1,source.id,1,'Revenue','Revised');s.close();s=null;
   db=new DatabaseSync(oldRestored.path);db.exec('DROP TABLE decision_followups; DROP TABLE scenario_retrospectives; DROP TABLE hypothetical_scenarios; PRAGMA user_version=6;');db.close();db=null;
   const receipt=backupWorkspace(oldRestored.path,join(dir,'v6.sqlite'));assert.equal(receipt.schemaVersion,6);
  const recovered=restoreWorkspace(receipt.path,join(dir,'v6-restored.sqlite'),receipt.sha256);restored=new WorkspaceStore(recovered.path);
  assert.deepEqual(restored.knowledgeHistory(a.id,source.id).versions.map(v=>v.body),['Original','Revised']);assert.equal(restored.deletionPreview(a.id).counts.knowledge_revisions,1);assert.equal(restored.deletionPreview(a.id).counts.hypothetical_scenarios,0);assert.equal(restored.db.prepare('PRAGMA user_version').get().user_version,8);
 }finally{restored?.close();db?.close();s?.close();rmSync(dir,{recursive:true,force:true})}
});
