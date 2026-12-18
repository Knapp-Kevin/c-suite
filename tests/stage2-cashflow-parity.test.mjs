import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {simulateCashflow,compareCashflow} from '../src/scenario-cashflow.mjs';

test('Stage 2 native Rust cash-flow kernel matches JS scenarioId, integer-cent math, bounds, and sensitivity',async()=>{
 const sample={
  kind:'hypothetical-cashflow-v1',
  months:6,
  assumptions:{
   openingCash:{value:10000000,unit:'USD-cent',provenance:'Q4 cash balance'},
   monthlyReceipts:{value:4500000,unit:'USD-cent',provenance:'Q4 MRR'},
   monthlyPayments:{value:6200000,unit:'USD-cent',provenance:'Q4 payroll & cloud'}
  },
  receiptDeclineBps:1500,
  paymentIncreaseBps:500
 };
 const res=simulateCashflow(sample);
 assert.equal(res.scenarioId,'hyp-7896e1c7c7b1f5e6113958c94e3698099d5f3c8125dea6c2f2bfcbf0aedee1f5');
 assert.equal(res.closingCash,-6110000);
 assert.equal(res.firstNegativeMonth,4);
 assert.equal(res.timeline[0].receipts,3825000);
 assert.equal(res.timeline[0].payments,6510000);
 assert.equal(res.timeline[0].closingCash,7315000);

 const cmp=compareCashflow(sample,[{receiptDeclineBps:0,paymentIncreaseBps:0}]);
 assert.equal(cmp.comparisons[0].closingCashDelta,5910000);

 const zero=simulateCashflow({
  ...sample,
  assumptions:{
   openingCash:{value:0,unit:'USD-cent',provenance:'Q4 cash balance'},
   monthlyReceipts:{value:0,unit:'USD-cent',provenance:'Q4 MRR'},
   monthlyPayments:{value:0,unit:'USD-cent',provenance:'Q4 payroll & cloud'}
  }
 });
 assert.equal(zero.closingCash,0);
 assert.equal(zero.firstNegativeMonth,null);

 const rs=await readFile(new URL('../src-tauri/src/scenario_cashflow.rs',import.meta.url),'utf8');
 assert.ok(rs.includes(res.scenarioId),'Rust parity test must assert exact canonical scenarioId');
 assert.ok(rs.includes('-6_110_000'));
 assert.ok(rs.includes('5_910_000'));

 const outDir=mkdtempSync(join(tmpdir(),'csuite-rustc-'));
 try{
  execFileSync('rustc',[
   '--edition','2021','--crate-type','lib','--emit=metadata',
   '-D','warnings',
   'src-tauri/src/scenario_cashflow.rs',
   '-o',join(outDir,'scenario_cashflow.rmeta')
  ],{cwd:new URL('../',import.meta.url),encoding:'utf8'});
 }finally{
  rmSync(outDir,{recursive:true,force:true});
 }
});
