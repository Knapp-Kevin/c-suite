import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {localVoices,speechText,createLocalVoiceAdapter} from '../public/local-voice.mjs';
import {simulateCashflow,compareCashflow} from '../src/scenario-cashflow.mjs';
import {WorkspaceStore} from '../src/workspace-store.mjs';

test('localVoices excludes remote, blank, and duplicate voiceURIs; speechText escapes angle brackets',()=>{
 const synth={
  getVoices:()=>[
   {localService:false,voiceURI:'remote-1',name:'Cloud Voice',lang:'en-US'},
   {localService:true,voiceURI:' ',name:'Blank URI',lang:'en-US'},
   {localService:true,voiceURI:'dup-1',name:'Dup A',lang:'en-US'},
   {localService:true,voiceURI:'dup-1',name:'Dup B',lang:'en-US'},
   {localService:true,voiceURI:'local-unique',name:'Local Unique',lang:'en-US'}
  ]
 };
 const voices=localVoices(synth);
 assert.deepEqual(voices.map(v=>v.voiceURI),['local-unique']);
 assert.equal(speechText('Margin < 10% and > 0%'),'Margin  less than  10% and  greater than  0%');
});

test('createLocalVoiceAdapter fails closed when voice is remote/missing or Utterance is unavailable',async()=>{
 const synth={getVoices:()=>[{localService:false,voiceURI:'remote-1',name:'Remote',lang:'en-US'}],speaking:false,pending:false,cancel(){}};
 const adapter=createLocalVoiceAdapter({synth,Utterance:function(t){this.text=t}});
 const ac=new AbortController();
 await assert.rejects(adapter.speak({voiceId:'remote-1',text:'hello',rate:1,signal:ac.signal}),/Selected local voice unavailable/);
 const localSynth={getVoices:()=>[{localService:true,voiceURI:'local-1',name:'Local',lang:'en-US'}],speaking:false,pending:false,cancel(){}};
 const noUtterance=createLocalVoiceAdapter({synth:localSynth,Utterance:null});
 await assert.rejects(noUtterance.speak({voiceId:'local-1',text:'hello',rate:1,signal:ac.signal}),/Selected local voice unavailable/);
});

test('simulation handles 60-month exact integer horizon, immediate shortfall, and combined adverse sensitivity',()=>{
 const amount=value=>({value,unit:'USD-cent',provenance:'Fictional test assumption'});
 const longHorizon={kind:'hypothetical-cashflow-v1',months:60,assumptions:{openingCash:amount(100000),monthlyReceipts:amount(10000),monthlyPayments:amount(9000)},receiptDeclineBps:0,paymentIncreaseBps:0};
 const res60=simulateCashflow(longHorizon);
 assert.equal(res60.timeline.length,60);
 assert.equal(res60.closingCash,160000);
 assert.equal(res60.firstNegativeMonth,null);

 const immediate={kind:'hypothetical-cashflow-v1',months:1,assumptions:{openingCash:amount(0),monthlyReceipts:amount(100),monthlyPayments:amount(250)},receiptDeclineBps:0,paymentIncreaseBps:0};
 const res1=simulateCashflow(immediate);
 assert.equal(res1.closingCash,-150);
 assert.equal(res1.firstNegativeMonth,1);

 const base={kind:'hypothetical-cashflow-v1',months:3,assumptions:{openingCash:amount(10000),monthlyReceipts:amount(10000),monthlyPayments:amount(10000)},receiptDeclineBps:0,paymentIncreaseBps:0};
 const cmp=compareCashflow(base,[{receiptDeclineBps:1500,paymentIncreaseBps:1000}]);
 // 8500 - 11000 = -2500/month => 3 months = -7500; closing = 10000 - 7500 = 2500; delta = -7500
 assert.equal(cmp.comparisons[0].result.closingCash,2500);
 assert.equal(cmp.comparisons[0].closingCashDelta,-7500);
});

test('WorkspaceStore hypothetical scenarios never create real decisions or artifacts',t=>{
 const dir=mkdtempSync(join(tmpdir(),'csuite-phasec-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const store=new WorkspaceStore(join(dir,'workspace.sqlite'));
 try{
  const created=store.command({action:'create',name:'Scenario Org',context:'Fictional isolation check'});
  const orgId=created.organization.id;
  const before=store.open(orgId);
  store.scenarios.clock=()=>new Date('2026-01-15T12:00:00Z');
  const amount=value=>({value,unit:'USD-cent',provenance:'Fictional assumption'});
  const scenario=store.command({
   action:'createScenario',
   organizationId:orgId,
   contextRevision:1,
   startMonth:'2026-02',
   scenario:{kind:'hypothetical-cashflow-v1',months:3,assumptions:{openingCash:amount(5000),monthlyReceipts:amount(2000),monthlyPayments:amount(3000)},receiptDeclineBps:0,paymentIncreaseBps:0}
  });
  assert.ok(scenario.scenarioId.startsWith('hyp-'));
  const opened=store.open(orgId);
  assert.deepEqual(opened,before);
  assert.deepEqual(opened.artifacts,[]);
 }finally{store.close()}
});
