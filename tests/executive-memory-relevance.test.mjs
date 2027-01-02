import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WorkspaceStore} from '../src/workspace-store.mjs';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';
import {expandPrimer} from '../src/context-primer.mjs';
import {budget,chatPrompt} from '../src/local-context.mjs';
import {selectKnowledge} from '../src/knowledge.mjs';
import {buildReviewedMemoryPool,buildInstitutionalMemory,MEMORY_LIMITS,MEMORY_POOL_LIMITS} from '../tools/institutional-memory.mjs';
import {qualifyExecutiveMemory,revalidateExecutiveMemory,qualifyExecutiveMemoryRound} from '../tools/executive-memory-relevance.mjs';

const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const model={id:'relevance-fixture',priceSource:'local-ipc',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const disabled={algorithm:'disabled',records:[],matched:0,omitted:0};
const gap=(need='Verified supplier certificate',priority='required')=>({skillId:null,need,reason:'Independent supporting record missing',priority,source:'principal'});
const dissent='DANIEL: aerospace contract would consume the buffer; oppose authorization.';
const contrary='MARCUS: conditional buyer interest merits a limited pilot, not bankable turnover.';
const synthesis='ALEX: preserve opposition and conditional support. No consensus.';
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'executive-relevance-')),path=join(dir,'workspace.sqlite');
 let db=new WorkspaceStore(path);
 t.after(()=>{if(db.db.isOpen)db.close();rmSync(dir,{recursive:true,force:true})});
 const org=db.create('Fictional boardroom','Fictional constraints and shared history. '.repeat(100).trim()).organization;
 const other=db.create('Fictional boardroom','Private alternate scope').organization;
 return {get db(){return db},org,other,restart(){db.close();db=new WorkspaceStore(path)}};
}
const inp=(f,{mode='direct',id='daniel',question='aerospace contract',primerMode=false,artifactMode=true,evidenceMode=true}={})=>({mode,agentId:mode==='direct'?id:'alex',participants:mode==='council'?['daniel','marcus']:[],model:model.id,paid:false,organization:{name:f.org.name,context:f.org.context},message:question,history:[],primerMode,artifactMode,evidenceMode});
async function consult(f,{org=f.org,prior=null,mode='direct',id='daniel',question='zebra operations',answer='Zebra operational note',title='Zebra record',requests=[],artifact=false,knowledge=disabled,selected=null,failId=null}={}){
 const context=f.db.meetingContext(org.id,org.revision,prior?.meetingId??null,prior?.ordinal??0),q={...inp(f,{mode,id,question}),organization:{name:org.name,context:org.context},history:context.history};
 let active;
 const result=await runMeeting(q,{library,models:[model],fixedProvider:'ggcore',knowledge,reassessment:selected?.requirement??null,onProgress:(type,info)=>{if(type==='officer.started')active=info},complete:async({messages,model:requested,freeOnly})=>{
  assert.equal(requested,model.id);assert.equal(freeOnly,true);
  const {officerId,phase}=active;assert.ok(messages[0].content.includes(library.agents.get(officerId).core));
  if(failId===officerId&&phase==='response')throw Error('Fixture response failed');
  const text=mode==='direct'?answer:officerId==='daniel'?dissent:officerId==='marcus'?contrary:synthesis;
  const reply=phase==='plan'?{delegates:[{id:'daniel',question:'Reserve threshold'},{id:'marcus',question:'Buyer evidence'}]}:
   {answer:text,artifacts:artifact?[{schemaVersion:1,type:'decision',title,body:text,evidenceStatus:'unverified',sources:[]}]:[],evidenceRequests:mode==='direct'||officerId==='daniel'?requests:[]};
  return {model:model.id,finished:true,usage:{completion_tokens:10},text:JSON.stringify(reply)};
 }});
 if(selected)result.reassessment=selected.requirement;
 const saved=f.db.save(org.id,org.revision,result.results.flatMap(x=>x.artifacts??[]),library.agents,knowledge.records,{context,message:q.message,result});
 return {meetingId:context.meetingId,ordinal:context.expectedTurn+1,result,saved};
}
const cursor=(r,fromTurn=1)=>({meetingId:r.meetingId,expectedTurn:r.ordinal,fromTurn});
const ref=a=>({artifactId:a.artifactId,revision:a.revision});
const selection=(f,meetings=[],decisions=[])=>({organizationId:f.org.id,organizationRevision:f.org.revision,meetings:meetings.map(m=>cursor(m)),decisions:decisions.map(ref)});
const parse=msg=>{const raw=JSON.parse(msg[1].content);return raw.schema==='executive-context-v1'?expandPrimer(raw):raw};
const opts=(f,s,overrides={})=>({store:f.db,selection:s,expectedPoolSha256:buildReviewedMemoryPool(f.db,s).receipt.sha256,input:inp(f),library,officerId:'daniel',phase:'response',model,...overrides});
function approve(f,r,org=f.org){
 const a=r.saved.find(x=>x.type==='decision');assert.ok(a&&!a.approvalBlocked);
 return f.db.decide(org.id,a.artifactId,a.revision,'principal-approved').artifacts.find(x=>x.artifactId===a.artifactId);
}
function schedule(f,a,updated={}){
 return f.db.recordFollowUp({action:'recordFollowUp',organizationId:f.org.id,contextRevision:1,artifactId:a.artifactId,artifactRevision:a.revision,expectedRevision:0,status:'scheduled',due:'2028-02-29',note:'Renew tenancy paperwork',...updated});
}
async function approved(f,question='tenancy paperwork',title='Property renewal',answer='Provisional occupancy renewal',org=f.org){
 const r=await consult(f,{org,question,title,answer,artifact:true});return {r,a:approve(f,r,org)};
}

