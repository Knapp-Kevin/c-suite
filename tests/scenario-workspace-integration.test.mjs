import test from 'node:test';
import assert from 'node:assert/strict';
import {WorkspaceStore} from '../src/workspace-store.mjs';

test('workspace command boundary keeps scenarios and principal-attested retrospectives separate',()=>{
 const s=new WorkspaceStore(':memory:');try{
  const a=s.create('A','A context').organization,b=s.create('B','B context').organization;
  const source=s.addKnowledge(a.id,1,'Cash statement','Closing cash 6400 cents').knowledge[0];
  const before=s.open(a.id),prior=s.deletionPreview(a.id),foreign=s.deletionPreview(b.id);
  const assumption=value=>({value,unit:'USD-cent',provenance:'Hypothetical fixture'});
  const scenario={kind:'hypothetical-cashflow-v1',months:3,assumptions:{openingCash:assumption(10000),monthlyReceipts:assumption(5000),monthlyPayments:assumption(8000)},receiptDeclineBps:0,paymentIncreaseBps:0};
  const create={action:'createScenario',organizationId:a.id,contextRevision:1,startMonth:'2026-02',scenario};
  s.scenarios.clock=()=>new Date('2026-01-15T12:00:00Z');
  assert.throws(()=>s.command({...create,actual:true}),/Invalid workspace command/);
  const saved=s.command(create),scenarioId=saved.scenarioId;
  assert.throws(()=>s.command({...create,contextRevision:2}),/Workspace changed/);
  assert.deepEqual(s.command({action:'listScenarios',organizationId:b.id}),{scenarios:[]});
  assert.throws(()=>s.command({action:'getScenario',organizationId:b.id,scenarioId}),/not found/);
  const retrospective={action:'retrospectScenario',organizationId:a.id,contextRevision:1,scenarioId,month:1,expectedRevision:0,actualClosingCash:6400,unit:'USD-cent',sourceRef:{kind:'document',sourceId:source.id,revision:source.revision},note:'Principal attestation',confirmation:scenarioId};
  assert.throws(()=>s.command(retrospective),/completed period/);
  s.scenarios.clock=()=>new Date('2026-03-01T00:00:00Z');
  assert.throws(()=>s.command({...retrospective,confirmation:'yes'}),/confirmation/);
  const observed=s.command(retrospective);assert.equal(observed.retrospectives[0].variance,-600);assert.deepEqual(observed.result,saved.result);
  assert.deepEqual(s.open(a.id),before);assert.deepEqual(s.deletionPreview(b.id),foreign);
  assert.throws(()=>s.deleteWorkspace(a.id,1,a.id,prior.digest),/changed/);
  const p=s.deletionPreview(a.id);assert.equal(p.counts.hypothetical_scenarios,1);assert.equal(p.counts.scenario_retrospectives,1);
  s.deleteWorkspace(a.id,1,a.id,p.digest);assert.deepEqual(s.deletionPreview(b.id),foreign);
 }finally{s.close()}
});
