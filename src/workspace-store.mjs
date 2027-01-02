import {DatabaseSync} from 'node:sqlite';
import {prepareWorkspacePath} from './workspace-file.mjs';
import {randomUUID} from 'node:crypto';
import {validateArtifacts} from './artifacts.mjs';
import {selectKnowledge,knowledgeRefs} from './knowledge.mjs';
import {scopeSnapshot,removeScope} from './workspace-lifecycle.mjs';
import {validateEvidenceRequests} from './skill-evidence.mjs';
import {ScenarioRecords,SCENARIO_SCHEMA_V7} from './scenario-records.mjs';
export class StoreError extends Error{constructor(message,status=400){super(message);this.status=status}}
const bad=(message,status)=>{throw new StoreError(message,status)};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function id(v){if(typeof v!=='string'||!uuid.test(v))bad('Invalid record identifier');return v}
function rev(v){if(!Number.isSafeInteger(v)||v<1)bad('Invalid revision');return v}
function str(v,max,empty=false){if(typeof v!=='string'||v.length>max||(!empty&&!v.trim())||v.includes('\0'))bad('Invalid workspace text');return v.trim()}
function keys(v,expected){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==expected.length||expected.some(k=>!Object.hasOwn(v,k)))bad('Invalid workspace command')}
export class WorkspaceStore{
 constructor(path){
  try{path=prepareWorkspacePath(path)}catch{bad('Workspace database path or permissions rejected; review local file settings',500)}
  this.db=new DatabaseSync(path);
  try{
   this.db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;');
   const version=this.db.prepare('PRAGMA user_version').get().user_version;
   if(version===0)this.tx(()=>this.db.exec(`
    CREATE TABLE organizations(id TEXT PRIMARY KEY,name TEXT NOT NULL,context TEXT NOT NULL,revision INTEGER NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL) STRICT;
    CREATE TABLE artifacts(org_id TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,officer_id TEXT NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL,revision INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('draft','principal-approved','rejected')),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(org_id,id)) STRICT;
    CREATE TABLE decision_events(org_id TEXT NOT NULL,artifact_id TEXT NOT NULL,revision INTEGER NOT NULL,action TEXT NOT NULL CHECK(action IN ('principal-approved','rejected')),at TEXT NOT NULL,PRIMARY KEY(org_id,artifact_id,revision),FOREIGN KEY(org_id,artifact_id) REFERENCES artifacts(org_id,id)) STRICT;
    PRAGMA user_version=1;`));
   else if(![1,2,3,4,5,6,7,8].includes(version))bad('Unsupported workspace schema',500);
   if(version<2)this.tx(()=>this.db.exec(`
    ALTER TABLE artifacts ADD COLUMN context_revision INTEGER;
    ALTER TABLE artifacts ADD COLUMN source_refs TEXT NOT NULL DEFAULT '[]';
    CREATE TABLE knowledge_documents(org_id TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,revision INTEGER NOT NULL,active INTEGER NOT NULL CHECK(active IN (0,1)),PRIMARY KEY(org_id,id)) STRICT;
    PRAGMA user_version=2;`));
   if(version<3)this.tx(()=>this.db.exec(`
    CREATE TABLE document_revisions(org_id TEXT NOT NULL,artifact_id TEXT NOT NULL,revision INTEGER NOT NULL,payload TEXT NOT NULL,editor TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,artifact_id,revision),FOREIGN KEY(org_id,artifact_id) REFERENCES artifacts(org_id,id)) STRICT;
    CREATE TABLE decision_supersessions(org_id TEXT NOT NULL,prior_id TEXT NOT NULL,replacement_id TEXT NOT NULL,prior_revision INTEGER NOT NULL,replacement_revision INTEGER NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,prior_id),FOREIGN KEY(org_id,prior_id) REFERENCES artifacts(org_id,id),FOREIGN KEY(org_id,replacement_id) REFERENCES artifacts(org_id,id),CHECK(prior_id<>replacement_id)) STRICT;
    PRAGMA user_version=3;`));
   if(version<4)this.tx(()=>this.db.exec(`
    CREATE TABLE meeting_sessions(org_id TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,context_revision INTEGER NOT NULL,turn_count INTEGER NOT NULL,history TEXT NOT NULL,source_refs TEXT NOT NULL,PRIMARY KEY(org_id,id)) STRICT;
    CREATE TABLE meeting_turns(org_id TEXT NOT NULL,meeting_id TEXT NOT NULL,ordinal INTEGER NOT NULL,payload TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,meeting_id,ordinal),FOREIGN KEY(org_id,meeting_id) REFERENCES meeting_sessions(org_id,id)) STRICT;
    ALTER TABLE artifacts ADD COLUMN meeting_id TEXT;
    ALTER TABLE artifacts ADD COLUMN turn_ordinal INTEGER;
    PRAGMA user_version=4;`));
   if(version<5)this.tx(()=>this.db.exec(`
    CREATE TABLE evidence_requirements(org_id TEXT NOT NULL,id TEXT NOT NULL,meeting_id TEXT NOT NULL,turn_ordinal INTEGER NOT NULL,officer_id TEXT NOT NULL,context_revision INTEGER NOT NULL,request TEXT NOT NULL,skill_pin TEXT,origin_refs TEXT NOT NULL,revision INTEGER NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(org_id,id),FOREIGN KEY(org_id,meeting_id,turn_ordinal) REFERENCES meeting_turns(org_id,meeting_id,ordinal)) STRICT;
    CREATE TABLE evidence_dispositions(org_id TEXT NOT NULL,requirement_id TEXT NOT NULL,revision INTEGER NOT NULL,action TEXT NOT NULL CHECK(action IN ('accepted','dismissed','reopened')),context_revision INTEGER NOT NULL,note TEXT NOT NULL,source_refs TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,requirement_id,revision),FOREIGN KEY(org_id,requirement_id) REFERENCES evidence_requirements(org_id,id)) STRICT;
    PRAGMA user_version=5;`));
   if(version<6)this.tx(()=>this.db.exec(`
    CREATE TABLE knowledge_revisions(org_id TEXT NOT NULL,source_id TEXT NOT NULL,revision INTEGER NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,source_id,revision),FOREIGN KEY(org_id,source_id) REFERENCES knowledge_documents(org_id,id)) STRICT;
    PRAGMA user_version=6;`));
   if(version<7)this.tx(()=>this.db.exec(SCENARIO_SCHEMA_V7));
   if(version<8)this.tx(()=>this.db.exec(`
    CREATE TABLE decision_followups(org_id TEXT NOT NULL,artifact_id TEXT NOT NULL,artifact_revision INTEGER NOT NULL,
     revision INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('scheduled','completed','cancelled')),
     due TEXT NOT NULL,note TEXT NOT NULL,at TEXT NOT NULL,PRIMARY KEY(org_id,artifact_id,revision),
     FOREIGN KEY(org_id,artifact_id) REFERENCES artifacts(org_id,id)) STRICT;
    PRAGMA user_version=8;`));
   this.scenarios=new ScenarioRecords(this,bad);
  }catch(e){this.db.close();throw e}
 }
 tx(fn){this.db.exec('BEGIN IMMEDIATE');try{const v=fn();this.db.exec('COMMIT');return v}catch(e){this.db.exec('ROLLBACK');throw e}}
 close(){this.db.close()}
 org(orgId){const row=this.db.prepare('SELECT id,name,context,revision FROM organizations WHERE id=?').get(id(orgId));if(!row)bad('Workspace not found',404);return {...row}}
 assertRevision(orgId,revision){const o=this.org(orgId);if(o.revision!==rev(revision))bad('Workspace changed; reopen before continuing',409);return o}
 list(){return this.db.prepare('SELECT id,name,revision FROM organizations ORDER BY name,id').all().map(x=>({...x}))}
 open(orgId){
  const organization=this.org(orgId);
  const supersessions=this.db.prepare('SELECT prior_id AS priorId,replacement_id AS replacementId,prior_revision AS priorRevision,replacement_revision AS replacementRevision,at FROM decision_supersessions WHERE org_id=? ORDER BY at,prior_id').all(organization.id).map(x=>({...x}));
  const byPrior=new Map(supersessions.map(x=>[x.priorId,x]));
  const artifacts=this.db.prepare('SELECT * FROM artifacts WHERE org_id=? ORDER BY created_at,id').all(organization.id).map(row=>({...JSON.parse(row.payload),organizationId:row.org_id,artifactId:row.id,officerId:row.officer_id,revision:row.revision,status:byPrior.has(row.id)?'superseded':row.status,supersededBy:byPrior.get(row.id)?.replacementId??null,editedBy:(row.kind==='document'||row.kind==='decision')&&(row.revision-(row.kind==='decision'&&row.status!=='draft'?1:0))>1?'principal':null,createdAt:row.created_at,updatedAt:row.updated_at,contextRevision:row.context_revision,sourceRefs:JSON.parse(row.source_refs),meetingId:row.meeting_id,turnOrdinal:row.turn_ordinal,approvalBlocked:row.kind==='decision'&&row.status==='draft'&&(row.context_revision!==organization.revision||!this.refsCurrent(organization.id,JSON.parse(row.source_refs))||!this.reassessmentCurrent(organization.id,row.meeting_id,row.turn_ordinal))}));
  const decisions=this.db.prepare('SELECT artifact_id AS artifactId,revision,action,at FROM decision_events WHERE org_id=? ORDER BY at,artifact_id,revision').all(organization.id).map(x=>({...x}));
  const knowledge=this.db.prepare('SELECT id,title,body,revision,active FROM knowledge_documents WHERE org_id=? ORDER BY title,id').all(organization.id).map(x=>({...x}));
  return {organization,artifacts,followUps:this.followUps(organization.id),decisions,knowledge,supersessions,evidenceRequirements:this.evidenceRegister(organization.id)};
 }
 create(name,context){name=str(name,100);context=str(context,12000,true);const orgId=randomUUID(),now=new Date().toISOString();this.db.prepare('INSERT INTO organizations VALUES(?,?,?,1,?,?)').run(orgId,name,context,now,now);return this.open(orgId)}
 update(orgId,revision,name,context){name=str(name,100);context=str(context,12000,true);return this.tx(()=>{const o=this.assertRevision(orgId,revision);this.db.prepare('UPDATE organizations SET name=?,context=?,revision=revision+1,updated_at=? WHERE id=?').run(name,context,new Date().toISOString(),o.id);return this.open(o.id)})}
 addKnowledge(orgId,revision,title,body){
  title=str(title,160);body=str(body,6000);
  return this.tx(()=>{const o=this.assertRevision(orgId,revision);if(this.db.prepare('SELECT count(*) AS n FROM knowledge_documents WHERE org_id=?').get(o.id).n>=1000)bad('Knowledge inventory limit reached',409);
   this.db.prepare('INSERT INTO knowledge_documents VALUES(?,?,?,?,1,1)').run(o.id,randomUUID(),title,body);return this.open(o.id)});
 }
 reviseKnowledge(orgId,contextRevision,sourceId,revision,title,body){
  id(sourceId);rev(revision);title=str(title,160);body=str(body,6000);
  return this.tx(()=>{const o=this.assertRevision(orgId,contextRevision),row=this.db.prepare('SELECT * FROM knowledge_documents WHERE org_id=? AND id=? AND revision=? AND active=1').get(o.id,sourceId,revision);
   if(!row)bad('Knowledge record missing or changed',409);
   if(row.title===title&&row.body===body)bad('Knowledge revision has no changes',409);
   if(this.db.prepare('SELECT count(*) AS n FROM knowledge_revisions WHERE org_id=? AND source_id=?').get(o.id,sourceId).n>=100)bad('Knowledge revision limit reached; retain this source and add a new one',409);
   this.db.prepare('INSERT INTO knowledge_revisions VALUES(?,?,?,?,?,?)').run(o.id,sourceId,revision,row.title,row.body,new Date().toISOString());
   this.db.prepare('UPDATE knowledge_documents SET title=?,body=?,revision=revision+1 WHERE org_id=? AND id=?').run(title,body,o.id,sourceId);
   return this.open(o.id);
  });
 }
 knowledgeHistory(orgId,sourceId){
  const o=this.org(orgId);id(sourceId);
  const row=this.db.prepare('SELECT title,body,revision,active FROM knowledge_documents WHERE org_id=? AND id=?').get(o.id,sourceId);
  if(!row)bad('Knowledge source not found',404);
  const versions=this.db.prepare('SELECT revision,title,body,at AS archivedAt FROM knowledge_revisions WHERE org_id=? AND source_id=? ORDER BY revision').all(o.id,sourceId).map(x=>({...x,active:false}));
  // Revocation advances the lineage revision but retains the last content. Do not fabricate an edit.
  versions.push({revision:row.revision,title:row.title,body:row.body,archivedAt:null,active:!!row.active,...(!row.active?{revoked:true,contentRevision:row.revision-1}:{})});
  return {sourceId,versions};
 }
 revokeKnowledge(orgId,sourceId,revision){
  id(sourceId);rev(revision);
  return this.tx(()=>{const o=this.org(orgId),r=this.db.prepare('UPDATE knowledge_documents SET active=0,revision=revision+1 WHERE org_id=? AND id=? AND revision=? AND active=1').run(o.id,sourceId,revision);
   if(r.changes!==1)bad('Knowledge record missing or changed',409);return this.open(o.id)});
 }
 refsCurrent(orgId,refs,ancestors=new Set(),depth=0,budget={remaining:256}){
  if(!Array.isArray(refs)||refs.length>64||depth>32)return false;
  return refs.every(ref=>{
   if(--budget.remaining<0||!ref||!uuid.test(ref.sourceId??'')||!Number.isSafeInteger(ref.revision))return false;
   if(ref.kind==='document')return this.db.prepare('SELECT revision FROM knowledge_documents WHERE org_id=? AND id=? AND active=1').get(orgId,ref.sourceId)?.revision===ref.revision;
   if(ref.kind!=='decision'||ancestors.has(ref.sourceId))return false;
   const row=this.db.prepare("SELECT revision,context_revision,source_refs,meeting_id,turn_ordinal FROM artifacts WHERE org_id=? AND id=? AND kind='decision' AND status='principal-approved' AND NOT EXISTS(SELECT 1 FROM decision_supersessions s WHERE s.org_id=artifacts.org_id AND s.prior_id=artifacts.id)").get(orgId,ref.sourceId);
   return !!row&&row.revision===ref.revision&&row.context_revision!==null&&this.decisionEvidenceCurrent(orgId,row.meeting_id,row.turn_ordinal)&&this.refsCurrent(orgId,JSON.parse(row.source_refs),new Set([...ancestors,ref.sourceId]),depth+1,budget);
  });
 }
 retrieve(orgId,revision,query,options){
  const o=this.assertRevision(orgId,revision);query=str(query,8000);
  const docs=this.db.prepare('SELECT id,title,body,revision FROM knowledge_documents WHERE org_id=? AND active=1 ORDER BY id').all(o.id).map(r=>({kind:'document',sourceId:r.id,title:r.title,body:r.body,revision:r.revision,evidenceStatus:'principal-supplied-unverified'}));
  const decisions=this.db.prepare("SELECT id,payload,revision,context_revision,source_refs,meeting_id,turn_ordinal FROM artifacts WHERE org_id=? AND kind='decision' AND status='principal-approved' AND NOT EXISTS(SELECT 1 FROM decision_supersessions s WHERE s.org_id=artifacts.org_id AND s.prior_id=artifacts.id) ORDER BY id").all(o.id).filter(r=>r.context_revision!==null&&this.decisionEvidenceCurrent(o.id,r.meeting_id,r.turn_ordinal)&&this.refsCurrent(o.id,JSON.parse(r.source_refs),new Set([r.id]))).map(r=>{const p=JSON.parse(r.payload);return {kind:'decision',sourceId:r.id,title:p.title,body:p.body,revision:r.revision,contextRevision:r.context_revision,historicalContext:r.context_revision!==o.revision,evidenceStatus:'historical-principal-decision-not-verified-fact'}});
  return selectKnowledge([...docs,...decisions],query,options);
 }
 // Exact principal-selected document, not relevance-ranked retrieval.
 retrievePinned(orgId,revision,ref){
  const o=this.assertRevision(orgId,revision);keys(ref,['kind','sourceId','revision']);
  if(ref.kind!=='document')bad('Pinned knowledge requires an active local document');
  id(ref.sourceId);rev(ref.revision);
  const row=this.db.prepare('SELECT id,title,body,revision FROM knowledge_documents WHERE org_id=? AND id=? AND revision=? AND active=1').get(o.id,ref.sourceId,ref.revision);
  if(!row)bad('Pinned knowledge missing, revoked or changed; review the source',409);
  const record={kind:'document',sourceId:row.id,title:row.title,body:row.body,revision:row.revision,evidenceStatus:'principal-supplied-unverified'};
  if(JSON.stringify(record).length>12000)bad('Pinned document exceeds initial context budget',409);
  return {algorithm:'pinned-v1',records:[record],matched:1,omitted:0};
 }
 // The browser supplies a cursor, never authoritative prior messages.
 meetingContext(orgId,revision,meetingId,expectedTurn){
  const o=this.assertRevision(orgId,revision);
  if(meetingId===null&&expectedTurn===0)return {meetingId:randomUUID(),expectedTurn:0,history:[],refs:[]};
  id(meetingId);
  if(!Number.isSafeInteger(expectedTurn)||expectedTurn<1)bad('Invalid meeting cursor');
  const row=this.db.prepare('SELECT * FROM meeting_sessions WHERE org_id=? AND id=?').get(o.id,meetingId);
  if(!row||row.turn_count!==expectedTurn||row.context_revision!==o.revision)bad('Meeting changed or missing; start a new meeting',409);
  const refs=JSON.parse(row.source_refs),history=JSON.parse(row.history);
  if(!this.turnEvidenceCurrent(o.id,meetingId,expectedTurn))bad('Meeting evidence changed; start a new meeting',409);
  if(!this.refsCurrent(o.id,refs))bad('Meeting knowledge changed; start a new meeting',409);
  if(history.length>16)bad('Meeting context limit reached; start a new meeting',409);
  return {meetingId,expectedTurn,history,refs};
 }
 mergeRefs(prior,records){
  const refs=[...new Map([...prior,...knowledgeRefs(records)].map(r=>[r.kind+':'+r.sourceId+':'+r.revision,r])).values()];
  if(refs.length>64)bad('Meeting source limit reached; start a new meeting',409);return refs;
 }
 committedSubmission(orgId,submissionId){
  const o=this.org(orgId);id(submissionId);
  const row=this.db.prepare("SELECT meeting_id,ordinal FROM meeting_turns WHERE org_id=? AND json_extract(payload,'$.submissionId')=? LIMIT 1").get(o.id,submissionId);
  return row?{meetingId:row.meeting_id,turn:row.ordinal}:null;
 }
 save(orgId,revision,items,officers,records=[],turn=null){
  if(!Array.isArray(items)||items.length>15)bad('Invalid artifact batch');
  if(!Array.isArray(records)||records.length>(turn?.result?.knowledge?.broker?.algorithm==='skill-broker-v1'?12:4))bad('Invalid source selection');
  const preliminaryRefs=this.mergeRefs(turn?.context.refs??[],records);
  const prepared=items.map(item=>{
   const {artifactId,officerId,revision:ar,status,...proposal}=item;
   if(!officers.has(officerId)||ar!==1||status!=='draft')bad('Invalid draft attribution');
   return {artifactId:id(artifactId),officerId,proposal:validateArtifacts([proposal])[0]};
  });
  return this.tx(()=>{const o=this.assertRevision(orgId,revision),now=new Date().toISOString();
   const submission=turn?.result?.submissionId;if(submission!==undefined&&this.committedSubmission(o.id,submission))bad('Submission already committed',409);
   let c=turn?.context??null;
   if(c){if(c.expectedTurn===0){id(c.meetingId);if(c.history.length||c.refs.length)bad('New meeting has prior context',409);this.db.prepare('INSERT INTO meeting_sessions VALUES(?,?,?,0,?,?)').run(o.id,c.meetingId,o.revision,'[]','[]')}else{const actual=this.meetingContext(o.id,o.revision,c.meetingId,c.expectedTurn);if(JSON.stringify(actual.history)!==JSON.stringify(c.history)||JSON.stringify(actual.refs)!==JSON.stringify(c.refs))bad('Meeting context changed',409);c=actual}}
   const refs=c?this.mergeRefs(c.refs,records):preliminaryRefs;
   if(!this.refsCurrent(o.id,refs))bad('Knowledge changed; regenerate drafts',409);
   if(turn?.result?.reassessment){const r=turn.result.reassessment,current=this.reassessment(o.id,o.revision,{id:r.id,revision:r.revision},r.officerId).requirement;if(JSON.stringify(current)!==JSON.stringify(r))bad('Reassessment requirement changed',409);if(!r.sourceRefs.every(ref=>records.some(x=>x.kind===ref.kind&&x.sourceId===ref.sourceId&&x.revision===ref.revision)))bad('Reassessment support not included in current packet',409);if(r.request.priority==='required'&&r.status!=='principal-accepted'&&prepared.some(a=>a.proposal.type==='decision'))bad('Unresolved selected evidence requirement',409);}
   const insert=this.db.prepare("INSERT INTO artifacts(org_id,id,officer_id,kind,payload,revision,status,created_at,updated_at,context_revision,source_refs,meeting_id,turn_ordinal) VALUES(?,?,?,?,?,1,'draft',?,?,?,?,?,?)");
   for(const a of prepared)insert.run(o.id,a.artifactId,a.officerId,a.proposal.type,JSON.stringify(a.proposal),now,now,o.revision,JSON.stringify(refs),turn?.context.meetingId??null,turn?turn.context.expectedTurn+1:null);
   if(turn){const ordinal=c.expectedTurn+1,history=[...c.history,{kind:'user',text:turn.message},...turn.result.results.map(x=>({kind:'officer',agentId:x.id,text:x.text}))];
    const payload={submissionId:turn.result.submissionId,reassessment:turn.result.reassessment,officerInference:turn.result.officerInference,inferenceDestinations:turn.result.inferenceDestinations,message:turn.message,results:turn.result.results,errors:turn.result.errors,receipts:turn.result.receipts,knowledge:turn.result.knowledge,plan:turn.result.plan,routing:turn.result.routing,calls:turn.result.calls,sourceRefs:refs,contextRevision:o.revision};
    this.db.prepare('INSERT INTO meeting_turns VALUES(?,?,?,?,?)').run(o.id,c.meetingId,ordinal,JSON.stringify(payload),now);
    this.recordRequirements(o,c.meetingId,ordinal,turn.result.results,officers,refs,now);
    this.db.prepare('UPDATE meeting_sessions SET turn_count=?,history=?,source_refs=? WHERE org_id=? AND id=?').run(ordinal,JSON.stringify(history),JSON.stringify(refs),o.id,c.meetingId);
   }
   return prepared.map(a=>({...a.proposal,organizationId:o.id,artifactId:a.artifactId,officerId:a.officerId,revision:1,status:'draft',createdAt:now,updatedAt:now,contextRevision:o.revision,sourceRefs:refs,meetingId:turn?.context.meetingId??null,turnOrdinal:turn?turn.context.expectedTurn+1:null,approvalBlocked:a.proposal.type==='decision'&&!this.reassessmentCurrent(o.id,turn?.context.meetingId??null,turn?turn.context.expectedTurn+1:null)}));
  })
 }
 decide(orgId,artifactId,revision,action){
  id(artifactId);rev(revision);if(!['principal-approved','rejected'].includes(action))bad('Invalid decision action');
  return this.tx(()=>{const o=this.org(orgId),row=this.db.prepare('SELECT kind,status,revision,context_revision,source_refs,meeting_id,turn_ordinal FROM artifacts WHERE org_id=? AND id=?').get(o.id,artifactId);
   if(!row)bad('Decision not found',404);
   if(row.kind!=='decision'||row.status!=='draft'||row.revision!==revision)bad('Decision no longer eligible; reopen workspace',409);
   if(action==='principal-approved'&&(row.context_revision!==o.revision||!this.refsCurrent(o.id,JSON.parse(row.source_refs))||!this.reassessmentCurrent(o.id,row.meeting_id,row.turn_ordinal)))bad('Decision context, knowledge or evidence requirement is stale or unknown; regenerate before approval',409);
   const now=new Date().toISOString();
   this.db.prepare('UPDATE artifacts SET status=?,revision=revision+1,updated_at=? WHERE org_id=? AND id=?').run(action,now,o.id,artifactId);
   this.db.prepare('INSERT INTO decision_events VALUES(?,?,?,?,?)').run(o.id,artifactId,revision+1,action,now);return this.open(o.id);
  })
 }
 editDocument(orgId,artifactId,revision,title,body){return this.editTextArtifact('document',orgId,artifactId,revision,title,body)}
 editDecision(orgId,artifactId,revision,title,body){return this.editTextArtifact('decision',orgId,artifactId,revision,title,body)}
 editTextArtifact(kind,orgId,artifactId,revision,title,body){
  if(!['document','decision'].includes(kind))bad('Invalid text artifact kind');
  id(artifactId);rev(revision);title=str(title,160);body=str(body,6000);
  return this.tx(()=>{const o=this.org(orgId),row=this.db.prepare('SELECT * FROM artifacts WHERE org_id=? AND id=?').get(o.id,artifactId);
   const label=kind==='document'?'Document':'Decision';
   if(!row)bad(label+' not found',404);
   if(row.kind!==kind||row.status!=='draft'||row.revision!==revision)bad(label+' changed or is not editable',409);
   if(kind==='decision'&&(row.context_revision!==o.revision||!this.refsCurrent(o.id,JSON.parse(row.source_refs))||!this.reassessmentCurrent(o.id,row.meeting_id,row.turn_ordinal)))bad('Decision context, knowledge or evidence requirement is stale; regenerate before editing',409);
   const original=JSON.parse(row.payload);
   // Human edits are not attributed to the officer and cannot inherit a verified evidence label.
   const next=validateArtifacts([{...original,title,body,evidenceStatus:'unverified'}])[0],now=new Date().toISOString();
   const archive=this.db.prepare('INSERT INTO document_revisions VALUES(?,?,?,?,?,?)');
   archive.run(o.id,artifactId,revision,row.payload,revision===1?'officer':'principal',row.updated_at);
   this.db.prepare('UPDATE artifacts SET payload=?,revision=revision+1,updated_at=? WHERE org_id=? AND id=?').run(JSON.stringify(next),now,o.id,artifactId);
   return this.open(o.id);
  });
 }
 documentHistory(orgId,artifactId){return this.textArtifactHistory('document',orgId,artifactId)}
 decisionHistory(orgId,artifactId){return this.textArtifactHistory('decision',orgId,artifactId)}
 textArtifactHistory(kind,orgId,artifactId){
  if(!['document','decision'].includes(kind))bad('Invalid text artifact kind');
  const o=this.org(orgId);id(artifactId);
  const row=this.db.prepare('SELECT * FROM artifacts WHERE org_id=? AND id=? AND kind=?').get(o.id,artifactId,kind);
  if(!row)bad((kind==='document'?'Document':'Decision')+' not found',404);
  const versions=this.db.prepare('SELECT revision,payload,editor,at FROM document_revisions WHERE org_id=? AND artifact_id=? ORDER BY revision').all(o.id,artifactId).map(x=>({revision:x.revision,document:JSON.parse(x.payload),editor:x.editor,at:x.at}));
  const closed=kind==='decision'&&row.status!=='draft',contentRevision=row.revision-(closed?1:0);
  versions.push({revision:contentRevision,document:JSON.parse(row.payload),editor:contentRevision===1?'officer':'principal',at:row.updated_at,...(closed?{recordStatus:row.status,timestampKind:'disposition'}:{})});
  return {artifactId,versions};
 }
 supersede(orgId,priorId,priorRevision,replacementId,replacementRevision){
  id(priorId);id(replacementId);rev(priorRevision);rev(replacementRevision);if(priorId===replacementId)bad('Replacement must differ');
  return this.tx(()=>{const o=this.org(orgId),get=this.db.prepare("SELECT * FROM artifacts WHERE org_id=? AND id=? AND kind='decision' AND status='principal-approved' AND NOT EXISTS(SELECT 1 FROM decision_supersessions s WHERE s.org_id=artifacts.org_id AND s.prior_id=artifacts.id)");
   const prior=get.get(o.id,priorId),replacement=get.get(o.id,replacementId);
   if(!prior||!replacement||prior.revision!==priorRevision||replacement.revision!==replacementRevision)bad('Decision missing, superseded or changed',409);
   if(!this.reassessmentCurrent(o.id,replacement.meeting_id,replacement.turn_ordinal))bad('Replacement evidence requirement is stale; reassess before replacing',409);
   if(replacement.context_revision!==o.revision||!this.refsCurrent(o.id,JSON.parse(replacement.source_refs)))bad('Replacement context or knowledge is stale',409);
   this.db.prepare('INSERT INTO decision_supersessions VALUES(?,?,?,?,?,?)').run(o.id,priorId,replacementId,priorRevision,replacementRevision,new Date().toISOString());
   // A replacement cannot depend on the decision it has just invalidated.
   if(!this.refsCurrent(o.id,JSON.parse(replacement.source_refs)))bad('Replacement depends on superseded decision; regenerate independently',409);
   return this.open(o.id);
  });
 }
 listMeetings(orgId){
  const o=this.org(orgId);
  return {meetings:this.db.prepare('SELECT m.id,m.context_revision AS contextRevision,m.turn_count AS turns,t.at AS updatedAt FROM meeting_sessions m JOIN meeting_turns t ON t.org_id=m.org_id AND t.meeting_id=m.id AND t.ordinal=m.turn_count WHERE m.org_id=? ORDER BY t.at DESC,m.id LIMIT 100').all(o.id).map(x=>({...x}))};
 }
 meetingHistory(orgId,meetingId){
  const o=this.org(orgId);id(meetingId);
  if(!this.db.prepare('SELECT id FROM meeting_sessions WHERE org_id=? AND id=?').get(o.id,meetingId))bad('Meeting not found',404);
  return {meetingId,turns:this.db.prepare('SELECT ordinal,payload,at FROM meeting_turns WHERE org_id=? AND meeting_id=? ORDER BY ordinal').all(o.id,meetingId).map(x=>({ordinal:x.ordinal,at:x.at,...JSON.parse(x.payload)}))};
 }
 deletionPreview(orgId){
  return this.tx(()=>{const organization=this.org(orgId);return {organization:{id:organization.id,name:organization.name,revision:organization.revision},...scopeSnapshot(this.db,organization.id)}});
 }
 deleteWorkspace(orgId,revision,confirmation,digest){
  if(confirmation!==orgId||typeof digest!=='string'||!/^[0-9a-f]{64}$/.test(digest))bad('Exact organization ID and preview digest required');
  return this.tx(()=>{const o=this.assertRevision(orgId,revision),snapshot=scopeSnapshot(this.db,o.id);
   if(snapshot.digest!==digest)bad('Workspace changed since deletion preview; review again',409);
   removeScope(this.db,o.id);return {deleted:true,organizationId:o.id,counts:snapshot.counts};
  });
 }
 recordRequirements(o,meetingId,ordinal,results,officers,refs,now){
  const insert=this.db.prepare('INSERT INTO evidence_requirements VALUES(?,?,?,?,?,?,?,?,?,1,?)');
  let count=this.db.prepare('SELECT count(*) AS n FROM evidence_requirements WHERE org_id=?').get(o.id).n;
  for(const result of results){
   const requests=result.receipt?.evidenceRequests??[];
   if(!Array.isArray(requests)||requests.length>18||!officers.has(result.id))bad('Invalid evidence requirement origin');
   const skills=result.receipt?.skills??[];
   const seen=new Set();
   for(const item of requests){
    let request;try{request=validateEvidenceRequests([item],skills)[0]}catch{bad('Invalid persisted evidence requirement')}
    const signature=JSON.stringify([request.skillId,request.need.toLowerCase(),request.source]);if(seen.has(signature))continue;seen.add(signature);
    const pin=request.skillId===null?null:skills.find(x=>x.id===request.skillId);
    if(pin&&(!pin.version||!/^[0-9a-f]{40}$/.test(pin.sourceTree??'')))bad('Invalid evidence skill pin');
    if(++count>5000)bad('Evidence register limit reached; export and review workspace lifecycle',409);
    insert.run(o.id,randomUUID(),meetingId,ordinal,result.id,o.revision,JSON.stringify(request),pin?JSON.stringify({id:pin.id,version:pin.version,sourceTree:pin.sourceTree}):null,JSON.stringify(refs),now);
   }
  }
 }
 evidenceRegister(orgId,requirementId=null){
  const o=this.org(orgId),specific=requirementId!==null,args=specific?[o.id,id(requirementId)]:[o.id];
  const rows=this.db.prepare('SELECT * FROM evidence_requirements WHERE org_id=?'+(specific?' AND id=?':'')+' ORDER BY created_at,id').all(...args);
  const events=this.db.prepare('SELECT * FROM evidence_dispositions WHERE org_id=?'+(specific?' AND requirement_id=?':'')+' ORDER BY requirement_id,revision').all(...args),byId=new Map();
  for(const e of events){const list=byId.get(e.requirement_id)??[];list.push({revision:e.revision,action:e.action,contextRevision:e.context_revision,note:e.note,sourceRefs:JSON.parse(e.source_refs),at:e.at});byId.set(e.requirement_id,list)}
  return rows.map(r=>{
   const history=byId.get(r.id)??[],last=history.at(-1),originRefs=JSON.parse(r.origin_refs);
   const dispositionCurrent=last&&last.contextRevision===o.revision&&this.refsCurrent(o.id,last.sourceRefs);
   const status=!last||last.action==='reopened'?'pending':!dispositionCurrent?'review-required':last.action==='accepted'?'principal-accepted':'dismissed';
   return {id:r.id,organizationId:o.id,meetingId:r.meeting_id,turnOrdinal:r.turn_ordinal,officerId:r.officer_id,contextRevision:r.context_revision,request:JSON.parse(r.request),skillPin:r.skill_pin?JSON.parse(r.skill_pin):null,originRefs,originCurrent:r.context_revision===o.revision&&this.refsCurrent(o.id,originRefs),revision:r.revision,createdAt:r.created_at,status,history};
  });
 }
 reassessment(orgId,contextRevision,selection,officerId){
  keys(selection,['id','revision']);id(selection.id);rev(selection.revision);
  const o=this.assertRevision(orgId,contextRevision),r=this.evidenceRegister(o.id,selection.id)[0];
  if(!r||r.revision!==selection.revision||r.officerId!==officerId)bad('Reassessment requirement missing, changed or assigned to another officer',409);
  const accepted=r.status==='principal-accepted',last=r.history.at(-1),refs=accepted?last.sourceRefs:[];
  const records=refs.map(ref=>{
   const row=this.db.prepare('SELECT id,title,body,revision FROM knowledge_documents WHERE org_id=? AND id=? AND revision=? AND active=1').get(o.id,ref.sourceId,ref.revision);
   if(!row)bad('Reassessment support changed',409);
   return {kind:'document',sourceId:row.id,title:row.title,body:row.body,revision:row.revision,evidenceStatus:'principal-supplied-unverified'};
  });
  const requirement={id:r.id,revision:r.revision,officerId:r.officerId,meetingId:r.meetingId,turnOrdinal:r.turnOrdinal,request:r.request,skillPin:r.skillPin,status:r.status,originContextRevision:r.contextRevision,contextRevision:o.revision,disposition:accepted?last.note:null,sourceRefs:refs};
  return {requirement,records};
 }
 // Every later turn inherits prior advice. Compare disposition revisions directly
 // so checking a decision never recursively rebuilds the evidence register.
 turnEvidenceCurrent(orgId,meetingId,ordinal){
  if(meetingId==null&&ordinal==null)return true;
  if(!meetingId||!Number.isSafeInteger(ordinal)||ordinal<1)return false;
  const check=this.db.prepare(`
   SELECT count(*) AS turns, count(CASE WHEN json_type(t.payload,'$.reassessment')='object'
     AND r.id IS NULL THEN 1 END) AS stale
   FROM meeting_turns t LEFT JOIN evidence_requirements r
     ON r.org_id=t.org_id AND r.id=json_extract(t.payload,'$.reassessment.id')
     AND r.revision=json_extract(t.payload,'$.reassessment.revision')
   WHERE t.org_id=? AND t.meeting_id=? AND t.ordinal<=?`).get(orgId,meetingId,ordinal);
  return check.turns===ordinal&&check.stale===0;
 }
 decisionEvidenceCurrent(orgId,meetingId,ordinal){
  if(!this.turnEvidenceCurrent(orgId,meetingId,ordinal))return false;
  if(meetingId==null)return true;
  // Legacy turns could persist a peer decision despite a required gap.
  // Accepting evidence later calls for a new assessment of the decision.
  const blocked=this.db.prepare(`SELECT 1 FROM meeting_turns t
   WHERE t.org_id=? AND t.meeting_id=? AND t.ordinal=? AND (
    EXISTS (SELECT 1 FROM evidence_requirements r WHERE r.org_id=t.org_id AND r.meeting_id=t.meeting_id
     AND r.turn_ordinal=t.ordinal AND json_extract(r.request,'$.priority')='required')
    OR (json_array_length(t.payload,'$.errors')>0 AND (
     EXISTS (SELECT 1 FROM json_each(t.payload,'$.receipts') WHERE json_extract(value,'$.phase')='synthesis')
     OR EXISTS (SELECT 1 FROM json_each(t.payload,'$.errors') WHERE json_extract(value,'$.phase')='synthesis')
    ))
   )`).get(orgId,meetingId,ordinal);
  if(blocked)return false;
  // Saved turns inherit earlier required gaps. A later disposition alone cannot
  // repair a draft: the accepted revision must have been explicitly reassessed
  // in this meeting before or on the decision's own turn. Reopening or changing
  // that revision invalidates inherited advice through turnEvidenceCurrent.
  const inherited=this.db.prepare(`SELECT 1 FROM evidence_requirements r
   WHERE r.org_id=? AND r.meeting_id=? AND r.turn_ordinal<?
    AND json_extract(r.request,'$.priority')='required'
    AND NOT EXISTS (
     SELECT 1 FROM meeting_turns t WHERE t.org_id=r.org_id AND t.meeting_id=r.meeting_id
      AND t.ordinal>r.turn_ordinal AND t.ordinal<=?
      AND json_extract(t.payload,'$.reassessment.id')=r.id
      AND json_extract(t.payload,'$.reassessment.revision')=r.revision
      AND json_extract(t.payload,'$.reassessment.status')='principal-accepted'
      AND json_array_length(t.payload,'$.errors')=0
      AND EXISTS (SELECT 1 FROM json_each(t.payload,'$.results') v
       WHERE json_extract(v.value,'$.id')=r.officer_id)
    ) LIMIT 1`).get(orgId,meetingId,ordinal,ordinal);
  return !inherited;
 }
 reassessmentCurrent(orgId,meetingId,ordinal){
  if(!this.decisionEvidenceCurrent(orgId,meetingId,ordinal))return false;
  if(!meetingId||!ordinal)return true;
  const row=this.db.prepare('SELECT payload FROM meeting_turns WHERE org_id=? AND meeting_id=? AND ordinal=?').get(orgId,meetingId,ordinal);
  if(!row)return false;const previous=JSON.parse(row.payload).reassessment;if(!previous)return true;
  try{const {requirement}=this.reassessment(orgId,previous.contextRevision,{id:previous.id,revision:previous.revision},previous.officerId);return requirement.status===previous.status&&(requirement.request.priority!=='required'||requirement.status==='principal-accepted')}catch{return false}
 }
 disposeEvidence(orgId,requirementId,revision,contextRevision,action,note,sourceRefs){
  id(requirementId);rev(revision);note=str(note,1000);
  if(!['accepted','dismissed','reopened'].includes(action)||!Array.isArray(sourceRefs)||sourceRefs.length>4)bad('Invalid evidence disposition');
  if(action==='accepted'&&!sourceRefs.length||action!=='accepted'&&sourceRefs.length)bad('Acceptance requires source revisions; dismissal or reopening requires rationale only');
  const seen=new Set();
  for(const ref of sourceRefs){keys(ref,['kind','sourceId','revision']);if(ref.kind!=='document')bad('Acceptance requires principal-supplied documents');id(ref.sourceId);rev(ref.revision);if(seen.has(ref.sourceId))bad('Duplicate evidence source');seen.add(ref.sourceId)}
  return this.tx(()=>{const o=this.assertRevision(orgId,contextRevision),row=this.db.prepare('SELECT revision FROM evidence_requirements WHERE org_id=? AND id=?').get(o.id,requirementId);
   if(!row||row.revision!==revision)bad('Evidence requirement missing or changed',409);
   if(!this.refsCurrent(o.id,sourceRefs))bad('Evidence source missing, revoked or changed',409);
   const current=this.evidenceRegister(o.id,requirementId)[0];
   if(action==='reopened'&&current.status==='pending'||action!=='reopened'&&!['pending','review-required'].includes(current.status))bad('Evidence disposition requires reopening or fresh review',409);
   this.db.prepare('INSERT INTO evidence_dispositions VALUES(?,?,?,?,?,?,?,?)').run(o.id,requirementId,revision+1,action,o.revision,note,JSON.stringify(sourceRefs),new Date().toISOString());
   this.db.prepare('UPDATE evidence_requirements SET revision=revision+1 WHERE org_id=? AND id=?').run(o.id,requirementId);
   return this.open(o.id);
  });
 }
 followUps(orgId){
  return this.db.prepare(`SELECT artifact_id AS artifactId, artifact_revision AS artifactRevision,
   revision, status, due, note, at FROM decision_followups WHERE org_id=? ORDER BY artifact_id,revision`)
   .all(id(orgId)).map(row=>({...row}));
 }
 recordFollowUp(input){
  keys(input,['action','organizationId','contextRevision','artifactId','artifactRevision','expectedRevision','status','due','note']);
  const {organizationId,artifactId,artifactRevision,expectedRevision,status,due}=input;
  id(artifactId);rev(artifactRevision);
  if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)bad('Invalid follow-up revision');
  if(!['scheduled','completed','cancelled'].includes(status))bad('Invalid follow-up status');
  const note=str(input.note,500);
  if(typeof due!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(due)||due.startsWith('0000')||
     !Number.isFinite(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due)bad('Enter a valid calendar date');
  return this.tx(()=>{
   const o=this.assertRevision(organizationId,input.contextRevision);
   const item=this.db.prepare(`SELECT revision,status FROM artifacts a WHERE org_id=? AND id=? AND kind='decision'
    AND NOT EXISTS(SELECT 1 FROM decision_supersessions s WHERE s.org_id=a.org_id AND s.prior_id=a.id)`).get(o.id,artifactId);
   if(!item||item.revision!==artifactRevision||!['draft','principal-approved'].includes(item.status))
    bad('Decision changed or unavailable. Reopen the workspace.',409);
   const last=this.db.prepare('SELECT * FROM decision_followups WHERE org_id=? AND artifact_id=? ORDER BY revision DESC LIMIT 1').get(o.id,artifactId);
   if((last?.revision??0)!==expectedRevision)bad('Follow-up changed. Reopen the workspace.',409);
   if(status==='completed'&&item.status!=='principal-approved')bad('Draft reviews require a decision disposition');
   if(status!=='scheduled'&&(last?.status!=='scheduled'||last.artifact_revision!==artifactRevision||last.due!==due))
    bad('No matching open follow-up',409);
   this.db.prepare('INSERT INTO decision_followups VALUES(?,?,?,?,?,?,?,?)')
    .run(o.id,artifactId,artifactRevision,expectedRevision+1,status,due,note,new Date().toISOString());
   return {followUps:this.followUps(o.id)};
  });
 }
 command(input){
  switch(input?.action){
   case 'recordFollowUp':return this.recordFollowUp(input);
   case 'listScenarios':keys(input,['action','organizationId']);return {scenarios:this.scenarios.list(input.organizationId)};
   case 'getScenario':keys(input,['action','organizationId','scenarioId']);return this.scenarios.get(input.organizationId,input.scenarioId);
   case 'createScenario':keys(input,['action','organizationId','contextRevision','startMonth','scenario']);return this.scenarios.create(input.organizationId,input.contextRevision,input.startMonth,input.scenario);
   case 'retrospectScenario':keys(input,['action','organizationId','contextRevision','scenarioId','month','expectedRevision','actualClosingCash','unit','sourceRef','note','confirmation']);return this.scenarios.retrospect(input.organizationId,input.contextRevision,input.scenarioId,input.month,input.expectedRevision,input.actualClosingCash,input.unit,input.sourceRef,input.note,input.confirmation);
   case 'evidenceRegister':keys(input,['action','organizationId']);return {evidenceRequirements:this.evidenceRegister(input.organizationId)};
   case 'disposeEvidence':keys(input,['action','organizationId','requirementId','revision','contextRevision','disposition','note','sourceRefs']);return this.disposeEvidence(input.organizationId,input.requirementId,input.revision,input.contextRevision,input.disposition,input.note,input.sourceRefs);
   case 'deletionPreview':keys(input,['action','organizationId']);return this.deletionPreview(input.organizationId);
   case 'deleteWorkspace':keys(input,['action','organizationId','revision','confirmation','digest']);return this.deleteWorkspace(input.organizationId,input.revision,input.confirmation,input.digest);
   case 'list':keys(input,['action']);return {organizations:this.list()};
   case 'open':keys(input,['action','organizationId']);return this.open(input.organizationId);
   case 'create':keys(input,['action','name','context']);return this.create(input.name,input.context);
   case 'update':keys(input,['action','organizationId','revision','name','context']);return this.update(input.organizationId,input.revision,input.name,input.context);
   case 'addKnowledge':keys(input,['action','organizationId','revision','title','body']);return this.addKnowledge(input.organizationId,input.revision,input.title,input.body);
   case 'reviseKnowledge':keys(input,['action','organizationId','contextRevision','sourceId','revision','title','body']);return this.reviseKnowledge(input.organizationId,input.contextRevision,input.sourceId,input.revision,input.title,input.body);
   case 'knowledgeHistory':keys(input,['action','organizationId','sourceId']);return this.knowledgeHistory(input.organizationId,input.sourceId);
   case 'revokeKnowledge':keys(input,['action','organizationId','sourceId','revision']);return this.revokeKnowledge(input.organizationId,input.sourceId,input.revision);
   case 'listMeetings':keys(input,['action','organizationId']);return this.listMeetings(input.organizationId);
   case 'meetingHistory':keys(input,['action','organizationId','meetingId']);return this.meetingHistory(input.organizationId,input.meetingId);
   case 'editDocument':keys(input,['action','organizationId','artifactId','revision','title','body']);return this.editDocument(input.organizationId,input.artifactId,input.revision,input.title,input.body);
   case 'editDecision':keys(input,['action','organizationId','artifactId','revision','title','body']);return this.editDecision(input.organizationId,input.artifactId,input.revision,input.title,input.body);
   case 'decisionHistory':keys(input,['action','organizationId','artifactId']);return this.decisionHistory(input.organizationId,input.artifactId);
   case 'documentHistory':keys(input,['action','organizationId','artifactId']);return this.documentHistory(input.organizationId,input.artifactId);
   case 'supersede':keys(input,['action','organizationId','priorId','priorRevision','replacementId','replacementRevision']);return this.supersede(input.organizationId,input.priorId,input.priorRevision,input.replacementId,input.replacementRevision);
   case 'decide':keys(input,['action','organizationId','artifactId','revision','decision']);return this.decide(input.organizationId,input.artifactId,input.revision,input.decision);
   default:bad('Unknown workspace command');
  }
 }
}