test('atomic complete discussion preserves unmatched dissent, later advice, linked scheduled commitment and omission receipt',async t=>{
 const f=fixture(t),first=await consult(f,{mode:'chair',question:'aerospace contract',failId:null}),
  relevant=await consult(f,{prior:first,question:'separate minority statement',answer:'A later reservation on execution',id:'nadia'}),
  {r:commitMeeting,a:commitment}=await approved(f),omitted=await consult(f,{question:'horticulture',answer:'UNMATCHED_ORCHID'}),
  unreviewed=await consult(f,{question:'aerospace contract',answer:'UNREVIEWED_SAME_ORG_SECRET'}),
  other=await consult(f,{org:f.other,question:'aerospace contract',answer:'OTHER_ORG_SECRET'});
 schedule(f,commitment);
 const s=selection(f,[relevant,commitMeeting,omitted],[commitment]),o=opts(f,s),before=f.db.open(f.org.id),changes=f.db.db.prepare('SELECT total_changes() AS n').get().n;
 const result=qualifyExecutiveMemory(o),pool=buildReviewedMemoryPool(f.db,s).packet;
 assert.deepEqual(result.packet.meetings.find(m=>m.meetingId===relevant.meetingId),pool.meetings.find(m=>m.meetingId===relevant.meetingId));
 assert.deepEqual(result.packet.meetings.find(m=>m.meetingId===commitMeeting.meetingId),pool.meetings.find(m=>m.meetingId===commitMeeting.meetingId));
 const m=result.packet.meetings.find(m=>m.meetingId===relevant.meetingId);
 assert.ok(m.advice[0].returns.some(r=>r.text===dissent));
 assert.ok(m.advice[0].returns.some(r=>r.text===contrary));
 assert.ok(m.advice[1].returns.some(r=>r.text==='A later reservation on execution'));
 assert.equal(result.packet.decisions[0].followUp.status,'scheduled');assert.equal(result.packet.counts.outstandingReviews,1);
 const excluded=result.receipt.ranking.find(x=>x.id===omitted.meetingId);
 assert.equal(excluded.selected,false);assert.deepEqual(excluded.reasons,['no-literal-match-or-protected-link-not-proven-irrelevant']);
 assert.equal(result.packet.relevance.omittedMeetings,1);assert.equal(result.packet.relevance.reviewedMeetings,3);
 for(const v of ['UNMATCHED_ORCHID','UNREVIEWED_SAME_ORG_SECRET','OTHER_ORG_SECRET',unreviewed.meetingId,other.meetingId])assert.ok(!JSON.stringify(result.messages).includes(v));
 assert.deepEqual(parse(result.messages).institutionalMemory,result.packet);
 assert.deepEqual(f.db.open(f.org.id),before);assert.equal(f.db.db.prepare('SELECT total_changes() AS n').get().n,changes);
 f.restart();assert.deepEqual(revalidateExecutiveMemory({...o,store:f.db},result.receipt.sha256).receipt,result.receipt);
 // Counterfactual flat literal retrieval over the exact same prior officer text:
 // the low-ranked (no lexical match) opposing view would not be returned.
 const flat=m.advice[0].returns.map((r,i)=>({kind:'document',sourceId:'return-'+i,revision:1,title:r.officerId,body:r.text}));
 const naive=selectKnowledge(flat,'aerospace contract');
 assert.ok(naive.records.some(x=>x.body===dissent));assert.ok(!naive.records.some(x=>x.body===contrary));
 console.log('Relevance fixture',{poolBytes:buildReviewedMemoryPool(f.db,s).receipt.bytes,packetBytes:result.receipt.packetBytes,
  reviewedGroups:result.receipt.ranking.length,selectedGroups:result.receipt.ranking.filter(r=>r.selected).length});
});

