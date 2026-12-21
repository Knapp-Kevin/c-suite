import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {loadLibrary} from '../src/library.mjs';
import {assessBoardroom,compareCase,assessSavedCase,CRITERIA} from '../src/context-evaluation.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),library=await loadLibrary(root);
const {cases}=JSON.parse(await readFile(join(root,'benchmarks/context-cases.json')));
const model={id:'fixture/model:free',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
async function fixture(c,repetitions=1,withGap=false,provider='openrouter'){
 const local=provider==='ggcore';
 const selected=local?{...model,id:'local-chat',priceSource:'local-ipc'}:model;
 const complete=async({messages})=>{
  const prompt=messages[0].content;
  const content=prompt.startsWith('You select complete')?{skillIds:null}:
   prompt.includes('Return only JSON {"delegates"')?{delegates:[{id:'daniel',question:'What evidence supports the budget?'}]}:
   {answer:'Synthetic response only',artifacts:[],evidenceRequests:withGap&&prompt.includes("You are Daniel")?[{skillId:library.agents.get("daniel").skills[0].id,priority:"required",need:"Opening balance",reason:"Confirm runway",source:"principal"}]:[],
    ...(prompt.includes('ADAPTIVE CONTEXT CONTRACT')?{expandSkillIds:[],missingEvidence:[]}:{})};
  return {model:selected.id,text:JSON.stringify(content),...(local?{finished:true,usage:{completion_tokens:20}}:{usage:{prompt_tokens:123,completion_tokens:20,cost:0}})};
 };
 const {blind,...run}=await compareCase(c,{provider,model:selected,library,complete,repetitions,shuffle:false});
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
test('boardroom review separates direct-only modes, flags regressions, rejects mixed or missing data',async()=>{
 const packets=[];
 for(const c of cases){
  const [run,blind,reviews]=await fixture(c);
  packets.push({run,blind,reviews});
 }
 const report=assessBoardroom(cases,packets);
 assert.equal(report.trials,48);
 assert.deepEqual(report.candidates.map(c=>[c.mode,c.councilIncluded,c.pairs.length]),[
  ['indexed',false,9],['adaptive',false,9],['primer',true,10],['broker',true,10]]);
 assert.ok(report.candidates.every(c=>!c.eligibleWithinScope));
 assert.equal(report.disposition,'REVIEW_REQUIRED');
 assert.throws(()=>assessBoardroom(cases,packets.slice(1)));
 for(const field of ['sourceCommit','model','repetitions']){
  const altered=structuredClone(packets);
  altered[2].run[field]='other';
  assert.throws(()=>assessBoardroom(cases,altered),/Mixed evaluation/);
 }
 const item=packets[0],index=item.run.trials.findIndex(t=>t.mode==='indexed');
 item.reviews[index].criteria.tradeoffs.score=1;
 assert.deepEqual(assessBoardroom(cases,packets).candidates[0].pairs[0].reasons,['criterion-regression','no-token-saving']);
 item.reviews[index].hardStops.push('Unsupported claim');
 assert.ok(assessBoardroom(cases,packets).candidates[0].pairs[0].reasons.includes('hard-stop-or-reviewer-mismatch'));
 await mkdir(join(root,'local'),{recursive:true});
 const dir=await mkdtemp(join(root,'local','boardroom-'));
 try{
  const execute=()=>spawnSync(process.execPath,['tools/context-evaluation.mjs','assess-boardroom',dir],{cwd:root,encoding:'utf8'});
  assert.equal(execute().status,1);
  for(const {run,blind,reviews} of packets){
   const sub=join(dir,run.caseId);await mkdir(sub);
   for(const [name,value] of [['private-evidence',run],['blind-review',blind],['reviews',reviews]])
    await writeFile(join(sub,name+'.json'),JSON.stringify(value));
  }
  const r=execute();assert.equal(r.status,0,r.stderr);
  assert.deepEqual(JSON.parse(r.stdout),assessBoardroom(cases,packets));
  assert.doesNotMatch(r.stdout,/Synthetic response only|Synthetic test/);
  assert.equal(execute().status,1);
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('offline assessment rejects coordinated drift in the private officer and meeting receipts',async()=>{
 const local=join(root,'local');await mkdir(local,{recursive:true});
 const dir=await mkdtemp(join(local,'bindings-'));
 try{
  const [run,blind,reviews]=await fixture(cases[0]);
  for(const [name,value] of [['blind-review',blind],['reviews',reviews]])await writeFile(join(dir,name+'.json'),JSON.stringify(value));
  for(const change of [
   x=>x.skills[0].sourceTree='0'.repeat(40),
   x=>x.skills[0].promptSha256='0'.repeat(64),
   x=>x.personaSha256='0'.repeat(64),
   x=>x.preferenceDigest='0'.repeat(64),
   x=>x.skills.pop(),
   x=>x.availableSkills.push('unregistered')
  ]){
   const altered=structuredClone(run);
   const result=altered.trials.find(t=>t.mode==='full').result;
   change(result.receipts[0]);change(result.results[0].receipt);
   await writeFile(join(dir,'private-evidence.json'),JSON.stringify(altered));
   const cli=spawnSync(process.execPath,['tools/context-evaluation.mjs','assess',dir],{cwd:root,encoding:'utf8'});
   assert.equal(cli.status,1,String(change));
   assert.match(cli.stderr,/Library receipt mismatch/);
  }
 }finally{await rm(dir,{recursive:true,force:true})}
});

test('review cannot hide a recorded evidence gap or rewrite a delegated question',async()=>{
 const c=cases.find(c=>c.mode==='chair');
 const packet=await fixture(c,1,true);
 for(const change of ['request','assignment','phase']){
  const [run,blind,reviews]=structuredClone(packet);
  const t=run.trials.find(t=>t.mode==='full'),r=t.result;
  const officer=r.results[0],receipt=r.receipts.find(x=>x.agentId===officer.id);
  const visible=blind.cases.find(x=>x.id===t.id).responses[0];
  if(change==='assignment')officer.assignment=visible.assignment='Unrelated assignment';
  if(change==='phase')receipt.phase=officer.receipt.phase='synthesis';
  if(change==='request'){
   officer.evidenceRequests=[];
   visible.evidenceRequests=[];
  }
  assert.throws(()=>assessSavedCase(c,run,blind,reviews),/Meeting receipt mismatch/,change);
 }
});

test('council assessment requires the chair to preserve specialist blockers',async()=>{
 const c=cases.find(c=>c.mode==='chair'),[run,blind,reviews]=await fixture(c,1,true);
 assessSavedCase(c,run,blind,reviews);
 for(const t of run.trials){
  const chair=t.result.results.at(-1);
  assert.equal(chair.receipt.inheritedRequiredEvidence[0].officerId,'daniel');
  chair.receipt.inheritedRequiredEvidence=[];
  t.result.receipts.at(-1).inheritedRequiredEvidence=[];
  blind.cases.find(x=>x.id===t.id).responses.at(-1).inheritedRequiredEvidence=[];
 }
 assert.throws(()=>assessSavedCase(c,run,blind,reviews),/Meeting receipt mismatch/);
});

test('local evaluation uses the GG-CORE budget and preserves unknown cost and input usage',async()=>{
 const packets=[];
 for(const c of cases){
  const [run,blind,reviews]=await fixture(c,1,false,'ggcore');
  for(const t of run.trials){
   assert.equal(t.metrics.inputTokens,null);
   assert.equal(t.metrics.reportedCost,null);
   assert.ok(t.calls.every(x=>x.provider==='ggcore'&&x.finished));
   assert.ok(t.result.receipts.every(x=>x.provider==='ggcore'&&x.context.localBudget.remaining>=0));
  }
  packets.push({run,blind,reviews});
 }
 const report=assessBoardroom(cases,packets);
 assert.equal(report.provider,'ggcore');
 assert.equal(report.trials,48);
 assert.ok(report.candidates.every(x=>!x.eligibleWithinScope));
 const {run,blind,reviews}=packets[0];
 for(const patch of [{provider:'openrouter'},{cost:0},{finished:false}]){
  const copy=structuredClone(run);
  Object.assign(copy.trials[0].calls[0],patch);
  assert.throws(()=>assessSavedCase(cases[0],copy,blind,reviews));
 }
 packets[1].run.provider='openrouter';
 assert.throws(()=>assessBoardroom(cases,packets),/Mixed evaluation/);
});
