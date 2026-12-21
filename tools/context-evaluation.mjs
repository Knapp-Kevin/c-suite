import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import {selectSkills} from '../src/meeting.mjs';
import {loadLibrary,receipt} from '../src/library.mjs';
import {qualificationProvider} from '../src/qualification-provider.mjs';
import {assessBoardroom,compareCase,assessSavedCase,allowedModes,CRITERIA,planIcmSuite,runIcmSuite,assessIcmSuite} from '../src/context-evaluation.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),data=JSON.parse(await readFile(new URL('../benchmarks/context-cases.json',import.meta.url),'utf8'));
const icmCases=[JSON.parse(await readFile(new URL('../benchmarks/icm-case.json',import.meta.url),'utf8')),...JSON.parse(await readFile(new URL('../benchmarks/icm-adversarial-cases.json',import.meta.url),'utf8')).cases];
const standardCases=data.cases.slice();
data.cases.push(...icmCases);
const [action,id,model,out,reps='1',...extra]=process.argv.slice(2);
const local=resolve(root,'local');
function localPath(value){if(!value)throw Error('Local output path required');const path=resolve(root,value),r=relative(local,path);if(!r||r==='..'||r.startsWith('..'+sep)||resolve(local,r)!==path)throw Error('Use an output directory under ignored local/');return path}
async function save(path,value){await writeFile(path,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600})}
async function saveCase(dir,r,sha){
 const {blind,mapping,...evidence}=r;
 await save(resolve(dir,'blind-review.json'),{reviewPacketVersion:r.reviewPacketVersion,criteria:CRITERIA,scale:'0 absent/incorrect; 1 partial; 2 adequate; cite evidence; record hard stops',cases:blind});
 await save(resolve(dir,'private-evidence.json'),{...evidence,mapping,sourceCommit:sha,node:process.version,recordedAt:new Date().toISOString()});
}
// Compare private receipts with local pinned sources before writing any review.
// Benchmark inputs never carry principal preference overlays.
async function verifyBindings(packets){
 const library=await loadLibrary(root);
 for(const {run} of packets)for(const trial of run.trials)for(const row of trial.result.receipts){
  const agent=library.agents.get(row.agentId);
  const mismatch=()=>{throw Error('Library receipt mismatch: '+run.caseId+' / '+trial.mode)};
  if(!agent||!Array.isArray(row.skills)||!row.skills.length)mismatch();
  let selected;
  try{selected=selectSkills(agent,row.skills.map(skill=>skill.id))}catch{mismatch()}
  if(row.skillSelection==='full-stack'&&!isDeepStrictEqual(selected,agent.skills))mismatch();
  const expected=receipt(agent,[],selected);
  for(const [key,value] of Object.entries(expected))if(!isDeepStrictEqual(value,row[key]))mismatch();
 }
}
try{
 if(action==='plan-icm'){
  console.log(JSON.stringify(planIcmSuite(icmCases),null,2));
 }else if(action==='run-icm'){
  if(process.env.C_SUITE_EVAL_LIVE!=='1'||!id||!model||out!==undefined)throw Error('Explicit C_SUITE_EVAL_LIVE=1 required; run-icm EXACT_MODEL local/NEW_DIR');
  planIcmSuite(icmCases);
  const sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  if(execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim())throw Error('Use a clean checkout for trial evidence');
  const dir=localPath(model);await mkdir(local,{recursive:true,mode:0o700});await mkdir(dir,{mode:0o700});
  const {provider,adapter}=qualificationProvider(process.env),models=await adapter.models(),library=await loadLibrary(root);
  const result=await runIcmSuite(icmCases,{model:models.find(m=>m.id===id),provider,complete:adapter.complete,library,onCase:async r=>{
   const sub=resolve(dir,r.caseId);await mkdir(sub,{mode:0o700});await saveCase(sub,r,sha);
  }});
  await save(resolve(dir,'suite.json'),{...result,sourceCommit:sha,node:process.version,recordedAt:new Date().toISOString()});
  console.log(JSON.stringify(result,null,2));if(result.disposition==='HALTED_INVALID_TRIAL')process.exitCode=2;
 }else if(action==='plan'){
  console.log(JSON.stringify({fictional:true,criteria:CRITERIA,cases:data.cases.map(c=>({id:c.id,officer:c.officer,modes:allowedModes(c,{includeTaskCandidate:true}),maxCalls:allowedModes(c,{includeTaskCandidate:true}).length*6}))},null,2));
 }else if(action==='run'){
  if(extra.length||process.env.C_SUITE_EVAL_LIVE!=='1')throw Error('Explicit C_SUITE_EVAL_LIVE=1 required; run plan first');
  const c=data.cases.find(c=>c.id===id);if(!c||!model||!out||!['1','2','3'].includes(reps))throw Error('run CASE EXACT_MODEL local/NEW_DIR [1–3 repetitions]');
  const sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  if(execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim())throw Error('Use a clean checkout for trial evidence');
  const dir=localPath(out);await mkdir(local,{recursive:true,mode:0o700});await mkdir(dir,{mode:0o700});
  const {provider,adapter}=qualificationProvider(process.env),models=await adapter.models(),library=await loadLibrary(root);
  const r=await compareCase(c,{library,model:models.find(m=>m.id===model),provider,complete:adapter.complete,repetitions:Number(reps),includeTaskCandidate:true,stopOnInvalid:true});
  await saveCase(dir,r,sha);
  const valid=r.trials.length===allowedModes(c,{includeTaskCandidate:true}).length*Number(reps)&&r.trials.every(t=>t.valid);
  console.log(JSON.stringify({provider,caseId:id,trials:r.trials.length,attemptedCalls:r.trials.reduce((n,t)=>n+t.metrics.attempted,0),output:dir,disposition:valid?'AWAITING_INDEPENDENT_REVIEW':'HALTED_INVALID_TRIAL'}));if(!valid)process.exitCode=2;
 }else if(action==='assess-boardroom'){
  if(!id||model!==undefined)throw Error('assess-boardroom local/REVIEW_DIR');
  const dir=localPath(id),packets=[];
  for(const c of standardCases){
   const load=async name=>JSON.parse(await readFile(resolve(dir,c.id,name+'.json'),'utf8'));
   packets.push({run:await load('private-evidence'),blind:await load('blind-review'),reviews:await load('reviews')});
  }
  const result=assessBoardroom(standardCases,packets);
  await verifyBindings(packets);
  await save(resolve(dir,'boardroom-comparison.json'),result);
  console.log(JSON.stringify(result,null,2));
 }else if(action==='assess-icm'){
  if(!id||model!==undefined)throw Error('assess-icm local/SUITE_DIR');
  const dir=localPath(id),read=async path=>JSON.parse(await readFile(path,'utf8'));
  const suite=await read(resolve(dir,'suite.json')),packets=await Promise.all(icmCases.map(async c=>{
   const sub=resolve(dir,c.id);
   return {run:await read(resolve(sub,'private-evidence.json')),blind:await read(resolve(sub,'blind-review.json')),reviews:await read(resolve(sub,'reviews.json'))};
  }));
  const result=assessIcmSuite(icmCases,suite,packets);await verifyBindings(packets);await save(resolve(dir,'suite-comparison.json'),result);console.log(JSON.stringify(result,null,2));
 }else if(action==='assess'){
  const dir=localPath(id),run=JSON.parse(await readFile(resolve(dir,'private-evidence.json'),'utf8')),reviews=JSON.parse(await readFile(resolve(dir,'reviews.json'),'utf8'));
  const blind=JSON.parse(await readFile(resolve(dir,"blind-review.json"),"utf8"));
  const result=assessSavedCase(data.cases.find(c=>c.id===run.caseId),run,blind,reviews);await verifyBindings([{run}]);await save(resolve(dir,'comparison.json'),result);console.log(JSON.stringify(result,null,2));
 }else throw Error('Usage: assess-boardroom local/REVIEW_DIR | plan | plan-icm | run-icm EXACT_MODEL local/NEW_DIR | run CASE EXACT_MODEL local/NEW_DIR [1–3] | assess local/RUN_DIR | assess-icm local/SUITE_DIR');
}catch(e){console.error(e.message);process.exitCode=1}