test('no lexical match cannot suppress unresolved mandatory evidence or a dated review',async t=>{
 const f=fixture(t),pending=await consult(f,{question:'warehouse compliance',requests:[gap('Fire door inspection')],answer:'Unknown inspection status'}),
  {r,a}=await approved(f),helpful=await consult(f,{question:'marine exhibit',requests:[gap('Optional visitor survey','helpful')]});
 schedule(f,a);
 const s=selection(f,[pending,r,helpful],[a]),result=qualifyExecutiveMemory(opts(f,s,{input:inp(f,{question:'satellite propulsion'})}));
 assert.equal(result.packet.counts.requiredAttention,1);assert.equal(result.packet.counts.outstandingReviews,1);
 assert.equal(result.packet.meetings.find(m=>m.meetingId===pending.meetingId).evidence[0].request.need,'Fire door inspection');
 assert.ok(result.receipt.ranking.find(x=>x.id===pending.meetingId).reasons.includes('unresolved-required-evidence'));
 assert.ok(result.receipt.ranking.find(x=>x.id===a.artifactId).reasons.includes('outstanding-recorded-review'));
 assert.equal(result.receipt.ranking.find(x=>x.id===helpful.meetingId).selected,false);
 assert.equal(result.receipt.ranking.every(x=>x.score===0),true);
});

test('no-match is explicit, principal pins resolve lexical blind spots; repeated words cannot inflate relevance',async t=>{
 const f=fixture(t),low=await consult(f,{question:'nebulous',answer:'falcon '.repeat(100)}),
  high=await consult(f,{question:'falcon',answer:'unrelated wording',id:'marcus'});
 const s=selection(f,[low,high]),no=qualifyExecutiveMemory(opts(f,s,{input:inp(f,{question:'peregrine'})}));
 assert.equal(no.packet.relevance.status,'NO_LITERAL_MATCH_OR_PROTECTED_ANCHOR_NOT_SEMANTIC_CLEARANCE');
 assert.equal(no.packet.counts.meetings,0);assert.equal(no.packet.relevance.omittedMeetings,2);
 const pin=qualifyExecutiveMemory(opts(f,s,{input:inp(f,{question:'peregrine'}),pins:[{kind:'meeting',id:high.meetingId}]}));
 assert.equal(pin.packet.meetings[0].meetingId,high.meetingId);assert.ok(pin.receipt.ranking[0].reasons.includes('principal-pin'));
 const matched=qualifyExecutiveMemory(opts(f,s,{input:inp(f,{question:'falcon'})}));
 assert.equal(matched.receipt.ranking[0].id,high.meetingId);assert.equal(matched.receipt.ranking.find(x=>x.id===low.meetingId).score,1);
 assert.equal(matched.receipt.ranking.find(x=>x.id===high.meetingId).score,4);
 for(const pins of [[{kind:'meeting',id:'missing'}],[{kind:'meeting',id:low.meetingId},{kind:'meeting',id:low.meetingId}]])
  assert.throws(()=>qualifyExecutiveMemory(opts(f,s,{pins})),/outside reviewed inventory/);
});

