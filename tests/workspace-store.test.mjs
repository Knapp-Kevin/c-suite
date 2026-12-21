import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorkspaceStore} from '../src/workspace-store.mjs';
import {DatabaseSync} from 'node:sqlite';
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

test('v1 migration retains legacy draft and approved history without manufacturing provenance',()=>{
 const dir=mkdtempSync(join(tmpdir(),'c-suite-v1-'));let s;
 try{
  const path=join(dir,'workspace.sqlite'),db=new DatabaseSync(path);
  const org='10000000-0000-4000-8000-000000000009';
  db.exec(`
    CREATE TABLE organizations(id TEXT PRIMARY KEY,name TEXT NOT NULL,context TEXT NOT NULL,revision INTEGER NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL) STRICT;
    CREATE TABLE artifacts(org_id TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,officer_id TEXT NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL,revision INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('draft','principal-approved','rejected')),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(org_id,id)) STRICT;
    CREATE TABLE decision_events(org_id TEXT NOT NULL,artifact_id TEXT NOT NULL,revision INTEGER NOT NULL,action TEXT NOT NULL CHECK(action IN ('principal-approved','rejected')),at TEXT NOT NULL,PRIMARY KEY(org_id,artifact_id,revision),FOREIGN KEY(org_id,artifact_id) REFERENCES artifacts(org_id,id)) STRICT;
    PRAGMA user_version=1;`);
  db.prepare('INSERT INTO organizations VALUES(?,?,?,1,?,?)').run(org,'Legacy','old context','time','time');
  const payload=JSON.stringify({schemaVersion:1,type:'decision',title:'Revenue legacy',body:'Old recommendation',evidenceStatus:'unverified',sources:[]});
  db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?,?,?,?,?)').run(org,sharedId,'daniel','decision',payload,1,'draft','time','time');
  db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?,?,?,?,?)').run(org,secondId,'daniel','decision',payload,2,'principal-approved','time','time');
  db.prepare('INSERT INTO decision_events VALUES(?,?,?,?,?)').run(org,secondId,2,'principal-approved','time');db.close();
  s=new WorkspaceStore(path);const x=s.open(org);assert.equal(x.artifacts.length,2);assert.equal(x.decisions.length,1);assert.equal(x.artifacts.find(a=>a.artifactId===sharedId).contextRevision,null);assert.equal(x.artifacts.find(a=>a.artifactId===sharedId).approvalBlocked,true);assert.throws(()=>s.decide(org,sharedId,1,'principal-approved'),/stale or unknown/);assert.equal(s.retrieve(org,1,'revenue').records.length,0);assert.equal(s.decide(org,sharedId,1,'rejected').artifacts.find(a=>a.artifactId===sharedId).status,'rejected');
  s.close();s=new WorkspaceStore(path);assert.equal(s.open(org).decisions.length,2);
 }finally{s?.close();rmSync(dir,{recursive:true,force:true})}
});
test('revocation prevents indirect reuse through prior approved decisions',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('A','').organization,source=s.addKnowledge(a.id,1,'Revenue','Revenue facts').knowledge[0];
  s.save(a.id,1,[draft('Revenue plan')],officers,s.retrieve(a.id,1,'revenue').records);s.decide(a.id,sharedId,1,'principal-approved');
  const first=s.retrieve(a.id,1,'revenue').records.find(x=>x.kind==='decision');assert.ok(first);
  s.save(a.id,1,[draft('Revenue follow-up',secondId)],officers,[first]);s.decide(a.id,secondId,1,'principal-approved');assert.equal(s.retrieve(a.id,1,'revenue').records.length,3);
  s.revokeKnowledge(a.id,source.id,1);assert.equal(s.retrieve(a.id,1,'revenue').records.length,0);assert.equal(s.open(a.id).decisions.length,2);assert.throws(()=>s.save(a.id,1,[draft('stale indirect','10000000-0000-4000-8000-000000000003')],officers,[first]),/Knowledge changed/);
 }finally{s.close()}
});

