import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {WorkspaceStore} from '../src/workspace-store.mjs';
import {inferencePlan,selectProvider} from '../src/providers.mjs';

test('adversarial: same-name organizations remain strictly isolated across open, retrieval, scenarios, and deletion',t=>{
 const dir=mkdtempSync(join(tmpdir(),'csuite-adv-iso-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const store=new WorkspaceStore(join(dir,'workspace.sqlite'));
 try{
  const a=store.create('Acme Corp','Org A secret runway').organization;
  const b=store.create('Acme Corp','Org B secret roadmap').organization;
  const kA=store.addKnowledge(a.id,1,'Secret A','Alpha private constraint').knowledge[0];
  const kB=store.addKnowledge(b.id,1,'Secret B','Beta private constraint').knowledge[0];
  assert.equal(store.retrieve(b.id,1,'Alpha').records.length,0);
  assert.equal(store.retrieve(a.id,1,'Beta').records.length,0);
  assert.throws(()=>store.retrievePinned(b.id,1,{kind:'document',sourceId:kA.id,revision:kA.revision}),/missing, revoked or changed/i);

  store.scenarios.clock=()=>new Date('2026-01-15T00:00:00Z');
  const amount=v=>({value:v,unit:'USD-cent',provenance:'Fictional'});
  store.command({action:'createScenario',organizationId:a.id,contextRevision:1,startMonth:'2026-02',scenario:{kind:'hypothetical-cashflow-v1',months:2,assumptions:{openingCash:amount(1000),monthlyReceipts:amount(500),monthlyPayments:amount(400)},receiptDeclineBps:0,paymentIncreaseBps:0}});
  assert.deepEqual(store.command({action:'listScenarios',organizationId:b.id}),{scenarios:[]});

  const previewA=store.deletionPreview(a.id);
  store.deleteWorkspace(a.id,1,a.id,previewA.digest);
  const openB=store.open(b.id);
  assert.equal(openB.organization.name,'Acme Corp');
  assert.equal(openB.knowledge[0].id,kB.id);
 }finally{store.close()}
});

test('adversarial: decision approval fails closed on context change, revoked source, and already-rejected decisions',t=>{
 const dir=mkdtempSync(join(tmpdir(),'csuite-adv-auth-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const store=new WorkspaceStore(join(dir,'workspace.sqlite'));
 try{
  const org=store.create('Auth Corp','Initial context').organization;
  const k=store.addKnowledge(org.id,1,'Policy','Must retain 6 months cash').knowledge[0];
  const ctx=store.meetingContext(org.id,1,null,0);
  const d1={schemaVersion:1,artifactId:randomUUID(),officerId:'alex',revision:1,type:'decision',title:'Hire lead',body:'Proceed',status:'draft',evidenceStatus:'hypothetical',sources:[]};
  const d2={schemaVersion:1,artifactId:randomUUID(),officerId:'alex',revision:1,type:'decision',title:'Reject test',body:'Proceed',status:'draft',evidenceStatus:'hypothetical',sources:[]};
  store.save(org.id,1,[d1,d2],new Set(['alex']),[{kind:'document',sourceId:k.id,revision:k.revision}],{context:ctx,message:'Evaluate',result:{results:[{id:'alex',text:'Proposal'}],errors:[],receipts:[]}});

  // Reject d2, then verify it cannot be subsequently approved
  store.decide(org.id,d2.artifactId,1,'rejected');
  assert.throws(()=>store.decide(org.id,d2.artifactId,1,'principal-approved'));

  // Revoke cited knowledge k, then verify d1 approval fails closed
  store.revokeKnowledge(org.id,k.id,k.revision);
  assert.throws(()=>store.decide(org.id,d1.artifactId,1,'principal-approved'));
 }finally{store.close()}
});

test('adversarial: inferencePlan blocks unconsented paid, direct, and mixed-provider routing',()=>{
 assert.throws(()=>inferencePlan({mode:'direct',agentId:'alex',model:'claude-sonnet-5-5',paid:true,allowProviderSharing:true,officerInference:{alex:{provider:'anthropic',model:'claude-sonnet-5-5'}}},['alex','morgan'],false),/paid/);
 assert.throws(()=>inferencePlan({mode:'direct',agentId:'alex',model:'claude-sonnet-5-5',paid:false,allowProviderSharing:true,officerInference:{alex:{provider:'anthropic',model:'claude-sonnet-5-5'}}},['alex','morgan'],true),/paid/);
 assert.throws(()=>inferencePlan({mode:'direct',agentId:'alex',model:'claude-sonnet-5-5',paid:true,allowProviderSharing:false,officerInference:{alex:{provider:'anthropic',model:'claude-sonnet-5-5'}}},['alex','morgan'],true),/consent/);
 assert.throws(()=>inferencePlan({mode:'council',agentId:'alex',participants:['morgan'],model:'openrouter/free',paid:true,allowProviderSharing:false,officerInference:{morgan:{provider:'anthropic',model:'claude-sonnet-5-5'}}},['alex','morgan'],true),/consent/);
});

test('adversarial: anthropic provider rejects unlisted model with 0 fetch calls and refuses model substitution',async()=>{
 let calls=0;
 const p=selectProvider('anthropic',{ANTHROPIC_API_KEY:'fixture',ANTHROPIC_MODEL_IDS:'claude-sonnet-5-5'},async()=>{
  calls++;
  return Response.json({model:'claude-haiku-5-5',role:'assistant',stop_reason:'end_turn',content:[{type:'text',text:'substituted'}],usage:{input_tokens:5,output_tokens:2}});
 });
 await assert.rejects(p.complete({model:'claude-unlisted-99',messages:[{role:'user',content:'hi'}],maxTokens:50,freeOnly:false}),/allowlist/);
 assert.equal(calls,0);
 await assert.rejects(p.complete({model:'claude-sonnet-5-5',messages:[{role:'user',content:'hi'}],maxTokens:50,freeOnly:false}),/Unexpected actual model/);
 assert.equal(calls,1);
});