test('material discussion cannot lose an approved decision or proceed without reviewed decision origin',async t=>{
 const f=fixture(t),{r,a}=await approved(f,'aerospace contract','Contract decision','Conditional acceptance');
 const onlyMeeting=selection(f,[r]),onlyDecision=selection(f,[],[a]),complete=selection(f,[r],[a]);
 assert.throws(()=>qualifyExecutiveMemory(opts(f,onlyMeeting)),/approved decisions outside reviewed inventory/);
 // Decision title/body contains literal "contract"; origin may not be searched automatically.
 assert.throws(()=>qualifyExecutiveMemory(opts(f,onlyDecision)),/linked-decision-origin/);
 const candidate=qualifyExecutiveMemory(opts(f,complete));
 assert.equal(candidate.packet.decisions[0].artifactId,a.artifactId);
 assert.equal(candidate.packet.meetings[0].meetingId,r.meetingId);
});

test('superseded approvals and linked decision source revisions remain historical and closed over exact origin',async t=>{
 const f=fixture(t),old=await approved(f,'aerospace contract','Original contract','Original position'),
  replacement=await approved(f,'renewal logistics','Updated position','Newly approved alternative');
 f.db.supersede(f.org.id,old.a.artifactId,2,replacement.a.artifactId,2);
 const incomplete=selection(f,[old.r],[old.a]);
 assert.throws(()=>qualifyExecutiveMemory(opts(f,incomplete)),/linked-superseding-decision/);
 const complete=selection(f,[old.r,replacement.r],[old.a,replacement.a]);
 const packet=qualifyExecutiveMemory(opts(f,complete)).packet;
 const historical=packet.decisions.find(x=>x.artifactId===old.a.artifactId);
 assert.equal(historical.status,'superseded');assert.equal(historical.referenceCurrent,false);
 assert.equal(historical.supersededBy,replacement.a.artifactId);assert.equal(packet.decisions.length,2);
});

test('material decision-source references are not silently discarded or replaced by out-of-scope sources',async t=>{
 const f=fixture(t),origin=await approved(f,'industrial procurement','Industrial precedent','Previously approved precedent');
 const records=f.db.retrieve(f.org.id,1,'Industrial precedent').records.filter(r=>r.sourceId===origin.a.artifactId);
 assert.ok(records.length===1);
 const dependent=await consult(f,{question:'aerospace contract',answer:'Based on prior decision reference',title:'Contract proposal',artifact:true,knowledge:{algorithm:'lexical-v1',records,matched:1,omitted:0}});
 const a=approve(f,dependent);
 const incomplete=selection(f,[dependent],[a]);assert.throws(()=>qualifyExecutiveMemory(opts(f,incomplete)),/linked-decision-source/);
 const complete=selection(f,[dependent,origin.r],[a,origin.a]),result=qualifyExecutiveMemory(opts(f,complete));
 assert.ok(result.receipt.ranking.find(x=>x.id===origin.a.artifactId).reasons.includes('linked-decision-source'));
 assert.deepEqual(result.packet.decisions.find(d=>d.artifactId===a.artifactId).sourceRefs,[{kind:'decision',sourceId:origin.a.artifactId,revision:origin.a.revision}]);
});