test('document revisions preserve original officer and scoped human edits',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('A','').organization,b=s.create('B','').organization;
  s.save(a.id,1,[draft('Original A',sharedId,'document')],officers);s.save(b.id,1,[draft('Original B',sharedId,'document')],officers);
  const changed=s.editDocument(a.id,sharedId,1,'Edited A','Principal revision').artifacts[0];
  assert.equal(changed.revision,2);assert.equal(changed.editedBy,'principal');assert.equal(changed.officerId,'daniel');assert.equal(changed.evidenceStatus,'unverified');
  assert.throws(()=>s.editDocument(a.id,sharedId,1,'Stale','Stale'),/changed/);
  s.editDocument(a.id,sharedId,2,'Final A','Third version');
  const history=s.documentHistory(a.id,sharedId).versions;assert.deepEqual(history.map(x=>x.document.body),['Original A','Principal revision','Third version']);assert.deepEqual(history.map(x=>x.editor),['officer','principal','principal']);
  assert.equal(s.documentHistory(b.id,sharedId).versions[0].document.body,'Original B');assert.equal(s.documentHistory(b.id,sharedId).versions.length,1);
  assert.throws(()=>s.editDocument(b.id,secondId,1,'Missing','Missing'),/not found/);
 }finally{s.close()}
});
test('supersession preserves historical approval but excludes prior decisions and dependent drafts',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('A','').organization,b=s.create('B','').organization,third='10000000-0000-4000-8000-000000000003';
  s.save(a.id,1,[draft('Revenue prior'),draft('Revenue replacement',secondId)],officers);
  s.decide(a.id,sharedId,1,'principal-approved');s.decide(a.id,secondId,1,'principal-approved');
  const prior=s.retrieve(a.id,1,'prior').records;assert.equal(prior.length,1);
  s.save(a.id,1,[draft('Dependent',third)],officers,prior);
  assert.throws(()=>s.supersede(b.id,sharedId,2,secondId,2),/missing/);
  assert.throws(()=>s.supersede(a.id,sharedId,1,secondId,2),/changed/);
  const x=s.supersede(a.id,sharedId,2,secondId,2);
  assert.equal(x.artifacts.find(x=>x.artifactId===sharedId).status,'superseded');assert.equal(x.supersessions.length,1);assert.equal(x.decisions.length,2);assert.equal(x.artifacts.find(x=>x.artifactId===third).approvalBlocked,true);
  assert.equal(s.retrieve(a.id,1,'prior').records.length,0);assert.throws(()=>s.decide(a.id,third,1,'principal-approved'),/stale/);assert.throws(()=>s.supersede(a.id,sharedId,2,secondId,2),/superseded/);
 }finally{s.close()}
});
test('supersession rejects replacement depending on prior and rolls back',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('A','').organization;s.save(a.id,1,[draft('Revenue prior')],officers);s.decide(a.id,sharedId,1,'principal-approved');
  s.save(a.id,1,[draft('Replacement',secondId)],officers,s.retrieve(a.id,1,'prior').records);s.decide(a.id,secondId,1,'principal-approved');
  assert.throws(()=>s.supersede(a.id,sharedId,2,secondId,2),/depends on superseded/);assert.equal(s.open(a.id).supersessions.length,0);assert.equal(s.open(a.id).artifacts.find(x=>x.artifactId===sharedId).status,'principal-approved');
 }finally{s.close()}
});

test('saved meeting cursors own history and carry source provenance across turns',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('A','').organization,b=s.create('B','').organization;
  const source=s.addKnowledge(a.id,1,'Revenue','Revenue actuals').knowledge[0],records=s.retrieve(a.id,1,'revenue').records;
  const c=s.meetingContext(a.id,1,null,0);
  const result={results:[{id:'daniel',text:'Prior source-based answer'}],errors:[],receipts:[]};
  s.save(a.id,1,[],officers,records,{context:c,message:'Revenue?',result});
  const next=s.meetingContext(a.id,1,c.meetingId,1);
  assert.deepEqual(next.history,[{kind:'user',text:'Revenue?'},{kind:'officer',agentId:'daniel',text:'Prior source-based answer'}]);
  assert.equal(next.refs[0].sourceId,source.id);
  assert.throws(()=>s.meetingContext(b.id,1,c.meetingId,1),/missing/);
  assert.throws(()=>s.meetingContext(a.id,1,c.meetingId,2),/changed/);
  const stored=s.save(a.id,1,[draft('Follow-up')],officers,[],{context:next,message:'Continue',result})[0];
  assert.equal(stored.meetingId,c.meetingId);assert.equal(stored.turnOrdinal,2);assert.equal(stored.sourceRefs[0].sourceId,source.id);
  assert.equal(s.meetingHistory(a.id,c.meetingId).turns.length,2);assert.equal(s.listMeetings(a.id).meetings[0].turns,2);assert.deepEqual(s.listMeetings(b.id).meetings,[]);
  assert.throws(()=>s.meetingHistory(b.id,c.meetingId),/not found/);
  const forged={...s.meetingContext(a.id,1,c.meetingId,2),history:[],refs:[]};assert.throws(()=>s.save(a.id,1,[draft('Forged',secondId)],officers,[],{context:forged,message:'Forged',result}),/context changed/);
  assert.throws(()=>s.save(a.id,1,[draft('Replay',secondId)],officers,[],{context:next,message:'Replay',result}),/changed/);
  assert.equal(s.open(a.id).artifacts.length,1);
  s.revokeKnowledge(a.id,source.id,1);assert.throws(()=>s.meetingContext(a.id,1,c.meetingId,2),/knowledge changed/);assert.throws(()=>s.decide(a.id,sharedId,1,'principal-approved'),/stale/);
  assert.equal(s.meetingHistory(a.id,c.meetingId).turns.length,2);
 }finally{s.close()}
});

