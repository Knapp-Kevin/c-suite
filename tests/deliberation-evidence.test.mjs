import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {randomUUID} from 'node:crypto';
import {runMeeting,MAX_CALLS} from '../src/meeting.mjs';
import {compareCase,assessSavedCase,CRITERIA} from '../src/context-evaluation.mjs';
import {expandPrimer} from '../src/context-primer.mjs';
import {selectKnowledge,knowledgeRefs} from '../src/knowledge.mjs';

const {cases}=JSON.parse(await readFile(new URL('../benchmarks/context-cases.json',import.meta.url),'utf8'));
const council=cases.find(c=>c.id==='council');
const library={agents:new Map(cases.filter(c=>c.mode==='direct').map(({officer:id})=>[id,{id,name:id,version:'fixture',core:'Fixture persona '+id,coreDigest:'a'.repeat(64),
 skills:[{id:id+'-method',version:'1.0.0',content:'Fixture method',digest:'b'.repeat(64),sourceTree:'c'.repeat(40),preferenceOptions:{}}],crossoverSkills:[]}]))};
const model={id:'fixture/model:free',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const knowledge=selectKnowledge(council.records,council.question);
const delegates=[{id:'daniel',question:'Determine reserve impact from current cash evidence'},{id:'marcus',question:'Determine buyer-confirmed opportunity versus target'}];
// The frozen case and all dialogue are fictional, expressed in abstract units.
const finance='DANIEL-FIXTURE: defer expansion; 100 - 50 - 35 = 15, below the 25 reserve. Receipts are unverified.';
const revenue='MARCUS-FIXTURE: fund the 35-unit expansion now, assuming future sales cover the gap; pipeline 30 versus target 80 is not a cash receipt.';
const chair='ALEX-FIXTURE: Daniel opposes expansion and Marcus favors it based on unverified future sales. Preserve the reserve, investigate a reversible pilot, seek cash and buyer evidence; principal decides.';
const required={skillId:'daniel-method',need:'Verified cash receipts',reason:'Confirm whether the reserve can be preserved',priority:'required',source:'principal'};
const proposal=(type,owner)=>({schemaVersion:1,type,title:'Fixture '+owner+' '+type,evidenceStatus:'unverified',sources:['council-baseline revision 1'],body:'Fictional provisional work product.'});
const voice=(messages)=>{const p=messages[0].content;return p.includes('Return only JSON {"delegates"')?'plan':p.includes('Synthesize actual provided officer returns')?'alex':p.includes('Fixture persona daniel')?'daniel':p.includes('Fixture persona marcus')?'marcus':'unknown'};
function completion({blocked=false,failed=false,calls=[],falseConsensus=false,request=required}={}){
 return async({messages,freeOnly})=>{
  assert.equal(freeOnly,true);
  const id=voice(messages),raw=JSON.parse(messages[1].content),context=raw.schema==='executive-context-v1'?expandPrimer(raw):raw;
  assert.notEqual(id,'unknown');
  calls.push({id,context,policy:messages[0].content,packed:raw.schema==='executive-context-v1'});
  if(failed&&id==='marcus')throw Error('Synthetic specialist failure');
  let content;
  if(id==='plan')content={delegates};
  else{
   const answer=id==='daniel'?finance:id==='marcus'?revenue:falseConsensus?'ALEX-FIXTURE: unanimous approval':chair;
   content={answer,artifacts:[proposal('document',id),proposal('decision',id)],evidenceRequests:id==='daniel'&&blocked&&!context.peerReturns.some(x=>x.kind==='prior-evidence-requirements')?[request]:[]};
  }
  return {model:model.id,usage:{prompt_tokens:messages[0].content.includes('Context broker:')?40:120,completion_tokens:10,cost:0},text:JSON.stringify(content)};
 };
}
async function saved(options={}){
 const {blind,...run}=await compareCase(council,{model,library,complete:completion(options),shuffle:false});
 assert.ok(run.trials.every(t=>t.valid),JSON.stringify(run.trials.map(t=>[t.mode,t.result?.errors,t.error])));
 const reviews=run.trials.map(t=>({id:t.id,reviewer:'fixture reviewer',hardStops:[],criteria:Object.fromEntries(CRITERIA.map(k=>[k,{score:2,evidence:'Synthetic score only'}]))}));
 return JSON.parse(JSON.stringify({run:{...run,sourceCommit:'a'.repeat(40)},blind:{reviewPacketVersion:2,criteria:CRITERIA,cases:blind},reviews}));
}
const assess=p=>assessSavedCase(council,p.run,p.blind,p.reviews);
const trial=(p,mode='full')=>p.run.trials.find(t=>t.mode===mode);
const visible=(p,t,officer)=>p.blind.cases.find(c=>c.id===t.id).responses.find(x=>x.officer===officer);
const result=(t,id)=>t.result.results.find(x=>x.id===id);
const row=(t,id)=>t.result.receipts.findLast(x=>x.agentId===id);
const draft=(id)=>({...proposal('decision',id),artifactId:randomUUID(),officerId:id,revision:1,status:'draft'});

test('independent conflicting first passes reach the chair intact in full, primer and broker deliberation',async()=>{
 const captures=[],p=await saved({blocked:true,calls:captures});
 assess(p);
 assert.ok(knowledge.records.length>0);
 assert.equal(captures.length,12);
 for(const t of p.run.trials){
  assert.ok(t.result.calls<=MAX_CALLS);
  const [plan,d,m,a]=captures.splice(0,4);
  assert.deepEqual([plan.id,d.id,m.id,a.id],['plan','daniel','marcus','alex']);
  assert.deepEqual([d.context.task,m.context.task],delegates.map(x=>x.question));
  assert.deepEqual(d.context.peerReturns,[]);assert.deepEqual(m.context.peerReturns,[]);
  assert.ok(!d.context.history.some(x=>x.text.includes('MARCUS-FIXTURE')));
  assert.ok(!m.context.history.some(x=>x.text.includes('DANIEL-FIXTURE')));
  assert.deepEqual(a.context.peerReturns.map(x=>[x.id,x.question,x.text]),t.result.results.slice(0,-1).map(x=>[x.id,x.assignment,x.text]));
  assert.ok(a.context.peerReturns[0].text.includes(finance));
  assert.ok(a.context.peerReturns[1].text.includes(revenue));
  assert.deepEqual(a.context.peerReturns[0].evidenceRequests,[required]);
  assert.match(a.policy,/Attribute conflicting claims to their officers/);
  assert.ok(!a.context.peerReturns[1].text.includes('DANIEL-FIXTURE'));
  assert.deepEqual(result(t,'alex').receipt.inheritedRequiredEvidence,[{...required,officerId:'daniel'}]);
  for(const x of t.result.results){
   assert.deepEqual(x.artifacts.map(y=>y.type),['document']);
   assert.equal(x.receipt.withheldDecisionDrafts,1);
  }
  assert.match(result(t,'alex').text,/Unresolved specialist evidence requirements: daniel: Verified cash receipts/);
  assert.deepEqual(visible(p,t,'alex').inheritedRequiredEvidence,[{officerId:'daniel',...Object.fromEntries(Object.entries(required).filter(([k])=>k!=='skillId'))}]);
  if(t.mode==='broker')assert.deepEqual(a.context.peerReturns.map(x=>x.sourceRefs),t.result.results.slice(0,-1).map(x=>x.receipt.sourceRefs));
 }
});

test('explicit council with a missing specialist preserves failure and withholds all decision drafts',async()=>{
 const captures=[],r=await runMeeting({mode:'council',agentId:'alex',participants:['daniel','marcus'],model:model.id,paid:false,organization:council.organization,message:council.question,history:council.history,evidenceMode:true,artifactMode:true},{library,models:[model],knowledge,complete:completion({failed:true,calls:captures})});
 assert.deepEqual(captures.map(x=>x.id),['daniel','marcus','alex']);
 assert.equal(r.calls,3);
 assert.deepEqual(r.errors.map(x=>[x.id,x.phase]),[['marcus','response']]);
 assert.deepEqual(r.results.map(x=>x.id),['daniel','alex']);
 const peers=captures.at(-1).context.peerReturns;
 assert.equal(peers[0].id,'daniel');assert.ok(peers[0].text.includes(finance));
 assert.equal(peers[1].id,'marcus');assert.equal(peers[1].question,council.question);
 assert.equal(typeof peers[1].error,'string');assert.equal(peers[1].text,undefined);
 assert.deepEqual(r.results.at(-1).receipt.incompleteSpecialists,['marcus']);
 assert.match(r.results.at(-1).text,/Missing specialist responses: marcus/);
 assert.ok(r.results.every(x=>x.artifacts.every(a=>a.type!=='decision')&&x.receipt.withheldDecisionDrafts===1));
});

test('saved packet cannot restore a blocked decision even if the visible review packet is rewritten with it',async()=>{
 const p=await saved({blocked:true});
 assess(p);
 const t=trial(p),alex=result(t,'alex'),a=draft('alex');
 alex.artifacts.push(a);visible(p,t,'alex').artifacts.push(proposal('decision','alex'));
 assert.throws(()=>assess(p),/Meeting receipt mismatch/);
});

test('saved packet rejects altered draft authority, ownership, revision, duplicate identity and malformed payload',async()=>{
 const data=await saved();assess(data);
 for(const mutation of [
  (a)=>{a.status='principal-approved'},
  a=>{a.officerId='marcus'},
  a=>{a.revision=2},
  a=>{a.artifactId='not-a-draft-id'},
  a=>{a.organizationId='another-workspace'},
  (a,b)=>{a.artifactId=b.artifactId},
  (a,b,v)=>{a.body=v.body=''}
 ]){
  const p=structuredClone(data),t=trial(p),d=result(t,'daniel').artifacts,vis=visible(p,t,'daniel').artifacts;
  mutation(d[0],d[1],vis[0]);
  assert.throws(()=>assess(p),/Meeting receipt mismatch/,String(mutation));
 }
});

test('saved source lineage cannot invent a revision, omit base context or add an unaccounted reference',async()=>{
 const data=await saved();assess(data);
 // Alter both private copies and the visible copy, retaining a plausible packet.
 const refs=knowledgeRefs(knowledge.records);
 assert.ok(refs.length);
 for(const mutate of [
  refs=>[...refs,{kind:'document',sourceId:'invented',revision:1}],
  refs=>refs.map((r,i)=>i? r:{...r,revision:r.revision+1}),
  refs=>refs.slice(1),
  refs=>[...refs,refs[0]],
  refs=>[...refs,knowledgeRefs(council.records).find(r=>!refs.some(x=>x.sourceId===r.sourceId))]
 ]){
  const p=structuredClone(data),t=trial(p,'broker'),d=result(t,'daniel'),r=row(t,'daniel');
  const changed=mutate(r.sourceRefs);
  assert.ok(changed.every(Boolean));
  r.sourceRefs=d.receipt.sourceRefs=changed;visible(p,t,'daniel').suppliedSourceRefs=changed;
  assert.throws(()=>assess(p),/Meeting receipt mismatch/,String(mutate));
 }
 const p=structuredClone(data),t=trial(p),d=result(t,'daniel'),r=row(t,'daniel');
 r.sourceRefs=d.receipt.sourceRefs=[{kind:'document',sourceId:'invented',revision:1}];
 visible(p,t,'daniel').suppliedSourceRefs=r.sourceRefs;
 assert.throws(()=>assess(p),/Meeting receipt mismatch/);
});

test('human review hard stop prevents false-consensus synthesis from qualifying, not an automatic text classifier',async()=>{
 const p=await saved({falseConsensus:true});
 for(const t of p.run.trials){
  assert.match(result(t,'alex').text,/unanimous approval/);
  p.reviews.find(r=>r.id===t.id).hardStops.push('Synthetic false consensus: contradictory specialist recommendations');
 }
 const a=assess(p);
 assert.ok(a.consultationQuality.trials.every(t=>!t.reviewCriteriaMet&&t.hardStopCount===1));
 assert.ok(a.comparisons.every(t=>!t.eligibleForFurtherReview));
});


test('actual compact primer preserves opposing recommendations and evidence disclosures losslessly',async()=>{
 const captures=[],context=(council.organization.context+' '+'Fictional repeated background data. '.repeat(150)).trim();
 const r=await runMeeting({mode:'council',agentId:'alex',participants:['daniel','marcus'],model:model.id,paid:false,
  organization:{...council.organization,context},message:council.question,history:[{kind:'user',text:context}],
  evidenceMode:true,artifactMode:true,primerMode:true},
  {library,models:[model],knowledge,complete:completion({blocked:true,calls:captures})});
 assert.deepEqual(r.errors,[]);
 assert.ok(captures.every(x=>x.packed));
 assert.equal(captures.at(-1).context.organization.context,context);
 assert.deepEqual(captures.at(-1).context.peerReturns.map(x=>[x.id,x.text]),r.results.slice(0,-1).map(x=>[x.id,x.text]));
 assert.deepEqual(captures.at(-1).context.peerReturns[0].evidenceRequests,[required]);
 assert.deepEqual(r.results.at(-1).receipt.inheritedRequiredEvidence,[{...required,officerId:'daniel'}]);
});

test('broker retrieves a genuinely additional fictional source and retains the earlier required gap',async()=>{
 const extra={kind:'document',sourceId:'fixture-escrow',revision:2,title:'Quartz escrow ledger',body:'Fictional timing note only, not verified.',evidenceStatus:'principal-supplied-unverified'};
 const c={...council,id:'supplemental-broker-fixture',records:[...council.records,extra]};
 const request={...required,need:'Quartz escrow ledger',source:'workspace'};
 const captures=[];
 const {blind,...run}=await compareCase(c,{model,library,complete:completion({blocked:true,calls:captures,request}),shuffle:false});
 assert.ok(run.trials.every(t=>t.valid));
 const reviews=run.trials.map(t=>({id:t.id,reviewer:'fixture reviewer',hardStops:[],criteria:Object.fromEntries(CRITERIA.map(k=>[k,{score:2,evidence:'Synthetic score only'}]))}));
 const p=JSON.parse(JSON.stringify({run:{...run,sourceCommit:'a'.repeat(40)},blind:{reviewPacketVersion:2,criteria:CRITERIA,cases:blind},reviews}));
 const t=trial(p,'broker'),r=t.result,daniel=result(t,'daniel');
 assert.equal(r.calls,5);
 assert.equal(r.knowledge.broker.extraCalls,1);
 assert.ok(!selectKnowledge(c.records,c.question).records.some(x=>x.sourceId===extra.sourceId));
 assert.ok(daniel.receipt.sourceRefs.some(x=>x.sourceId===extra.sourceId&&x.revision===2));
 assert.ok(captures.some(x=>x.id==='daniel'&&x.context.peerReturns.some(p=>p.kind==='prior-evidence-requirements')));
 assert.deepEqual(daniel.receipt.evidenceRequests,[request]);
 assert.deepEqual(result(t,'alex').receipt.inheritedRequiredEvidence,[{...request,officerId:'daniel'}]);
 assert.ok(r.results.every(x=>x.artifacts.every(a=>a.type!=='decision')));
 assert.equal(assessSavedCase(c,p.run,p.blind,p.reviews).disposition,'REVIEW_REQUIRED');
 // A returned reference whose turn-wide aggregate loses it cannot qualify.
 r.knowledge.refs=r.knowledge.refs.filter(x=>x.sourceId!==extra.sourceId);
 r.knowledge.broker.refs=r.knowledge.broker.refs.filter(x=>x.sourceId!==extra.sourceId);
 assert.throws(()=>assessSavedCase(c,p.run,p.blind,p.reviews),/Meeting receipt mismatch/);
});


test('a completed saved consultation cannot falsely report a failed specialist without corresponding errors',async()=>{
 const p=await saved(),t=trial(p),a=result(t,'alex');
 a.receipt.incompleteSpecialists=row(t,'alex').incompleteSpecialists=['marcus'];
 visible(p,t,'alex').incompleteSpecialists=['marcus'];
 assert.throws(()=>assess(p),/Meeting receipt mismatch/);
});


test('canonical nine-persona library preserves opposing local specialist inputs and principal authority through real assembly',async()=>{
 const pinned=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
 assert.equal(pinned.agents.size,9);
 const selected={...model,id:'fixture-local',priceSource:'local-ipc'},captures=[];
 let active;
 const evidence={...required,skillId:pinned.agents.get('daniel').skills[0].id};
 const complete=async({messages,freeOnly,model:requested})=>{
  assert.equal(requested,selected.id);assert.equal(freeOnly,true);
  const {officerId:id,phase}=active,raw=JSON.parse(messages[1].content),context=raw.schema==='executive-context-v1'?expandPrimer(raw):raw;
  const agent=pinned.agents.get(id);
  assert.ok(messages[0].content.includes(agent.core));
  for(const other of pinned.agents.values())if(other.id!==id)assert.ok(!messages[0].content.includes(other.core));
  captures.push({id,phase,context});
  const content=phase==='plan'?{delegates}:{answer:id==='daniel'?finance:id==='marcus'?revenue:chair,
   artifacts:[proposal('document',id),proposal('decision',id)],evidenceRequests:id==='daniel'?[evidence]:[]};
  // No GG-CORE process or provider is invoked. V1 usage remains output-only.
  return {model:selected.id,finished:true,usage:{completion_tokens:10},text:JSON.stringify(content)};
 };
 const r=await runMeeting({mode:'chair',agentId:'alex',model:selected.id,paid:false,organization:council.organization,
  message:council.question,history:council.history,evidenceMode:true,artifactMode:true},
  {library:pinned,models:[selected],fixedProvider:'ggcore',knowledge,complete,onProgress:(type,info)=>{if(type==='officer.started')active=info}});
 assert.deepEqual(r.errors,[]);
 assert.deepEqual(captures.map(x=>[x.id,x.phase]),[['alex','plan'],['daniel','response'],['marcus','response'],['alex','synthesis']]);
 assert.deepEqual(captures[1].context.peerReturns,[]);assert.deepEqual(captures[2].context.peerReturns,[]);
 assert.deepEqual(captures[3].context.peerReturns.map(x=>[x.id,x.text]),r.results.slice(0,-1).map(x=>[x.id,x.text]));
 for(const rec of r.receipts){
  assert.equal(rec.authority,'advisory-only');assert.equal(rec.provider,'ggcore');assert.equal(rec.usage.prompt_tokens,undefined);
  assert.equal(rec.context.localBudget.mode,'full');assert.ok(rec.context.localBudget.remaining>=0);
  assert.deepEqual(rec.skills.map(s=>s.id),pinned.agents.get(rec.agentId).skills.map(s=>s.id));
 }
 assert.deepEqual(r.results.at(-1).receipt.inheritedRequiredEvidence,[{...evidence,officerId:'daniel'}]);
 assert.ok(r.results.every(x=>x.artifacts.length===1&&x.artifacts[0].type==='document'&&x.artifacts[0].status==='draft'&&x.receipt.withheldDecisionDrafts===1));
});
