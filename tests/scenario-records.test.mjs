import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {SCENARIO_SCHEMA_V7,ScenarioRecords} from '../src/scenario-records.mjs';
import {scopeSnapshot,removeScope,scopeTablesV6} from '../src/workspace-lifecycle.mjs';
import {backupWorkspace,restoreWorkspace} from '../src/workspace-recovery.mjs';
const A='10000000-0000-4000-8000-000000000001',B='10000000-0000-4000-8000-000000000002',S='10000000-0000-4000-8000-000000000003',OTHER='10000000-0000-4000-8000-000000000004';
const ref={kind:'document',sourceId:S,revision:1};
const assumption=value=>({value,unit:'USD-cent',provenance:'Hypothetical fixture'});
const input=()=>({kind:'hypothetical-cashflow-v1',months:3,assumptions:{openingCash:10000,monthlyReceipts:5000,monthlyPayments:8000},receiptDeclineBps:0,paymentIncreaseBps:0});
function model(){const i=input();i.assumptions=Object.fromEntries(Object.entries(i.assumptions).map(([k,v])=>[k,assumption(v)]));return i}
function reject(message,status=400){throw Object.assign(Error(message),{status})}
// Native SQLite contract fixture, not a replacement or execution of WorkspaceStore.
// The two parent schemas and scoped transactions match the relevant workspace contract.
function fixture(path=':memory:',existing=false,migrate=true){
 const db=new DatabaseSync(path);db.exec('PRAGMA foreign_keys=ON;');
 if(!existing){
  db.exec(`CREATE TABLE organizations(id TEXT PRIMARY KEY,name TEXT NOT NULL,context TEXT NOT NULL,revision INTEGER NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL) STRICT;
  CREATE TABLE knowledge_documents(org_id TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,revision INTEGER NOT NULL,active INTEGER NOT NULL CHECK(active IN (0,1)),PRIMARY KEY(org_id,id)) STRICT;
  CREATE TABLE artifacts(org_id TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,officer_id TEXT NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL,revision INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('draft','principal-approved','rejected')),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,context_revision INTEGER,source_refs TEXT NOT NULL DEFAULT '[]',meeting_id TEXT,turn_ordinal INTEGER,PRIMARY KEY(org_id,id)) STRICT;
  CREATE TABLE decision_events(org_id TEXT NOT NULL,artifact_id TEXT NOT NULL,revision INTEGER NOT NULL,action TEXT NOT NULL CHECK(action IN ('principal-approved','rejected')),at TEXT NOT NULL,PRIMARY KEY(org_id,artifact_id,revision),FOREIGN KEY(org_id,artifact_id) REFERENCES artifacts(org_id,id)) STRICT;
  CREATE TABLE document_revisions(org_id TEXT NOT NULL,artifact_id TEXT NOT NULL,revision INTEGER NOT NULL,payload TEXT NOT NULL,editor TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,artifact_id,revision),FOREIGN KEY(org_id,artifact_id) REFERENCES artifacts(org_id,id)) STRICT;
  CREATE TABLE decision_supersessions(org_id TEXT NOT NULL,prior_id TEXT NOT NULL,replacement_id TEXT NOT NULL,prior_revision INTEGER NOT NULL,replacement_revision INTEGER NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,prior_id),FOREIGN KEY(org_id,prior_id) REFERENCES artifacts(org_id,id),FOREIGN KEY(org_id,replacement_id) REFERENCES artifacts(org_id,id),CHECK(prior_id<>replacement_id)) STRICT;
  CREATE TABLE meeting_sessions(org_id TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,context_revision INTEGER NOT NULL,turn_count INTEGER NOT NULL,history TEXT NOT NULL,source_refs TEXT NOT NULL,PRIMARY KEY(org_id,id)) STRICT;
  CREATE TABLE meeting_turns(org_id TEXT NOT NULL,meeting_id TEXT NOT NULL,ordinal INTEGER NOT NULL,payload TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,meeting_id,ordinal),FOREIGN KEY(org_id,meeting_id) REFERENCES meeting_sessions(org_id,id)) STRICT;
  CREATE TABLE evidence_requirements(org_id TEXT NOT NULL,id TEXT NOT NULL,meeting_id TEXT NOT NULL,turn_ordinal INTEGER NOT NULL,officer_id TEXT NOT NULL,context_revision INTEGER NOT NULL,request TEXT NOT NULL,skill_pin TEXT,origin_refs TEXT NOT NULL,revision INTEGER NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(org_id,id),FOREIGN KEY(org_id,meeting_id,turn_ordinal) REFERENCES meeting_turns(org_id,meeting_id,ordinal)) STRICT;
  CREATE TABLE evidence_dispositions(org_id TEXT NOT NULL,requirement_id TEXT NOT NULL,revision INTEGER NOT NULL,action TEXT NOT NULL CHECK(action IN ('accepted','dismissed','reopened')),context_revision INTEGER NOT NULL,note TEXT NOT NULL,source_refs TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,requirement_id,revision),FOREIGN KEY(org_id,requirement_id) REFERENCES evidence_requirements(org_id,id)) STRICT;
  CREATE TABLE knowledge_revisions(org_id TEXT NOT NULL,source_id TEXT NOT NULL,revision INTEGER NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,source_id,revision),FOREIGN KEY(org_id,source_id) REFERENCES knowledge_documents(org_id,id)) STRICT;
  PRAGMA user_version=6;`);
  for(const id of [A,B])db.prepare('INSERT INTO organizations VALUES(?,?,?,1,?,?)').run(id,'Fixture','Context','2026-01-01','2026-01-01');
  db.prepare('INSERT INTO knowledge_documents VALUES(?,?,?,?,1,1)').run(A,S,'Actual cash statement','Closing balance: 6400 cents');
  db.prepare('INSERT INTO knowledge_documents VALUES(?,?,?,?,1,1)').run(B,OTHER,'Other cash statement','Other organization');
 }
 const store={db,tx(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}},org(id){const row=db.prepare('SELECT id,name,context,revision FROM organizations WHERE id=?').get(id);if(!row)reject('Workspace not found',404);return {...row}},assertRevision(id,revision){const o=this.org(id);if(o.revision!==revision)reject('Workspace changed',409);return o}};
 if(migrate&&db.prepare('PRAGMA user_version').get().user_version===6)store.tx(()=>db.exec(SCENARIO_SCHEMA_V7));
 let clock=new Date('2026-01-15T12:00:00Z');const records=new ScenarioRecords(store,reject,()=>clock);
 return {db,store,records,now:v=>clock=new Date(v),close:()=>db.close()};
}
const withFixture=fn=>{const f=fixture();try{fn(f)}finally{f.close()}};
const create=f=>f.records.create(A,1,'2026-02',model());
function actual(f,id,options={}){const o={org:A,contextRevision:1,month:1,expected:0,cash:6400,unit:'USD-cent',source:ref,note:'Principal attests from supplied statement',confirmation:id,...options};return f.records.retrospect(o.org,o.contextRevision,id,o.month,o.expected,o.cash,o.unit,o.source,o.note,o.confirmation)}
function matured(f){const row=create(f);f.now('2026-03-01T00:00:00Z');return row}
function existingData(db,org){return Object.fromEntries(scopeTablesV6.map(([table,order])=>[table,db.prepare('SELECT * FROM '+table+' WHERE '+(table==='organizations'?'id':'org_id')+'=? ORDER BY '+order).all(org)]))}
test('immutable calendar identity, calculation and restart persistence',()=>{
 const dir=mkdtempSync(join(tmpdir(),'csuite-scenario-'));let f;
 try{const path=join(dir,'db.sqlite');f=fixture(path);const a=create(f);assert.match(a.scenarioId,/^hyp-run-[a-f0-9]{64}$/);assert.equal(a.result.closingCash,1000);assert.equal(a.result.hypothetical,true);assert.deepEqual(a.retrospectives,[]);assert.throws(()=>create(f),/already exists/);const other=f.records.create(A,1,'2026-03',model());assert.notEqual(other.scenarioId,a.scenarioId);f.close();f=fixture(path,true);assert.deepEqual(f.records.get(A,a.scenarioId),a);assert.equal(f.records.list(A).length,2)}finally{f?.close();rmSync(dir,{recursive:true,force:true})}
});
test('same content ID is independently scoped; foreign and stale access fail',()=>withFixture(f=>{
 const a=create(f);assert.throws(()=>f.records.get(B,a.scenarioId),/not found/);assert.deepEqual(f.records.list(B),[]);assert.throws(()=>f.records.create(A,2,'2026-02',model()),/Workspace changed/);const b=f.records.create(B,1,'2026-02',model());assert.equal(a.scenarioId,b.scenarioId);assert.equal(b.organizationId,B);assert.equal(f.records.list(A).length,1);assert.equal(f.records.list(B).length,1);
}));
test('strict inputs prevent actual-kind, output or extra-field laundering',()=>withFixture(f=>{
 for(const invalid of [{...model(),actual:true},{...model(),kind:'actual'},{...model(),closingCash:9999},{...model(),assumptions:{...model().assumptions,extra:assumption(1)}},{...model(),assumptions:{...model().assumptions,openingCash:{...assumption(10),verified:true}}}])assert.throws(()=>f.records.create(A,1,'2026-02',invalid),/Invalid hypothetical/);
 for(const month of ['2026-00','2026-13','2026-2','9999-01','bad',null])assert.throws(()=>f.records.create(A,1,month,model()),/start month/);assert.deepEqual(f.records.list(A),[]);
}));
test('retrospective compares a completed period to original forecast, not actual register',()=>withFixture(f=>{
 const before=existingData(f.db,A),row=matured(f);const r=actual(f,row.scenarioId).retrospectives[0];assert.equal(r.period,'2026-02');assert.equal(r.forecastClosingCash,7000);assert.equal(r.actualClosingCash,6400);assert.equal(r.variance,-600);assert.equal(r.evidenceStatus,'principal-attested-unverified');assert.equal(r.sourceCurrent,true);assert.match(r.sourceDigest,/^[0-9a-f]{64}$/);assert.deepEqual(existingData(f.db,A),before);assert.deepEqual(f.records.get(A,row.scenarioId).result,row.result);
}));
test('authorization, source version, scope and confirmation are strict',()=>withFixture(f=>{
 const row=matured(f),id=row.scenarioId;for(const opts of [{confirmation:'yes'},{unit:'USD'},{cash:1.2},{note:' '},{source:{...ref,revision:2}},{source:{...ref,sourceId:OTHER}},{source:{...ref,kind:'decision'}},{source:{...ref,approved:true}},{contextRevision:2},{org:B},{month:4},{expected:1}])assert.throws(()=>actual(f,id,opts));assert.deepEqual(f.records.get(A,id).retrospectives,[]);
 f.db.prepare('UPDATE knowledge_documents SET active=0 WHERE org_id=? AND id=?').run(A,S);assert.throws(()=>actual(f,id),/missing, revoked or changed/);
}));
test('future period, after-period forecast and invalid horizon are refused',()=>withFixture(f=>{
 const a=create(f);assert.throws(()=>actual(f,a.scenarioId),/completed period/);f.now('2026-03-01T00:00:00Z');const later=f.records.create(A,1,'2026-01',model());assert.throws(()=>actual(f,later.scenarioId),/completed period/);assert.throws(()=>actual(f,a.scenarioId,{month:2}),/completed period/);assert.deepEqual(f.records.get(A,a.scenarioId).retrospectives,[]);
}));
test('append-only revisions preserve prior actual evidence and reject stale writes',()=>withFixture(f=>{
 const row=matured(f),id=row.scenarioId;const first=actual(f,id).retrospectives[0];assert.throws(()=>actual(f,id),/changed/);
 f.db.prepare('UPDATE knowledge_documents SET body=?,revision=2 WHERE org_id=? AND id=?').run('Corrected closing cash',A,S);assert.throws(()=>actual(f,id,{expected:1}),/missing, revoked or changed/);
 const result=actual(f,id,{expected:1,source:{...ref,revision:2},cash:-50,note:'Correction to prior attestation'});assert.equal(result.retrospectives.length,2);assert.deepEqual(result.retrospectives[0],{...first,sourceCurrent:false});assert.equal(result.retrospectives[1].revision,2);assert.equal(result.retrospectives[1].actualClosingCash,-50);assert.equal(result.retrospectives[1].variance,-7050);assert.deepEqual(result.result,row.result);
 f.db.prepare('UPDATE organizations SET revision=2 WHERE id=?').run(A);assert.equal(f.records.get(A,id).contextCurrent,false);assert.ok(f.records.get(A,id).retrospectives.every(x=>!x.contextCurrent));
}));
test('tampered forecast payload rejected, no silent recalculation presented as saved',()=>withFixture(f=>{
 const row=create(f);f.db.prepare('UPDATE hypothetical_scenarios SET payload=? WHERE org_id=? AND id=?').run(JSON.stringify({...row.result,closingCash:0}),A,row.scenarioId);assert.throws(()=>f.records.get(A,row.scenarioId),/integrity/);assert.throws(()=>f.records.list(A),/integrity/);
}));
test('deletion digest covers new rows; child-first removal preserves other scope',()=>withFixture(f=>{
 const old=scopeSnapshot(f.db,A);const a=matured(f);const afterForecast=scopeSnapshot(f.db,A);assert.notEqual(old.digest,afterForecast.digest);actual(f,a.scenarioId);const after=scopeSnapshot(f.db,A);assert.notEqual(afterForecast.digest,after.digest);assert.equal(after.counts.hypothetical_scenarios,1);assert.equal(after.counts.scenario_retrospectives,1);f.records.create(B,1,'2026-02',model());const b=scopeSnapshot(f.db,B);f.store.tx(()=>removeScope(f.db,A));assert.equal(f.db.prepare('SELECT count(*) AS n FROM hypothetical_scenarios WHERE org_id=?').get(A).n,0);assert.equal(f.db.prepare('SELECT count(*) AS n FROM scenario_retrospectives WHERE org_id=?').get(A).n,0);assert.deepEqual(scopeSnapshot(f.db,B),b);assert.deepEqual(f.db.prepare('PRAGMA foreign_key_check').all(),[]);
}));
test('v6 backup and v7 backup/restore preserve isolated data',()=>{
 const dir=mkdtempSync(join(tmpdir(),'csuite-scenario-backup-'));let f,g;
 try{const source=join(dir,'v6.sqlite');f=fixture(source,false,false);const old=backupWorkspace(source,join(dir,'old.sqlite'));assert.equal(old.schemaVersion,6);f.close();f=fixture(source,true);assert.equal(f.db.prepare('PRAGMA user_version').get().user_version,7);const a=matured(f),saved=actual(f,a.scenarioId);const backup=backupWorkspace(source,join(dir,'backup.sqlite'));assert.equal(backup.schemaVersion,7);const restored=restoreWorkspace(backup.path,join(dir,'restored.sqlite'),backup.sha256);g=fixture(restored.path,true);assert.deepEqual(g.records.get(A,a.scenarioId),saved);assert.deepEqual(g.records.list(B),[]);assert.deepEqual(existingData(g.db,A),existingData(f.db,A));assert.throws(()=>restoreWorkspace(backup.path,restored.path,backup.sha256));}
 finally{g?.close();f?.close();rmSync(dir,{recursive:true,force:true})}
});
