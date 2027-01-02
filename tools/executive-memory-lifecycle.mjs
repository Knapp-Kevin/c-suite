// Offline qualification only. Creates a disposable SQLite fixture, never opens
// an installed/user workspace. No transport, route, model call or runtime hook.
// The fixture store is exposed for adversarial mutation, NOT an access boundary.
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {WorkspaceStore,StoreError} from '../src/workspace-store.mjs';
import {validateArtifacts} from '../src/artifacts.mjs';
import {validateEvidenceRequests,evidenceSummary} from '../src/skill-evidence.mjs';
import {buildReviewedMemoryPool} from './institutional-memory.mjs';
import {qualifyExecutiveMemory,qualifyExecutiveMemoryRound} from './executive-memory-relevance.mjs';

const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const fail=(message,status=409)=>{throw new StoreError(message,status)};
const clone=v=>structuredClone(v);
const same=(a,b)=>hash(a)===hash(b);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));

// Existing WorkspaceStore starts BEGIN IMMEDIATE for each operation. Only this
// disposable fixture supports synchronous nesting so a check, native save and
// receipt write (or native approval) share one outer writer transaction.
class RehearsalStore extends WorkspaceStore {
 tx(fn){
  if(!this.db.isTransaction)return super.tx(fn);
  const name='q_'+randomUUID().replaceAll('-','');
  this.db.exec('SAVEPOINT '+name);
  try{const v=fn();if(v?.then)fail('Async transaction forbidden',500);this.db.exec('RELEASE '+name);return v}
  catch(e){this.db.exec('ROLLBACK TO '+name+'; RELEASE '+name);throw e}
 }
 constructor(path){
  super(path);
  this.db.exec(`CREATE TABLE IF NOT EXISTS qualification_memory_receipts(
   organization_id TEXT NOT NULL, submission_id TEXT NOT NULL, payload TEXT NOT NULL,
   sha TEXT NOT NULL, PRIMARY KEY(organization_id,submission_id)) STRICT`);
 }
}
function validatedPlan(spec){
 if(!exact(spec,['selection','expectedPoolSha256','input','model','phases','pins'])||
   !Array.isArray(spec.phases)||!Array.isArray(spec.pins)||
   !spec.input||spec.input.paid!==false||spec.input.artifactMode!==true||spec.input.evidenceMode!==true||
   !Array.isArray(spec.input.history)||spec.input.history.length!==0||
   !['direct','council'].includes(spec.input.mode)||
   spec.phases.some(p=>!exact(p,['officerId','phase','task'])||typeof p.task!=='string'||!p.task.trim()||p.task.length>8000))
  fail('Explicit reviewed fresh direct or council fixture plan required',400);
 const phases=spec.phases;
 if(spec.input.mode==='direct'&&(phases.length!==1||phases[0].phase!=='response'||phases[0].officerId!==spec.input.agentId)||
   spec.input.mode==='council'&&(phases.length<2||phases.length>5||phases.at(-1).officerId!=='alex'||phases.at(-1).phase!=='synthesis'||
   phases.slice(0,-1).some(p=>p.phase!=='response')))
  fail('Invalid reviewed phase sequence',400);
 return clone(spec);
}
function blockers(packets,results){
 const out=new Set();
 for(const p of packets){
  for(const m of p.meetings){
   if(!m.lineageCurrent)out.add('stale-historical-meeting:'+m.meetingId);
   for(const r of m.evidence)if(r.requiredAttention)out.add('unresolved-historical-requirement:'+r.id);
  }
  for(const d of p.decisions)if(d.status!=='superseded'&&(!d.contextCurrent||!d.referenceCurrent))
   out.add('stale-historical-decision:'+d.artifactId);
 }
 for(const r of results)for(const gap of r.receipt.evidenceRequests)if(gap.priority==='required')
  out.add('new-required-evidence:'+r.id+':'+gap.need);
 return [...out].sort();
}
export function createMemoryLifecycleRehearsal(library){
 const dir=mkdtempSync(join(tmpdir(),'memory-lifecycle-')),path=join(dir,'fixture.sqlite');
 let store=new RehearsalStore(path);
 const attempts=new Map();
 const get=id=>{const a=attempts.get(id);if(!a)fail('Unknown or retired attempt');return a};
 const active=a=>{if(a.state!=='active')fail('Attempt is '+a.state)};
 const fresh=spec=>{
  const p=buildReviewedMemoryPool(store,spec.selection);
  if(p.receipt.sha256!==spec.expectedPoolSha256)fail('Reviewed memory changed; new review required');
  return p;
 };
 const qualify=(a,index)=>{
  fresh(a.spec);
  const {phases,input,selection,expectedPoolSha256,model,pins}=a.spec;
  const base={store,selection,expectedPoolSha256,library,model,pins};
  if(index===phases.length-1&&input.mode==='council'){
   const peers=a.results.map(x=>({id:x.id,question:x.assignment,text:x.text,
    ...(x.receipt.evidenceRequests.length?{evidenceRequests:x.receipt.evidenceRequests}:{}),artifacts:x.artifacts}));
   const preview=qualifyExecutiveMemoryRound({...base,phases:phases.map(p=>({...p,input,peers:[]}))});
   if(preview.phases[index].receipt.sha256!==a.reviewed.preview[index].sha256)fail('Consented synthesis scope changed');
   const round=qualifyExecutiveMemoryRound({...base,phases:phases.map((p,i)=>({...p,input,peers:i===index?peers:[]}))});
   for(let i=0;i<index;i++)if(round.phases[i].receipt.sha256!==a.qualified[i].receipt.sha256)fail('Earlier phase receipt changed');
   return round.phases[index];
  }
  return qualifyExecutiveMemory({...base,...phases[index],input});
 };
 const guard=(a,fn)=>{active(a);try{return store.tx(fn)}catch(e){a.state='invalidated';a.pending=null;throw e}};
 const review=(spec)=>{
  spec=validatedPlan(spec);
  // Validate all planned officers, union and budget with no peer returns yet.
  // The actual peer payload is admitted again at synthesis, not assumed to fit.
  const attemptId=randomUUID(),a={id:attemptId,spec,results:[],qualified:[],state:'review',pending:null};
  const inspected=store.tx(()=>{
   fresh(spec);
   const base={store,selection:spec.selection,expectedPoolSha256:spec.expectedPoolSha256,library,model:spec.model,pins:spec.pins};
   if(spec.input.mode==='council')return qualifyExecutiveMemoryRound({...base,phases:spec.phases.map(p=>({...p,input:spec.input}))}).phases;
   return [qualifyExecutiveMemory({...base,...spec.phases[0],input:spec.input})];
  });
  const reviewed={attemptId,scope:'disposable-offline-only',spec,
   preview:inspected.map(q=>({officerId:q.receipt.officerId,phase:q.receipt.phase,sha256:q.receipt.sha256,ranking:q.receipt.ranking,
    remaining:q.receipt.selected.remaining}))};
  a.reviewed=reviewed;a.consentSha256=hash(reviewed);attempts.set(attemptId,a);
  return clone({...reviewed,consentSha256:a.consentSha256});
 };
 const authorize=(id,consentSha256)=>{
  const a=get(id);if(a.state!=='review'||a.consentSha256!==consentSha256)fail('Exact reviewed attempt consent required');
  try{store.tx(()=>fresh(a.spec));a.state='active'}catch(e){a.state='invalidated';throw e}
 };
 const next=id=>{
  const a=get(id);return guard(a,()=>{
   if(a.pending||a.results.length>=a.spec.phases.length)fail('No next phase available');
   const index=a.results.length,q=qualify(a,index);
   if(a.spec.phases[index].phase!=='synthesis'&&q.receipt.sha256!==a.reviewed.preview[index].sha256)fail('Consented phase changed');
   const ticket={attemptId:id,index,nonce:randomUUID(),qualificationSha256:q.receipt.sha256,officerId:q.receipt.officerId,phase:q.receipt.phase};
   a.pending={ticket,q};
   return clone({ticket,messages:q.messages,packet:q.packet,receipt:q.receipt});
  });
 };
 const accept=(id,ticket,reply)=>{
  const a=get(id);return guard(a,()=>{
   if(!a.pending||!same(a.pending.ticket,ticket))fail('Late, duplicate or foreign phase reply');
   const {index,officerId,phase}=a.pending.ticket,q=qualify(a,index);
   if(q.receipt.sha256!==ticket.qualificationSha256)fail('Phase context changed; discard reply');
   if(!exact(reply,['answer','artifacts','evidenceRequests'])||typeof reply.answer!=='string'||!reply.answer.trim()||reply.answer.length>16000)
    fail('Invalid synthetic reply',400);
   const skills=library.agents.get(officerId).skills.map(s=>({id:s.id,version:s.version,sourceTree:s.sourceTree}));
   const requests=validateEvidenceRequests(reply.evidenceRequests,skills);
   const text=evidenceSummary(reply.answer,requests);if(text.length>18000)fail('Reply exceeds history limit',400);
   const artifacts=validateArtifacts(reply.artifacts).map(p=>({...p,artifactId:randomUUID(),officerId,revision:1,status:'draft'}));
   a.qualified.push(q);
   a.results.push({id:officerId,assignment:a.spec.phases[index].task,text,artifacts,
    receipt:{officerId,phase,skills,evidenceRequests:requests,qualificationSha256:q.receipt.sha256}});
   a.pending=null;
  });
 };
 const interrupt=id=>{
  const a=get(id);if(!['active','review'].includes(a.state))return false;
  a.state='cancelled';a.pending=null;a.results=[];a.qualified=[];return true;
 };
 const commit=id=>{
  const a=get(id),result=guard(a,()=>{
   if(a.pending||a.results.length!==a.spec.phases.length)fail('Incomplete consultation cannot commit');
   fresh(a.spec);
   // Rebuild every exact phase under the write lock; recompute synthesis from
   // accepted specialists only (do not feed its own answer into its prompt).
   const savedResults=a.results;
   try{
    for(let i=0;i<a.qualified.length;i++){
     a.results=savedResults.slice(0,i);
     if(qualify(a,i).receipt.sha256!==a.qualified[i].receipt.sha256)fail('Phase changed before commit');
    }
   }finally{a.results=savedResults}
   const hold=blockers(a.qualified.map(q=>q.packet),a.results);
   const results=clone(a.results);let withheld=0;
   if(hold.length)for(const r of results){const n=r.artifacts.length;r.artifacts=r.artifacts.filter(p=>p.type!=='decision');withheld+=n-r.artifacts.length}
   if(a.spec.input.mode==='council')results.at(-1).receipt.inheritedRequiredEvidence=results.slice(0,-1).flatMap(r=>r.receipt.evidenceRequests.filter(g=>g.priority==='required').map(g=>({...g,officerId:r.id})));
   const {organizationId,organizationRevision}=a.spec.selection;
   const context=store.meetingContext(organizationId,organizationRevision,null,0);
   const nativeResult={submissionId:id,results,errors:[],receipts:results.map(r=>r.receipt),calls:results.length,
    knowledge:{algorithm:'disabled',refs:[],matched:0,omitted:0}};
   // Historical claims are not current authenticated evidence records.
   // The additional exact historical binding lives ONLY in this fixture table.
   const drafts=store.save(organizationId,organizationRevision,results.flatMap(r=>r.artifacts),library.agents,[],
    {context,message:a.spec.input.message,result:nativeResult});
   const savedTurn=store.meetingHistory(organizationId,context.meetingId).turns[0];
   const stored=store.open(organizationId).artifacts;
   const receipt={schema:'offline-memory-lifecycle-v1',organizationId,submissionId:id,meetingId:context.meetingId,turn:1,
    selection:a.spec.selection,poolSha256:a.spec.expectedPoolSha256,consentSha256:a.consentSha256,
    phases:a.qualified.map(q=>({officerId:q.receipt.officerId,phase:q.receipt.phase,sha256:q.receipt.sha256,packetSha256:q.receipt.packetSha256})),
    resultSha256:hash(nativeResult),savedTurnSha256:hash(savedTurn),drafts:drafts.map(d=>({artifactId:d.artifactId,revision:d.revision,sha256:hash(stored.find(x=>x.artifactId===d.artifactId))})),hold,withheld};
   const sha=hash(receipt);
   store.db.prepare('INSERT INTO qualification_memory_receipts VALUES(?,?,?,?)').run(organizationId,id,JSON.stringify(receipt),sha);
   return {receipt:{...receipt,sha256:sha},drafts,results};
  });
  a.state='committed';return clone(result);
 };
 const currentDraft=(orgId,submissionId,artifactId)=>{
  const row=store.db.prepare('SELECT payload,sha FROM qualification_memory_receipts WHERE organization_id=? AND submission_id=?').get(orgId,submissionId);
  if(!row)fail('No exact saved qualification receipt');
  const receipt=JSON.parse(row.payload);
  if(hash(receipt)!==row.sha||receipt.organizationId!==orgId||receipt.submissionId!==submissionId||receipt.hold.length||
   store.committedSubmission(orgId,submissionId)?.meetingId!==receipt.meetingId||
   hash(store.meetingHistory(orgId,receipt.meetingId).turns[receipt.turn-1])!==receipt.savedTurnSha256)fail('Invalid or held saved qualification receipt');
  fresh({selection:receipt.selection,expectedPoolSha256:receipt.poolSha256});
  const pin=receipt.drafts.find(d=>d.artifactId===artifactId),draft=store.open(orgId).artifacts.find(d=>d.artifactId===artifactId);
  if(!pin||!draft||draft.type!=='decision'||draft.status!=='draft'||draft.revision!==pin.revision||draft.approvalBlocked||
   hash(draft)!==pin.sha256)fail('Decision draft changed or is not eligible; regenerate');
  return {organizationId:orgId,submissionId,artifactId,revision:draft.revision,receiptSha256:row.sha,draftSha256:pin.sha256};
 };
 const reviewDraft=(orgId,submissionId,artifactId)=>store.tx(()=>{const v=currentDraft(orgId,submissionId,artifactId);return {...v,approvalSha256:hash(v)}});
 const approve=(orgId,submissionId,artifactId,approvalSha256)=>store.tx(()=>{
  const v=currentDraft(orgId,submissionId,artifactId);
  if(hash(v)!==approvalSha256)fail('Exact explicit principal draft approval required');
  return store.decide(orgId,artifactId,v.revision,'principal-approved');
 });
 return {get store(){return store},review,authorize,next,accept,interrupt,commit,reviewDraft,approve,
  restart(){if(store.db.isOpen)store.close();attempts.clear();store=new RehearsalStore(path)},
  dispose(){attempts.clear();if(store.db.isOpen)store.close();rmSync(dir,{recursive:true,force:true})}};
}