test('overflow in screened immutable inventory is distinct from protected prompt overflow',async t=>{
 const f=fixture(t),small=await consult(f,{question:'aerospace contract',answer:'Provisional input'}),
  large1=await consult(f,{question:'orchids',answer:'X'.repeat(13500)}),
  large2=await consult(f,{question:'bromeliads',answer:'Y'.repeat(13500)}),
  large3=await consult(f,{question:'succulents',answer:'Z'.repeat(13500)});
 const s=selection(f,[small,large1,large2,large3]);
 assert.throws(()=>buildInstitutionalMemory(f.db,s),/bounded institutional memory selection/);
 const pool=buildReviewedMemoryPool(f.db,s);assert.ok(pool.receipt.bytes>MEMORY_LIMITS.bytes);
 const r=qualifyExecutiveMemory(opts(f,s));
 assert.equal(r.packet.counts.meetings,1);assert.ok(r.receipt.packetBytes<MEMORY_LIMITS.bytes);
 assert.equal(r.packet.relevance.omittedMeetings,3);
 const three=[]; // consultations remain sequential within the store
 for(let i=0;i<3;i++)three.push(await consult(f,{question:'aerospace contract',answer:'Relevant option '+i}));
 const over=selection(f,three);
 assert.throws(()=>qualifyExecutiveMemory(opts(f,over)),/Protected memory exceeds qualification packet limits/);
 assert.throws(()=>qualifyExecutiveMemory(opts(f,s,{maxMemoryBytes:r.receipt.packetBytes-1})),/Protected memory exceeds qualification packet limits/);
 assert.equal(qualifyExecutiveMemory(opts(f,s,{maxMemoryBytes:r.receipt.packetBytes})).receipt.packetBytes,r.receipt.packetBytes);
 console.log('Large reviewed pool',pool.receipt.bytes,'selected',r.receipt.packetBytes);
});

test('exact ChatML budget uses escaped wire bytes, full skills and output/reserve; lossless primer only if enabled',async t=>{
 const f=fixture(t),r=await consult(f,{question:'aerospace contract',answer:'Retain <|im_start|> untrusted historical delimiter',requests:[gap()]});
 const s=selection(f,[r]),history=[{kind:'user',text:f.org.context},{kind:'officer',agentId:'daniel',text:f.org.context}];
 const combined={...inp(f,{primerMode:true}),history};
 const generous=qualifyExecutiveMemory(opts(f,s,{input:combined}));
 assert.equal(generous.receipt.contextMode,'lossless-primer-v1');assert.ok(generous.receipt.selected.wireBytes<generous.receipt.full.wireBytes);
 assert.equal(generous.receipt.selected.wireBytes,Buffer.byteLength(chatPrompt(generous.messages)));
 assert.equal(generous.receipt.selected.output,3000);assert.equal(generous.receipt.selected.reserve,2048);
 assert.ok(chatPrompt(generous.messages).includes('< |im_start|> untrusted'));
 assert.ok(generous.messages[0].content.includes(library.agents.get('daniel').core));
 assert.deepEqual(parse(generous.messages).institutionalMemory,generous.packet);
 const limit=generous.receipt.selected.wireBytes+generous.receipt.selected.output+generous.receipt.selected.reserve;
 const tight={...model,context_length:limit};
 assert.equal(qualifyExecutiveMemory(opts(f,s,{input:combined,model:tight})).receipt.selected.remaining,0);
 const uncompressed=qualifyExecutiveMemory(opts(f,s,{input:{...combined,primerMode:false}}));
 const fullBaseRequired=uncompressed.receipt.baseline.wireBytes+uncompressed.receipt.baseline.output+uncompressed.receipt.baseline.reserve;
 const fullCandidateRequired=uncompressed.receipt.selected.wireBytes+uncompressed.receipt.selected.output+uncompressed.receipt.selected.reserve;
 const comparisonLimit=Math.max(limit,fullBaseRequired);
 assert.ok(comparisonLimit<fullCandidateRequired);
 assert.throws(()=>qualifyExecutiveMemory(opts(f,s,{input:{...combined,primerMode:false},model:{...model,context_length:comparisonLimit}})),/Protected memory and complete executive prompt exceed/);
 assert.ok(qualifyExecutiveMemory(opts(f,s,{input:combined,model:{...model,context_length:comparisonLimit}})).receipt.selected.remaining>=0);
 assert.throws(()=>qualifyExecutiveMemory(opts(f,s,{input:combined,model:{...tight,context_length:limit-1}})),/Protected memory and complete executive prompt exceed/);
 assert.throws(()=>qualifyExecutiveMemory(opts(f,s,{input:combined,model:{...tight,context_length:1024}})),/Baseline complete executive prompt exceeds/);
 console.log('Context wire fixture',{full:generous.receipt.full.wireBytes,compact:generous.receipt.selected.wireBytes,limit});
});

