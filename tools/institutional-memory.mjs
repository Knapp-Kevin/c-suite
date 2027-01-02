// Qualification-only, read-only snapshot of explicitly selected saved context.
// No server route, model transport, persistence, or authority is provided here.
import {createHash} from 'node:crypto';
import {StoreError} from '../src/workspace-store.mjs';
import {messages,validate} from '../src/meeting.mjs';

export const MEMORY_LIMITS=Object.freeze({meetings:2,decisions:4,adviceReturns:24,evidenceRequirements:32,bytes:32768,turns:32});
export const MEMORY_POOL_LIMITS=Object.freeze({meetings:6,decisions:12,adviceReturns:96,evidenceRequirements:96,bytes:262144,turns:32});
export const MEMORY_SCHEMA='executive-institutional-memory-v1';
const fail=(message,status=400)=>{throw new StoreError(message,status)};
const shape=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const positive=v=>Number.isSafeInteger(v)&&v>=1;
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');

function validateSelection(s,limits=MEMORY_LIMITS){
 if(!shape(s,['organizationId','organizationRevision','meetings','decisions'])||!uuid(s.organizationId)||!positive(s.organizationRevision)||
  !Array.isArray(s.meetings)||!Array.isArray(s.decisions)||s.meetings.length>limits.meetings||
  s.decisions.length>limits.decisions||!s.meetings.length&&!s.decisions.length)fail('Explicit bounded institutional memory selection required');
 const seen=new Set();
 for(const m of s.meetings){
  if(!shape(m,['meetingId','expectedTurn','fromTurn'])||!uuid(m.meetingId)||!positive(m.expectedTurn)||m.expectedTurn>limits.turns||
   !positive(m.fromTurn)||m.fromTurn>m.expectedTurn||seen.has(m.meetingId))fail('Invalid or duplicate selected meeting cursor');
  seen.add(m.meetingId);
 }
 seen.clear();
 for(const a of s.decisions){
  if(!shape(a,['artifactId','revision'])||!uuid(a.artifactId)||!positive(a.revision)||seen.has(a.artifactId))fail('Invalid or duplicate selected decision revision');
  seen.add(a.artifactId);
 }
}

// Historical claims are delivered verbatim and attributed, not classified as
// consensus/dissent by keyword or treated as independent verification.
function priorMeeting(store,org,m,requirements){
 const {turns}=store.meetingHistory(org.id,m.meetingId);
 if(turns.length!==m.expectedTurn||turns.some((t,i)=>t.ordinal!==i+1))fail('Selected meeting cursor changed; review selection',409);
 const tail=turns.at(-1);
 const lineageCurrent=tail.contextRevision===org.revision&&Array.isArray(tail.sourceRefs)&&store.turnEvidenceCurrent(org.id,m.meetingId,m.expectedTurn)&&store.refsCurrent(org.id,tail.sourceRefs);
 const advice=turns.slice(m.fromTurn-1).map(t=>{
  if(typeof t.message!=='string'||!Array.isArray(t.results)||!Array.isArray(t.errors)||!Array.isArray(t.sourceRefs)||
   t.results.some(r=>!r||typeof r.id!=='string'||typeof r.text!=='string')||
   t.errors.some(e=>!e||typeof e.id!=='string'||typeof e.phase!=='string'||typeof e.message!=='string'))fail('Historical meeting receipt incomplete',409);
  return {ordinal:t.ordinal,contextRevision:t.contextRevision,principalQuestion:t.message,
   returns:t.results.map(r=>({officerId:r.id,assignment:r.assignment??null,text:r.text,
    evidenceRequests:r.receipt?.evidenceRequests??[],inheritedRequiredEvidence:r.receipt?.inheritedRequiredEvidence??[],
    ...(r.receipt?.incompleteSpecialists?.length?{incompleteSpecialists:r.receipt.incompleteSpecialists}:{})})),
   errors:t.errors.map(e=>({officerId:e.id,phase:e.phase,message:e.message})),
   sourceRefs:t.sourceRefs??[]};
 });
 // Include the requirement register from ALL turns, even when older advice
 // has been explicitly excluded. Matching the text is not a valid clearance.
 const evidence=requirements.filter(r=>r.meetingId===m.meetingId).sort((a,b)=>a.turnOrdinal-b.turnOrdinal||a.id.localeCompare(b.id)).map(r=>{
  const last=r.history.at(-1);
  const assessment=r.status==='principal-accepted'?turns.findLast(t=>t.ordinal>r.turnOrdinal&&
   t.reassessment?.id===r.id&&t.reassessment.revision===r.revision&&t.reassessment.status===r.status&&
   t.reassessment.officerId===r.officerId&&Array.isArray(t.errors)&&t.errors.length===0&&
   t.results?.some(x=>x.id===r.officerId)):null;
  return {id:r.id,revision:r.revision,originTurn:r.turnOrdinal,officerId:r.officerId,request:r.request,
   skillPin:r.skillPin,originContextRevision:r.contextRevision,originRefs:r.originRefs,originCurrent:r.originCurrent,
   status:r.status,lastDisposition:last?{action:last.action,revision:last.revision,contextRevision:last.contextRevision,
    note:last.note,sourceRefs:last.sourceRefs}:null,
   recordedReassessmentTurn:assessment?.ordinal??null,
   requiredAttention:r.request.priority==='required'&&(!assessment||!r.originCurrent||!lineageCurrent)};
 });
 return {meetingId:m.meetingId,throughTurn:m.expectedTurn,adviceFromTurn:m.fromTurn,
  earlierAdviceTurnsNotIncluded:m.fromTurn-1,lineageCurrent,contextRevision:tail.contextRevision,
  classification:'historical-officer-advice-not-verified-fact',advice,evidence};
}