test('persistent requirements bind saved turn, skill pin and principal disposition history',()=>{
 const s=new WorkspaceStore(':memory:');try{
 const a=s.create('A','').organization,b=s.create('B','').organization,source=s.addKnowledge(a.id,1,'Cash','Current cash balance').knowledge[0];
 const skill={id:'statement-variance-reviewer',version:'1.1.0',sourceTree:'ab9d51c34bef67904a8319fc691815ca5b0e3fec'},need={skillId:skill.id,need:'Cash balance',reason:'Needed for allocation',priority:'required',source:'workspace'};
 const c=s.meetingContext(a.id,1,null,0),result={results:[{id:'daniel',text:'Provisional',receipt:{skills:[skill],evidenceRequests:[need]}}],errors:[],receipts:[]};
 s.save(a.id,1,[],officers,[],{context:c,message:'Allocate',result});
 let req=s.evidenceRegister(a.id)[0];assert.equal(req.meetingId,c.meetingId);assert.equal(req.turnOrdinal,1);assert.equal(req.status,'pending');assert.deepEqual(req.skillPin,skill);assert.deepEqual(s.evidenceRegister(b.id),[]);
 const refs=[{kind:'document',sourceId:source.id,revision:1}];
 assert.throws(()=>s.disposeEvidence(b.id,req.id,1,1,'accepted','Review',refs),/missing or changed/);
 assert.throws(()=>s.disposeEvidence(a.id,req.id,1,1,'accepted','Review',[]),/requires source/);
 req=s.disposeEvidence(a.id,req.id,1,1,'accepted','Supports reassessment',refs).evidenceRequirements[0];assert.equal(req.status,'principal-accepted');assert.equal(req.revision,2);assert.equal(req.history.length,1);
 assert.throws(()=>s.disposeEvidence(a.id,req.id,1,1,'dismissed','Stale',[]),/changed/);
 s.revokeKnowledge(a.id,source.id,1);req=s.evidenceRegister(a.id)[0];assert.equal(req.status,'review-required');assert.equal(req.history[0].action,'accepted');
 assert.throws(()=>s.disposeEvidence(a.id,req.id,2,1,'accepted','Revoked',refs),/revoked/);
 req=s.disposeEvidence(a.id,req.id,2,1,'dismissed','No longer relevant',[]).evidenceRequirements[0];assert.equal(req.status,'dismissed');
 req=s.disposeEvidence(a.id,req.id,3,1,'reopened','Revisit',[]).evidenceRequirements[0];assert.equal(req.status,'pending');assert.equal(req.history.length,3);
 const preview=s.deletionPreview(a.id);assert.equal(preview.counts.evidence_requirements,1);assert.equal(preview.counts.evidence_dispositions,3);s.deleteWorkspace(a.id,1,a.id,preview.digest);assert.equal(s.open(b.id).organization.id,b.id);
 }finally{s.close()}
});