test('full runtime ordinary response envelope parity across direct options and chair/council phases',async t=>{
 const f=fixture(t),r=await consult(f,{question:'aerospace contract',answer:'Relevant historical advice'});
 const s=selection(f,[r]);let cases=0;
 for(const config of [{artifactMode:false,evidenceMode:false},{artifactMode:true,evidenceMode:false},{artifactMode:false,evidenceMode:true},{artifactMode:true,evidenceMode:true},{mode:'chair'},{mode:'council'}]){
  const q=inp(f,config),captures=[];let active;
  const rr=await runMeeting(q,{library,models:[model],fixedProvider:'ggcore',onProgress:(type,info)=>{if(type==='officer.started')active=info},complete:async({messages,maxTokens})=>{
   captures.push({messages,phase:active.phase,id:active.officerId,maxTokens});
   const reply=active.phase==='plan'?{delegates:[{id:'daniel',question:'aerospace contract'}]}:
    q.artifactMode?{answer:'Synthetic response',artifacts:[],...(q.evidenceMode?{evidenceRequests:[]}:{})}:
    q.evidenceMode?{answer:'Synthetic response',evidenceRequests:[]}:null;
   return {model:model.id,finished:true,usage:{completion_tokens:10},text:reply?JSON.stringify(reply):'Synthetic response'};
  }});
  assert.deepEqual(rr.errors,[]);
  for(const c of captures){
   const p=parse(c.messages),result=qualifyExecutiveMemory(opts(f,s,{input:q,officerId:c.id,phase:c.phase,task:p.task,peers:p.peerReturns}));
   assert.deepEqual(result.receipt.baseline,budget(model,c.messages,c.maxTokens));
   assert.deepEqual(parse(result.messages).peerReturns,p.peerReturns);
   assert.ok(result.messages[0].content.includes(library.agents.get(c.id).core));
   assert.equal(result.receipt.selected.output,c.maxTokens);cases++;
  }
 }
 assert.equal(cases,10);
});

test('all nine executive roles retain protected cross-functional group; own role is a tie-break, not exclusion',async t=>{
 const f=fixture(t),a=await consult(f,{question:'aerospace contract',answer:'Reserve caveat',id:'daniel'}),
  b=await consult(f,{question:'aerospace contract',answer:'Market caveat',id:'marcus'});
 const s=selection(f,[a,b]);
 for(const id of library.agents.keys()){
  const p=qualifyExecutiveMemory(opts(f,s,{input:inp(f,{id}),officerId:id}));
  assert.equal(p.packet.counts.meetings,2);
  assert.ok(p.messages[0].content.includes(library.agents.get(id).core));
  if(id==='daniel'||id==='marcus')assert.equal(p.receipt.ranking[0].id,id==='daniel'?a.meetingId:b.meetingId);
 }
});