function priorDecision(store,org,workspace,selection){
 const a=workspace.artifacts.find(x=>x.artifactId===selection.artifactId);
 if(!a||a.revision!==selection.revision||a.type!=='decision'||!['principal-approved','superseded'].includes(a.status)||
   !workspace.decisions.some(e=>e.artifactId===a.artifactId&&e.revision===a.revision&&e.action==='principal-approved'))
  fail('Selected approved decision missing or changed',409);
 const referenceCurrent=a.status==='principal-approved'&&store.refsCurrent(org.id,[{kind:'decision',sourceId:a.artifactId,revision:a.revision}]);
 const contextCurrent=a.contextRevision===org.revision;
 const approval=workspace.decisions.find(e=>e.artifactId===a.artifactId&&e.revision===a.revision&&e.action==='principal-approved');
 const latest=workspace.followUps.filter(f=>f.artifactId===a.artifactId).sort((a,b)=>a.revision-b.revision).at(-1);
 const followUp=latest?{artifactRevision:latest.artifactRevision,revision:latest.revision,status:latest.status,
  due:latest.due,note:latest.note,at:latest.at,
  currentBinding:latest.artifactRevision===a.revision&&referenceCurrent&&contextCurrent,
  outstanding:latest.status==='scheduled',
  classification:'principal-recorded-review-not-verified-execution'}:null;
 return {artifactId:a.artifactId,revision:a.revision,contentRevision:a.revision-1,originatingOfficerId:a.officerId,
  contentAttribution:a.editedBy==='principal'?'principal-edited':'officer-draft',status:a.status,approvedAt:approval.at,
  contextRevision:a.contextRevision,contextCurrent,referenceCurrent,supersededBy:a.supersededBy,
  meetingId:a.meetingId,turnOrdinal:a.turnOrdinal,title:a.title,body:a.body,sourceRefs:a.sourceRefs,
  classification:'historical-principal-decision-not-verified-fact',followUp};
}

