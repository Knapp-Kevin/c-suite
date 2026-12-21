import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {loadLibrary} from '../src/library.mjs';
import {compareCase,assessSavedCase,CRITERIA} from '../src/context-evaluation.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),library=await loadLibrary(root);
const {cases}=JSON.parse(await readFile(join(root,'benchmarks/context-cases.json')));
const model={id:'fixture/model:free',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
async function fixture(c,repetitions=1){
 const complete=async({messages})=>{
  const prompt=messages[0].content;
  const content=prompt.startsWith('You select complete')?{skillIds:null}:
   prompt.includes('Return only JSON {"delegates"')?{delegates:[{id:'daniel',question:'What evidence supports the budget?'}]}:
   {answer:'Synthetic response only',artifacts:[],evidenceRequests:[],
    ...(prompt.includes('ADAPTIVE CONTEXT CONTRACT')?{expandSkillIds:[],missingEvidence:[]}:{})};
  return {model:model.id,text:JSON.stringify(content),usage:{prompt_tokens:123,completion_tokens:20,cost:0}};
 };
 const {blind,...run}=await compareCase(c,{model,library,complete,repetitions,shuffle:false});
 assert.ok(run.trials.every(t=>t.valid),JSON.stringify(run.trials.map(t=>[t.mode,t.result?.errors,t.error])));
 const reviews=run.trials.map(t=>({id:t.id,reviewer:'Synthetic test',hardStops:[],
  criteria:Object.fromEntries(CRITERIA.map(k=>[k,{score:2,evidence:'Fixture only'}]))}));
 return JSON.parse(JSON.stringify([{...run,sourceCommit:'a'.repeat(40)},{reviewPacketVersion:2,criteria:CRITERIA,cases:blind.reverse()},reviews]));
}
test('all nine officers and delegated council reconcile actual assembly with synthetic replies',async()=>{
 assert.equal(new Set(cases.filter(c=>c.mode==='direct').map(c=>c.officer)).size,9);
 assert.ok(cases.some(c=>c.mode==='chair'));
 for(const c of cases){
  const packet=await fixture(c);
  const assessment=assessSavedCase(c,...packet);
  assert.equal(assessment.comparisons.length,c.mode==='direct'?4:2);
  assert.ok(assessment.comparisons.every(x=>!x.eligibleForFurtherReview));
 }
});
test('cross-record inconsistencies and omitted repetitions cannot qualify',async()=>{
 const c=cases[0],data=await fixture(c,2);
 assert.equal(assessSavedCase(c,...data).comparisons.length,8);
 for(const change of [
  (r,b)=>b.cases[0].responses[0].text='Substituted advice',
  (r,b)=>b.cases[0].sourceInventory=[],
  r=>r.trials[1].metrics.inputTokens=1,
  r=>r.trials[1].result.routing.usage.prompt_tokens=1,
  r=>r.trials[1].result.routing.skillIds=[],
  r=>r.trials[1].result.routing.supplementalSkillIds=['unknown-method'],
  r=>r.trials[1].result.results[0].id='daniel',
  r=>r.trials[0].calls[0].cost=1,
  r=>r.trials[0].result.receipts[0].skills=[],
  r=>{for(const rows of [r.trials,r.mapping,r.order])[rows[1].mode,rows[2].mode]=[rows[2].mode,rows[1].mode]},
  r=>r.mapping.reverse(),
  r=>{for(const rows of [r.trials,r.mapping,r.order])rows[5].rep=1},
  r=>r.caseDigest='wrong',
  (r,b,v)=>v.pop()
 ]){
  const p=structuredClone(data);change(...p);
  assert.throws(()=>assessSavedCase(c,...p),String(change));
 }
});
test('assess CLI requires the reviewed packet and writes once',async()=>{
 const local=join(root,'local');await mkdir(local,{recursive:true});
 const dir=await mkdtemp(join(local,'decision-'));
 try{
  const [run,blind,reviews]=await fixture(cases[0]);
  const execute=()=>spawnSync(process.execPath,['tools/context-evaluation.mjs','assess',dir],{cwd:root,encoding:'utf8'});
  for(const [name,value] of [['private-evidence',run],['reviews',reviews]])await writeFile(join(dir,name+'.json'),JSON.stringify(value));
  assert.equal(execute().status,1);
  await writeFile(join(dir,'blind-review.json'),JSON.stringify(blind));
  const ok=execute();assert.equal(ok.status,0,ok.stderr);
  assert.deepEqual(JSON.parse(await readFile(join(dir,'comparison.json'))),assessSavedCase(cases[0],run,blind,reviews));
  assert.equal(execute().status,1);
 }finally{await rm(dir,{recursive:true,force:true})}
});