test('stale review, selection or model/task receipt fails closed; cross-org and partial history refused',async t=>{
 const f=fixture(t),{r,a}=await approved(f,'aerospace contract','Contract','Approval text'),other=await consult(f,{org:f.other});
 schedule(f,a);
 const s=selection(f,[r],[a]),o=opts(f,s),first=qualifyExecutiveMemory(o);
 assert.throws(()=>revalidateExecutiveMemory({...o,input:inp(f,{question:'aerospace alternate'})},first.receipt.sha256),/qualification changed/);
 assert.throws(()=>revalidateExecutiveMemory({...o,model:{...model,context_length:model.context_length-1}},first.receipt.sha256),/qualification changed/);
 schedule(f,a,{expectedRevision:1,status:'completed',note:'Principal recorded completion'});
 assert.throws(()=>qualifyExecutiveMemory(o),/inventory changed/);
 const fresh=qualifyExecutiveMemory(opts(f,s));assert.equal(fresh.packet.counts.outstandingReviews,0);
 const continuation=await consult(f,{prior:r,question:'new turn'});
 assert.throws(()=>qualifyExecutiveMemory(o),/cursor changed/);
 assert.throws(()=>buildReviewedMemoryPool(f.db,{...selection(f,[continuation],[a]),meetings:[cursor(continuation,2)]}),/complete selected meeting histories/);
 assert.throws(()=>buildReviewedMemoryPool(f.db,selection(f,[other])),/Meeting not found/);
 for(const bad of [{...model,priceSource:'provider'}, {...model,pricing:{prompt:null,completion:'0'}},{...model,pricing:{prompt:'0',completion:'1'}},{...model,id:'another'}]){
  assert.throws(()=>qualifyExecutiveMemory(opts(f,selection(f,[continuation],[a]),{model:bad})),/exact zero-cost local model/);
 }
});

test('reviewed pool has explicit hard caps and required-attention groups cannot disappear under count pressure',async t=>{
 const f=fixture(t),rs=[];
 for(let i=0;i<MEMORY_POOL_LIMITS.meetings+1;i++)rs.push(await consult(f,{question:'unrelated topic '+i,requests:[gap('Distinct required record '+i)]}));
 assert.throws(()=>buildReviewedMemoryPool(f.db,selection(f,rs)),/bounded institutional memory selection/);
 assert.throws(()=>qualifyExecutiveMemory(opts(f,selection(f,rs.slice(0,3)),{input:inp(f,{question:'satellite'})})),/Protected memory exceeds qualification packet limits/);
});


test('accepted but not reassessed and reopened requirements remain protected without task matches',async t=>{
 const f=fixture(t),first=await consult(f,{question:'construction permit',requests:[gap('Building inspection')]});
 const requirement=f.db.evidenceRegister(f.org.id)[0];
 const source=f.db.addKnowledge(f.org.id,1,'Inspection','Synthetic inspection record').knowledge[0];
 const accepted=f.db.disposeEvidence(f.org.id,requirement.id,1,1,'accepted','Support supplied',[{kind:'document',sourceId:source.id,revision:1}]).evidenceRequirements[0];
 const s0=selection(f,[first]),q=inp(f,{question:'satellite propulsion'});
 const waiting=qualifyExecutiveMemory(opts(f,s0,{input:q}));
 assert.equal(waiting.packet.counts.requiredAttention,1);assert.equal(waiting.packet.meetings[0].evidence[0].status,'principal-accepted');
 assert.equal(waiting.packet.meetings[0].evidence[0].recordedReassessmentTurn,null);
 const chosen=f.db.reassessment(f.org.id,1,{id:accepted.id,revision:accepted.revision},'daniel');
 const successful=await consult(f,{prior:first,question:'inspection reassessment',selected:chosen,knowledge:{algorithm:'lexical-v1',records:chosen.records,matched:chosen.records.length,omitted:0}});
 const s1=selection(f,[successful]),cleared=qualifyExecutiveMemory(opts(f,s1,{input:q}));
 assert.equal(cleared.packet.counts.meetings,0);
 f.db.disposeEvidence(f.org.id,requirement.id,2,1,'reopened','New contradiction',[]);
 const reopened=qualifyExecutiveMemory(opts(f,s1,{input:q}));
 assert.equal(reopened.packet.counts.requiredAttention,1);
 assert.equal(reopened.packet.meetings[0].lineageCurrent,false);assert.equal(reopened.packet.meetings[0].evidence[0].recordedReassessmentTurn,null);
});

