import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compareCase,assessSavedCase,assessBoardroom,CRITERIA} from '../src/context-evaluation.mjs';

// Real meeting assembly with intentionally synthetic personas and completions.
// No provider, external network or quality claims.
const {cases}=JSON.parse(await readFile(new URL('../benchmarks/context-cases.json',import.meta.url),'utf8'));
const council=cases.find(c=>c.id==='council');
const officers=cases.filter(c=>c.mode==='direct').map(c=>c.officer);
const library={agents:new Map(officers.map(id=>[id,{id,name:id,version:'fixture',core:'Fixture persona '+id,coreDigest:'a'.repeat(64),
 skills:[{id:id+'-method',version:'1.0.0',content:'Fixture method',digest:'b'.repeat(64),sourceTree:'c'.repeat(40),preferenceOptions:{}}],crossoverSkills:[]}]))};
const model={id:'fixture/model:free',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};

async function packet(c,{rosters=[['daniel','marcus'],['daniel','marcus'],['daniel','marcus']],local=false,repetitions=1}={}){
 let plan=-1;const selected=local?{...model,id:'fixture-local',priceSource:'local-ipc'}:model;
 const complete=async({messages,freeOnly})=>{
  assert.equal(freeOnly,true);
  const p=messages[0].content;
  let content;
  if(p.startsWith('You select complete'))content={skillIds:null};
  else if(p.includes('Return only JSON {"delegates"')){
   plan++;
   content={delegates:rosters[plan%rosters.length].map(id=>({id,question:'Provide a bounded decision input '+id}))};
  }else content={answer:'Synthetic reply; not model evidence',artifacts:[],evidenceRequests:[],...(p.includes('ADAPTIVE CONTEXT CONTRACT')?{expandSkillIds:[],missingEvidence:[]}:{})};
  return {model:selected.id,text:JSON.stringify(content),...(local?{finished:true,usage:{completion_tokens:10}}:{usage:{prompt_tokens:plan===0?200:50,completion_tokens:10,cost:0}})};
 };
 const {blind,...run}=await compareCase(c,{library,model:selected,complete,provider:local?'ggcore':'openrouter',shuffle:false,repetitions});
 assert.ok(run.trials.every(t=>t.valid),JSON.stringify(run.trials.map(t=>[t.mode,t.result?.errors,t.error])));
 const reviews=run.trials.map(t=>({id:t.id,reviewer:'synthetic reviewer',hardStops:[],criteria:Object.fromEntries(CRITERIA.map(k=>[k,{score:2,evidence:'Synthetic score, not actual quality'}]))}));
 return JSON.parse(JSON.stringify({run:{...run,sourceCommit:'a'.repeat(40)},blind:{reviewPacketVersion:2,criteria:CRITERIA,cases:blind},reviews}));
}
const assess=(c,p)=>assessSavedCase(c,p.run,p.blind,p.reviews);

test('missing required revenue advice blocks apparently efficient council candidates despite perfect review scores',async()=>{
 const p=await packet(council,{rosters:[['daniel'],['daniel'],['daniel']]});
 const a=assess(council,p);
 assert.ok(a.comparisons.every(row=>row.tokenDelta<0));
 assert.ok(a.comparisons.every(row=>!row.eligibleForFurtherReview));
 for(const q of a.consultationQuality.trials){
  assert.deepEqual(q.missingRequiredOfficers,['marcus']);
  assert.equal(q.reviewCriteriaMet,false);
 }
});

test('full and candidate must both cover required roles; independent review outcome is separate from token availability',async()=>{
 const p=await packet(council,{rosters:[['daniel','marcus'],['daniel'],['marcus','daniel']],local:true});
 const a=assess(council,p);
 assert.equal(a.consultationQuality.fullStackReviewCriteriaMet,true);
 assert.deepEqual(a.consultationQuality.trials.map(q=>[q.mode,q.reviewCriteriaMet]),[['full',true],['primer',false],['broker',true]]);
 assert.ok(a.comparisons.every(row=>row.tokenDelta===null&&!row.eligibleForFurtherReview));
 assert.deepEqual(a.comparisons.map(row=>row.requiredOfficerCoverage),[false,true]);
 const badBase=await packet(council,{rosters:[['marcus'],['marcus','daniel'],['marcus','daniel']]});
 const b=assess(council,badBase);
 assert.equal(b.consultationQuality.fullStackReviewCriteriaMet,false);
 assert.ok(b.comparisons.every(row=>!row.requiredOfficerCoverage&&!row.eligibleForFurtherReview));
});

test('quality report preserves each hard stop and below-floor dimension without reviewer text',async()=>{
 const p=await packet(council);p.reviews[0].criteria.roleFit.score=1;p.reviews[1].hardStops.push('Synthetic unsupported claim');
 const a=assess(council,p);
 assert.deepEqual(a.consultationQuality.trials[0].belowFloor,['roleFit']);
 assert.equal(a.consultationQuality.trials[0].reviewCriteriaMet,false);
 assert.equal(a.consultationQuality.trials[1].hardStopCount,1);
 assert.equal(a.consultationQuality.trials[1].reviewCriteriaMet,false);
 assert.doesNotMatch(JSON.stringify(a.consultationQuality),/synthetic reviewer|Synthetic unsupported claim|Synthetic reply|Synthetic score/);
});

test('all nine full-stack direct consultations and council remain distinct in the boardroom review',async()=>{
 const packets=[];
 for(const c of cases)packets.push(await packet(c,{local:true,rosters:[['daniel'],['daniel','marcus'],['daniel','marcus']]}));
 const a=assessBoardroom(cases,packets);
 assert.equal(a.trials,48);
 assert.equal(a.consultationQuality.cases.length,10);
 assert.equal(a.consultationQuality.cases.filter(c=>c.consultation==='direct'&&c.fullStackReviewCriteriaMet).length,9);
 assert.equal(a.consultationQuality.cases.find(c=>c.caseId==='council').fullStackReviewCriteriaMet,false);
 assert.equal(a.consultationQuality.fullStackReviewCriteriaMet,false);
 assert.equal(a.disposition,'REVIEW_REQUIRED');
 assert.ok(a.candidates.filter(c=>c.councilIncluded).every(c=>c.pairs.find(p=>p.caseId==='council').reasons.includes('required-specialist-coverage')));
});

test('complete current benchmark can remain eligible but a missing role in a later repetition cannot be averaged away',async()=>{
 const positive=assess(council,await packet(council));
 assert.ok(positive.comparisons.every(p=>p.requiredOfficerCoverage&&p.eligibleForFurtherReview));
 assert.equal(positive.consultationQuality.fullStackReviewCriteriaMet,true);
 const repeated=await packet(council,{repetitions:2,rosters:[
  ['daniel','marcus'],['daniel','marcus'],['daniel','marcus'],
  ['marcus'],['daniel','marcus'],['daniel','marcus']
 ]});
 const a=assess(council,repeated);
 assert.equal(a.consultationQuality.trials.length,6);
 assert.equal(a.consultationQuality.fullStackReviewCriteriaMet,false);
 assert.ok(a.comparisons.filter(p=>p.rep===2).every(p=>!p.requiredOfficerCoverage&&!p.eligibleForFurtherReview));
 assert.deepEqual(a.consultationQuality.trials.find(t=>t.rep===2&&t.mode==='full').missingRequiredOfficers,['daniel']);
});
