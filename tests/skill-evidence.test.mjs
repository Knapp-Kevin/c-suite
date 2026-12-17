import test from 'node:test';
import assert from 'node:assert/strict';
import {INPUT_CARDS,activeInputCards,validateEvidenceRequests,splitEvidence,mergeEvidence} from '../src/skill-evidence.mjs';
import {contextPrimer,expandPrimer,prepareContext} from '../src/context-primer.mjs';
const card=INPUT_CARDS[0],skills=[card],request={skillId:card.id,need:'Current approved budget',reason:'Required for allocation',priority:'required',source:'principal'};
test('pinned intake cards and strict missing evidence contract',()=>{
 assert.equal(INPUT_CARDS.length,14);assert.equal(activeInputCards(skills).length,1);assert.deepEqual(activeInputCards([{...card,version:'unknown'}]),[]);
 assert.deepEqual(validateEvidenceRequests([request],skills),[request]);
 for(const x of [{...request,skillId:'other'},{...request,priority:'unknown'},{...request,source:'network'},{...request,need:''},{...request,url:'https://example.invalid'}])assert.throws(()=>validateEvidenceRequests([x],skills),/Invalid evidence request/);
 assert.throws(()=>validateEvidenceRequests([request,request],skills),/Invalid evidence request/);
 assert.deepEqual(splitEvidence(JSON.stringify({answer:'Provisional',evidenceRequests:[request]}),skills),{raw:'{"answer":"Provisional"}',requests:[request]});
 assert.equal(mergeEvidence([{...request,priority:'helpful'}],[request])[0].priority,'required');
});
test('lossless primer preserves facts, order, attribution and missing evidence',()=>{
 const repeated='Budget constraint: 40 units. '.repeat(100),payload={organization:{name:'A',context:repeated},principalQuestion:repeated,task:repeated,history:[{kind:'user',text:repeated},{kind:'officer',agentId:'daniel',text:'Contradiction: 25 units'}],peerReturns:[{id:'daniel',error:'Unavailable'},{id:'alex',text:repeated}],retrievedKnowledge:[{sourceId:'doc',revision:2,body:repeated}],knowledgeCoverage:{matched:2,omitted:1}};
 assert.deepEqual(expandPrimer(contextPrimer(payload)),payload);const x=prepareContext(payload,true);assert.equal(x.mode,'lossless-primer-v1');assert.ok(x.encodedBytes<x.baselineBytes);assert.equal(prepareContext(payload,false).mode,'full');assert.equal(prepareContext({...payload,organization:{name:'A',context:'x'},principalQuestion:'a',task:'b',history:[],peerReturns:[],retrievedKnowledge:[]},true).mode,'full-no-saving');
});