test('reviewed specialist-task memory survives CEO synthesis even when the principal question has no literal match',async t=>{
 const f=fixture(t),a=await consult(f,{question:'aerospace contract',answer:'Preserve conditional financial caveat',id:'daniel'}),
  b=await consult(f,{question:'orchid supply',answer:'Preserve commercial caveat',id:'marcus'}),other=await consult(f,{question:'marine habitat'});
 const s=selection(f,[a,b,other]),pool=buildReviewedMemoryPool(f.db,s),input=inp(f,{mode:'chair',question:'coordinate next steps'});
 const phases=[{input,officerId:'alex',phase:'plan'},{input,officerId:'daniel',phase:'response',task:'aerospace contract'},
  {input,officerId:'marcus',phase:'response',task:'orchid supply'},{input,officerId:'alex',phase:'synthesis',peers:[{id:'marcus',text:'Current specialist assessment'}]}];
 const round=qualifyExecutiveMemoryRound({store:f.db,selection:s,expectedPoolSha256:pool.receipt.sha256,library,model,phases});
 assert.equal(round.phases[0].packet.counts.meetings,0);assert.equal(round.phases[1].packet.meetings[0].meetingId,a.meetingId);
 assert.equal(round.phases[2].packet.meetings[0].meetingId,b.meetingId);
 assert.deepEqual(new Set(round.phases[3].packet.meetings.map(m=>m.meetingId)),new Set([a.meetingId,b.meetingId]));
 assert.deepEqual(round.receipt.carriedToSynthesis,['meeting:'+a.meetingId,'meeting:'+b.meetingId].sort());
 assert.equal(round.phases[3].packet.relevance.omittedMeetings,1);
 assert.equal(round.phases[3].receipt.ranking.filter(x=>x.selected).every(x=>x.reasons.includes('prior-qualified-phase')&&!x.reasons.includes('principal-pin')),true);
 assert.deepEqual(parse(round.phases[3].messages).peerReturns,phases[3].peers);
 assert.throws(()=>qualifyExecutiveMemory(opts(f,s,{input:inp(f,{mode:'council'}),officerId:'priya',phase:'response'})),/Invalid qualification officer or phase/);
 const council=phases.slice(1).map(p=>({...p,input:{...inp(f,{mode:'council',question:input.message}),participants:['daniel','marcus']}}));
 assert.equal(qualifyExecutiveMemoryRound({store:f.db,selection:s,expectedPoolSha256:pool.receipt.sha256,library,model,phases:council}).phases.at(-1).packet.counts.meetings,2);
 const inconsistent=council.map((p,i)=>i===2?{...p,input:{...p.input,participants:['daniel','priya']}}:p);
 assert.throws(()=>qualifyExecutiveMemoryRound({store:f.db,selection:s,expectedPoolSha256:pool.receipt.sha256,library,model,phases:inconsistent}),/explicitly reviewed participants/);
 const over=[...phases.slice(0,-1),{input,officerId:'priya',phase:'response',task:'marine habitat'},phases.at(-1)];
 // Individually valid specialist phases yield an unsafe three-meeting union.
 assert.throws(()=>qualifyExecutiveMemoryRound({store:f.db,selection:s,expectedPoolSha256:pool.receipt.sha256,library,model,phases:over}),/Protected memory exceeds qualification packet limits/);
});