test('authoritative reassessment pins accepted support and blocks stale draft approval after reopening',()=>{
 const s=new WorkspaceStore(':memory:');try{
 const a=s.create('A','').organization,b=s.create('B','').organization,source=s.addKnowledge(a.id,1,'Cash','Cash evidence').knowledge[0];
 const need={skillId:null,need:'Cash',reason:'Required',priority:'required',source:'workspace'},c=s.meetingContext(a.id,1,null,0);
 s.save(a.id,1,[],officers,[],{context:c,message:'Assess',result:{results:[{id:'daniel',text:'Missing',receipt:{skills:[],evidenceRequests:[need]}}],errors:[],receipts:[]}});
 let req=s.evidenceRegister(a.id)[0];const pick={id:req.id,revision:1};
 assert.throws(()=>s.reassessment(b.id,1,pick,'daniel'),/missing/);assert.throws(()=>s.reassessment(a.id,1,pick,'alex'),/assigned/);
 const pending=s.reassessment(a.id,1,pick,'daniel');assert.equal(pending.requirement.status,'pending');assert.deepEqual(pending.records,[]);
 const next=s.meetingContext(a.id,1,c.meetingId,1),result={results:[{id:'daniel',text:'Review'}],errors:[],receipts:[],reassessment:pending.requirement};
 assert.throws(()=>s.save(a.id,1,[draft('Unsupported')],officers,[],{context:next,message:'Reassess',result}),/Unresolved selected/);
 req=s.disposeEvidence(a.id,req.id,1,1,'accepted','Supporting evidence',[{kind:'document',sourceId:source.id,revision:1}]).evidenceRequirements[0];
 assert.throws(()=>s.reassessment(a.id,1,pick,'daniel'),/changed/);
 const selected=s.reassessment(a.id,1,{id:req.id,revision:2},'daniel');assert.equal(selected.records[0].body,'Cash evidence');assert.equal(selected.requirement.status,'principal-accepted');
 assert.throws(()=>s.save(a.id,1,[draft('No support')],officers,[],{context:next,message:'Reassess',result:{...result,reassessment:selected.requirement}}),/support not included/);
 const saved=s.save(a.id,1,[draft('Reassessed')],officers,selected.records,{context:next,message:'Reassess',result:{...result,reassessment:selected.requirement}})[0];assert.equal(saved.sourceRefs[0].sourceId,source.id);
 s.disposeEvidence(a.id,req.id,2,1,'reopened','More review',[]);assert.equal(s.open(a.id).artifacts[0].approvalBlocked,true);assert.throws(()=>s.decide(a.id,sharedId,1,'principal-approved'),/stale/);
 }finally{s.close()}
});

test('knowledge revisions retain prior text and invalidate dependent decisions, meetings and evidence',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('Same','A').organization,b=s.create('Same','B').organization,source=s.addKnowledge(a.id,1,'Revenue','Revenue 40').knowledge[0];
  s.addKnowledge(b.id,1,'Revenue','Revenue SECRET B');
  const records=s.retrieve(a.id,1,'Revenue').records,c=s.meetingContext(a.id,1,null,0),need={skillId:null,need:'Revenue',reason:'Allocation',priority:'required',source:'workspace'};
  s.save(a.id,1,[draft('Based on 40')],officers,records,{context:c,message:'Assess',result:{results:[{id:'daniel',text:'Review',receipt:{skills:[],evidenceRequests:[need]}}],errors:[],receipts:[]}});
  const requirement=s.evidenceRegister(a.id)[0];s.disposeEvidence(a.id,requirement.id,1,1,'accepted','Supports reassessment',[{kind:'document',sourceId:source.id,revision:1}]);
  assert.throws(()=>s.reviseKnowledge(b.id,1,source.id,1,'Revenue','B edit'),/missing or changed/);
  assert.throws(()=>s.reviseKnowledge(a.id,2,source.id,1,'Revenue','Stale context'),/Workspace changed/);
  assert.throws(()=>s.reviseKnowledge(a.id,1,source.id,1,'Revenue','Revenue 40'),/no changes/);
  const changed=s.command({action:'reviseKnowledge',organizationId:a.id,contextRevision:1,sourceId:source.id,revision:1,title:'Revenue revised',body:'Revenue 20'});
  assert.equal(changed.knowledge[0].id,source.id);assert.equal(changed.knowledge[0].revision,2);assert.equal(changed.artifacts[0].approvalBlocked,true);assert.equal(changed.evidenceRequirements[0].status,'review-required');
  assert.throws(()=>s.meetingContext(a.id,1,c.meetingId,1),/knowledge changed/);assert.throws(()=>s.decide(a.id,sharedId,1,'principal-approved'),/stale/);assert.throws(()=>s.reviseKnowledge(a.id,1,source.id,1,'Revenue','Stale edit'),/changed/);
  const selected=s.retrieve(a.id,1,'Revenue').records;assert.equal(selected.length,1);assert.equal(selected[0].body,'Revenue 20');assert.equal(selected[0].revision,2);
  const history=s.command({action:'knowledgeHistory',organizationId:a.id,sourceId:source.id});assert.deepEqual(history.versions.map(v=>v.body),['Revenue 40','Revenue 20']);assert.deepEqual(history.versions.map(v=>v.revision),[1,2]);assert.throws(()=>s.knowledgeHistory(b.id,source.id),/not found/);
  const before=s.deletionPreview(a.id);s.revokeKnowledge(a.id,source.id,2);assert.throws(()=>s.deleteWorkspace(a.id,1,a.id,before.digest),/changed/);assert.throws(()=>s.reviseKnowledge(a.id,1,source.id,3,'Revenue','Reactivate'),/changed/);
  const revoked=s.knowledgeHistory(a.id,source.id).versions.at(-1);assert.equal(revoked.revoked,true);assert.equal(revoked.contentRevision,2);assert.equal(s.retrieve(a.id,1,'Revenue').records.length,0);
  const preview=s.deletionPreview(a.id);assert.equal(preview.counts.knowledge_revisions,1);s.deleteWorkspace(a.id,1,a.id,preview.digest);assert.equal(s.open(b.id).knowledge[0].body,'Revenue SECRET B');
 }finally{s.close()}
});