function snapshot(store,selection,limits,coverage,reviewPool=false){
 validateSelection(selection,limits);
 // WorkspaceStore.tx gives a coherent read snapshot; no data is written.
 return store.tx(()=>{
  const org=store.assertRevision(selection.organizationId,selection.organizationRevision);
  const workspace=store.open(org.id);
  const meetings=selection.meetings.map(m=>priorMeeting(store,org,m,workspace.evidenceRequirements));
  const decisions=selection.decisions.map(d=>priorDecision(store,org,workspace,d));
  const counts={meetings:meetings.length,decisions:decisions.length,
   adviceReturns:meetings.reduce((n,m)=>n+m.advice.reduce((k,t)=>k+t.returns.length,0),0),
   evidenceRequirements:meetings.reduce((n,m)=>n+m.evidence.length,0),
   requiredAttention:meetings.reduce((n,m)=>n+m.evidence.filter(r=>r.requiredAttention).length,0),
   outstandingReviews:decisions.filter(d=>d.followUp?.outstanding).length};
  const packet={schema:MEMORY_SCHEMA,organizationId:org.id,organizationRevision:org.revision,
   authority:'historical-advisory-only-principal-controls-decisions',
   coverage,
   counts,meetings,decisions,...(reviewPool?{linkCoverage:meetings.map(m=>({meetingId:m.meetingId,
    unselectedApprovedDecisions:workspace.artifacts.filter(a=>a.meetingId===m.meetingId&&a.type==='decision'&&
     ['principal-approved','superseded'].includes(a.status)&&!decisions.some(d=>d.artifactId===a.artifactId)).length}))}:{})};
  const bytes=Buffer.byteLength(JSON.stringify(packet));
  if(counts.adviceReturns>limits.adviceReturns||counts.evidenceRequirements>limits.evidenceRequirements||bytes>limits.bytes)
   fail('Institutional memory exceeds bounded packet; narrow advice or selected records, required gaps cannot be silently truncated',409);
  return {packet,receipt:{sha256:digest(packet),bytes,counts}};
 });
}
export function buildInstitutionalMemory(store,selection){
 return snapshot(store,selection,MEMORY_LIMITS,'explicit-selection-only-other-meetings-and-decisions-not-searched');
}
// A larger explicit inventory for offline relevance screening, never a prompt.
// Demand complete meeting ranges here: the selector cannot guess which earlier
// advice mattered, and must not hide dissent through a narrowed input range.
export function buildReviewedMemoryPool(store,selection){
 validateSelection(selection,MEMORY_POOL_LIMITS);
 if(selection.meetings.some(m=>m.fromTurn!==1))fail('Relevance qualification requires complete selected meeting histories',409);
 return snapshot(store,selection,MEMORY_POOL_LIMITS,'explicit-reviewed-pool-only-not-a-prompt-other-records-not-searched',true);
}
export function revalidateInstitutionalMemory(store,selection,expectedSha256){
 if(typeof expectedSha256!=='string'||!/^[0-9a-f]{64}$/.test(expectedSha256))fail('Exact institutional memory receipt required');
 const current=buildInstitutionalMemory(store,selection);
 if(current.receipt.sha256!==expectedSha256)fail('Institutional memory changed; review and regenerate',409);
 return current;
}

// Pure offline prompt assembly through the actual executive assembler. This is
// intentionally not called by runMeeting/server and does not send a model call.
export function assembleInstitutionalMemoryPrompt({store,selection,expectedSha256,input,library,officerId,phase,task,peers=[]}){
 const {packet,receipt}=revalidateInstitutionalMemory(store,selection,expectedSha256);
 return assembleMemoryCandidatePrompt({store,selection,packet,receipt,input,library,officerId,phase,task,peers});
}
// Internal offline helper only. Callers must rebuild/validate the packet from
// the authorized store snapshot before passing it here. Never a transport.
export function assembleMemoryCandidatePrompt({store,selection,packet,receipt,input,library,officerId,phase,task,peers=[]}){
 const org=store.assertRevision(selection.organizationId,selection.organizationRevision);
 if(packet!==undefined&&(packet.organizationId!==org.id||packet.organizationRevision!==org.revision||receipt?.sha256!==digest(packet)))
  fail('Memory candidate receipt or scope changed',409);
 const req=validate(input,library,false);
 if(req.organization.name!==org.name||req.organization.context!==org.context||
  input.organizationId!==undefined&&input.organizationId!==org.id||input.organizationRevision!==undefined&&input.organizationRevision!==org.revision||
  req.paid||req.skillMode!=='core'||req.skillIds!==undefined)
  fail('Qualification requires exact organization and full core methods');
 const agent=library.agents.get(officerId);
 if(!agent||!['plan','response','synthesis'].includes(phase)||phase!=='response'&&officerId!=='alex'||
  req.mode==='direct'&&(phase!=='response'||officerId!==req.agentId)||
  req.mode==='chair'&&phase==='response'&&officerId==='alex'||
  req.mode==='council'&&(phase==='plan'||phase==='response'&&!req.participants.includes(officerId)))fail('Invalid qualification officer or phase');
 const assembled=messages(agent,{...req,qualificationMemory:packet},task??req.message,phase,peers,agent.skills,library);
 return {messages:assembled,receipt};
}
