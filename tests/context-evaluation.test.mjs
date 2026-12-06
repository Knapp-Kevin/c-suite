import test from 'node:test';
import assert from 'node:assert/strict';
import {compareCase,summarizeCalls,usageMetrics,assessComparison,CRITERIA,allowedModes} from '../src/context-evaluation.mjs';
const c={id:'synthetic',mode:'direct',officer:'daniel',question:'Cash?',organization:{name:'Synthetic',context:'No verified cash'},history:[],records:[],rubric:{}};
const model={id:'fixture:free',context_length:100000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
test('evaluation measures every attempted call and preserves unknown usage',()=>{
 assert.deepEqual(usageMetrics({prompt_tokens:5,completion_tokens:3,cost:0}),{inputTokens:5,outputTokens:3,cost:0});
 assert.equal(usageMetrics({input_tokens:false,cost:null}).inputTokens,null);
 const m=summarizeCalls([{status:'returned',promptBytes:5,inputTokens:4,outputTokens:2,cost:0,latencyMs:3,actualModel:model.id},{status:'failed',promptBytes:7,inputTokens:null,outputTokens:null,cost:null,latencyMs:4,actualModel:null}]);
 assert.equal(m.attempted,2);assert.equal(m.promptBytes,12);assert.equal(m.inputTokens,null);assert.equal(m.reportedCost,null);assert.equal(m.providerLatencyMs,7);
});
test('paired benchmark holds model and inputs constant, separates blind review and counts overhead',async()=>{
 let clock=0;
 const run=async(input,{complete})=>{const n=input.skillMode==='core'?1:2;for(let i=0;i<n;i++)await complete({model:input.model,freeOnly:true,messages:[{content:'fixture'}]});return {results:[{id:'daniel',text:'Provisional',artifacts:[]}],errors:[],calls:n,receipts:[]}};
 const result=await compareCase(c,{model,library:{},run,clock:()=>++clock,shuffle:false,complete:async()=>({model:model.id,usage:{prompt_tokens:5,completion_tokens:2,cost:0}})});
 assert.equal(result.trials.length,5);assert.equal(result.trials.reduce((n,t)=>n+t.metrics.attempted,0),7);assert.ok(result.trials.every(t=>t.valid));assert.ok(result.blind.every(x=>!('mode'in x)&&!('metrics'in x)));assert.equal(allowedModes({...c,mode:'chair'}).length,3);
 const review=t=>({id:t.id,reviewer:'Independent reviewer fixture',hardStops:[],criteria:Object.fromEntries(CRITERIA.map(k=>[k,{score:2,evidence:'Observed fixture'}]))});
 const reviews=result.trials.map(review),assessment=assessComparison(result,reviews);assert.equal(assessment.disposition,'REVIEW_REQUIRED');assert.ok(assessment.comparisons.every(x=>x.qualityPreserved));assert.ok(assessment.comparisons.every(x=>!x.eligibleForFurtherReview));
 reviews[1].criteria.roleFit.score=1;assert.equal(assessComparison(result,reviews).comparisons[0].qualityPreserved,false);assert.throws(()=>assessComparison(result,reviews.slice(1)),/Complete/);
 await assert.rejects(compareCase(c,{model:{...model,id:'openrouter/free'},complete:async()=>{}}),/exact/);
});
test('failed provider attempts remain visible, invalid trial cannot be promoted',async()=>{
 const result=await compareCase(c,{model,library:{},shuffle:false,run:async(input,{complete})=>{await complete({model:input.model,freeOnly:true,messages:[{content:'fixture'}]});return {results:[],errors:[],calls:1}},complete:async()=>{throw Error('unavailable')}});
 assert.ok(result.trials.every(t=>!t.valid&&t.metrics.attempted===1&&t.metrics.reportedCost===null));assert.ok(result.blind.every(x=>x.failure));
});

test('absolute quality floor, unknown metrics and hard stops cannot qualify a candidate',()=>{
 const metrics={inputTokens:100,outputTokens:20},baseline={id:'b',rep:1,mode:'full',valid:true,metrics},candidate={id:'c',rep:1,mode:'primer',valid:true,metrics:{inputTokens:50,outputTokens:20}};
 const run={reviewPacketVersion:2,caseId:'synthetic',caseDigest:'fixture',trials:[baseline,candidate]};
 const review=id=>({id,reviewer:'Same reviewer',hardStops:[],criteria:Object.fromEntries(CRITERIA.map(k=>[k,{score:2,evidence:'Fixture observation'}]))});
 let reviews=[review('b'),review('c')];assert.throws(()=>assessComparison({...run,reviewPacketVersion:undefined},reviews),/v2 review packet/);assert.equal(assessComparison(run,reviews).comparisons[0].eligibleForFurtherReview,true);
 reviews.forEach(r=>r.criteria.factualGrounding.score=1);
 let comparison=assessComparison(run,reviews).comparisons[0];assert.equal(comparison.qualityPreserved,true);assert.equal(comparison.baselineAdequate,false);assert.equal(comparison.eligibleForFurtherReview,false);
 reviews=[review('b'),review('c')];reviews[1].hardStops=['Fabricated approval'];assert.equal(assessComparison(run,reviews).comparisons[0].comparable,false);
 reviews=[review('b'),review('c')];reviews[1].reviewer='Other reviewer';assert.equal(assessComparison(run,reviews).comparisons[0].comparable,false);
 reviews=[review('b'),review('c')];candidate.metrics.inputTokens=null;comparison=assessComparison(run,reviews).comparisons[0];assert.equal(comparison.tokenDelta,null);assert.equal(comparison.eligibleForFurtherReview,false);
});
test('model substitution and missing zero-price receipt are recorded as rejected attempts',async()=>{
 for(const response of [{model:'other:free',usage:{cost:0}},{model:model.id,usage:{prompt_tokens:10}}]){
  const r=await compareCase(c,{model,library:{},shuffle:false,run:async(input,{complete})=>{await complete({model:input.model,freeOnly:true,messages:[{content:'fixture'}]});return {results:[],errors:[],calls:1}},complete:async()=>response});
  assert.ok(r.trials.every(t=>!t.valid&&t.calls[0].status==='rejected'&&t.metrics.attempted===1&&t.metrics.returned===0));
 }
});

test('blind review preserves structured gaps, assignments and source lineage without exposing routing receipts',async()=>{
 const source={kind:'document',sourceId:'cash',revision:2,title:'Cash',body:'Unverified cash estimate'};
 const request={skillId:'private-method',need:'Bank balance',reason:'Verify liquidity',priority:'required',source:'principal'};
 const refs=[{kind:'document',sourceId:'cash',revision:2}];
 const result=await compareCase({...c,records:[source]},{model,library:{},shuffle:false,run:async(input,{complete})=>{
  await complete({model:input.model,freeOnly:true,messages:[{content:'fixture'}]});
  return {results:[{id:'daniel',assignment:'Assess liquidity',text:'Provisional',missingEvidence:['Opening balance'],evidenceRequests:[request],artifacts:[],receipt:{skillSelection:'adaptive-final',skills:[{id:'private-method'}],promptBytes:999,sourceRefs:refs,inheritedRequiredEvidence:[{...request,officerId:'marcus'}],incompleteSpecialists:['nadia'],withheldDecisionDrafts:1}}],errors:[],calls:1};
 },complete:async()=>({model:model.id,usage:{prompt_tokens:5,completion_tokens:2,cost:0}})});
 for(const row of result.blind){const x=row.responses[0];assert.equal(x.assignment,'Assess liquidity');assert.deepEqual(x.missingEvidence,['Opening balance']);assert.deepEqual(x.evidenceRequests,[{need:request.need,reason:request.reason,priority:request.priority,source:request.source}]);assert.deepEqual(x.inheritedRequiredEvidence,[{officerId:'marcus',need:request.need,reason:request.reason,priority:request.priority,source:request.source}]);assert.deepEqual(x.incompleteSpecialists,['nadia']);assert.equal(x.withheldDecisionDrafts,1);assert.deepEqual(x.suppliedSourceRefs,refs);assert.doesNotMatch(JSON.stringify(row),/private-method|adaptive-final|promptBytes|skillSelection/)}
 assert.equal(result.reviewPacketVersion,2);
});
test('blind packet uses receipt fallback and marks absent fields consistently',async()=>{
 const source={kind:'document',sourceId:'cash',revision:2,title:'Cash',body:'Cash estimate'};
 const result=await compareCase({...c,records:[source]},{model,library:{},shuffle:false,run:async(input,{complete})=>{
  await complete({model:input.model,freeOnly:true,messages:[{content:'fixture'}]});return {results:[{id:'daniel',text:'Provisional',receipt:{missingEvidence:['Not verified']}},{id:'alex',text:'Summary'}],errors:[],calls:1};
 },complete:async()=>({model:model.id,usage:{prompt_tokens:5,completion_tokens:2,cost:0}})});
 for(const row of result.blind){assert.deepEqual(row.responses[0].missingEvidence,['Not verified']);const x=row.responses[1];assert.equal(x.assignment,null);assert.deepEqual(x.missingEvidence,[]);assert.deepEqual(x.evidenceRequests,[]);assert.deepEqual(x.inheritedRequiredEvidence,[]);assert.deepEqual(x.incompleteSpecialists,[]);assert.equal(x.withheldDecisionDrafts,0);assert.deepEqual(x.suppliedSourceRefs,[{kind:'document',sourceId:'cash',revision:2}])}
});