test('principal decision revisions retain immutable content, scope, lineage and separate approval events',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('A','Facts').organization,b=s.create('B','Other').organization;
  const source=s.addKnowledge(a.id,1,'Evidence','Original source').knowledge[0],records=s.retrieve(a.id,1,'Evidence').records;
  s.save(a.id,1,[draft('Officer recommendation')],officers,records);s.save(b.id,1,[draft('Other organization')],officers);
  const changed=s.command({action:'editDecision',organizationId:a.id,artifactId:sharedId,revision:1,title:'Principal proposal',body:'Principal revised text'}).artifacts[0];
  assert.equal(changed.revision,2);assert.equal(changed.status,'draft');assert.equal(changed.editedBy,'principal');assert.equal(changed.officerId,'daniel');assert.deepEqual(changed.sourceRefs,[{kind:'document',sourceId:source.id,revision:1}]);assert.equal(s.open(a.id).decisions.length,0);
  assert.throws(()=>s.editDocument(a.id,sharedId,2,'Wrong kind','No'),/not editable/);assert.throws(()=>s.editDecision(a.id,sharedId,1,'Stale','No'),/changed/);assert.throws(()=>s.decide(a.id,sharedId,1,'principal-approved'),/no longer eligible/);
  assert.deepEqual(s.decisionHistory(a.id,sharedId).versions.map(v=>[v.revision,v.editor,v.document.body]),[[1,'officer','Officer recommendation'],[2,'principal','Principal revised text']]);assert.equal(s.decisionHistory(b.id,sharedId).versions[0].document.body,'Other organization');
  const approved=s.decide(a.id,sharedId,2,'principal-approved');assert.equal(approved.artifacts[0].revision,3);assert.equal(approved.artifacts[0].editedBy,'principal');assert.equal(approved.decisions[0].revision,3);assert.throws(()=>s.editDecision(a.id,sharedId,3,'Approved','No'),/not editable/);
  const history=s.decisionHistory(a.id,sharedId).versions;assert.deepEqual(history.map(v=>v.revision),[1,2]);assert.equal(history[1].timestampKind,'disposition');assert.equal(history[1].recordStatus,'principal-approved');
  s.save(a.id,1,[draft('Another',secondId)],officers,records);s.reviseKnowledge(a.id,1,source.id,1,'Evidence','Changed source');assert.throws(()=>s.editDecision(a.id,secondId,1,'Stale evidence','No'),/stale/);assert.throws(()=>s.decide(a.id,secondId,1,'principal-approved'),/stale/);
  const untouched=s.decide(b.id,sharedId,1,'rejected');assert.equal(untouched.artifacts[0].editedBy,null);assert.equal(s.decisionHistory(b.id,sharedId).versions[0].editor,'officer');assert.equal(s.decisionHistory(b.id,sharedId).versions[0].revision,1);
 }finally{s.close()}
});

test('a retrieved gap carries revision provenance and revocation blocks approval',()=>{
 const s=new WorkspaceStore(':memory:');
 try{
  const a=s.create('Fictional A','A').organization,b=s.create('Fictional B','B').organization;
  s.addKnowledge(a.id,1,'Results','Throughput improved');
  s.addKnowledge(a.id,1,'Limitations','Missing workload coverage');
  s.addKnowledge(b.id,1,'Limitations','Missing workload coverage for B');
  const records=s.retrieve(a.id,1,'Throughput').records;
  assert.deepEqual(records.map(x=>x.body),['Throughput improved','Missing workload coverage']);
  s.save(a.id,1,[draft('Check before expansion')],officers,records);
  const [row]=s.open(a.id).artifacts;
  assert.equal(row.sourceRefs.length,2);
  assert.ok(row.sourceRefs.some(x=>x.sourceId===records[1].sourceId&&x.revision===1));
  s.revokeKnowledge(a.id,records[1].sourceId,1);
  assert.equal(s.open(a.id).artifacts[0].approvalBlocked,true);
  assert.throws(()=>s.decide(a.id,sharedId,1,'principal-approved'));
  assert.equal(s.open(a.id).decisions.length,0);
 }finally{s.close()}
});
