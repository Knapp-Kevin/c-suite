import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,scoreRoute,compareRoutes,normalizeHostedRoute} from '../research/skill-selection-benchmark.mjs';
const selected=skillIds=>JSON.stringify({mode:'selected',skillIds});
const full=JSON.stringify({mode:'full-core',skillIds:[]});
const by=id=>cases.find(c=>c.id===id);
const inventory={core:['decision-record-steward','decision-tradeoff-workbench'],crossover:['statement-variance-reviewer','claim-evidence-adjudicator']};
test('corpus covers nine officers twice with distinct IDs and explicit rationale',()=>{
 assert.equal(cases.length,18);assert.equal(new Set(cases.map(c=>c.id)).size,18);
 const counts=Object.groupBy(cases,c=>c.officer);assert.equal(Object.keys(counts).length,9);
 assert.ok(Object.values(counts).every(group=>group.length===2));assert.ok(cases.every(c=>c.rationale&&c.required.length));
});
test('full core does not cover a required crossover',()=>{
 const r=scoreRoute(by('alex-portfolio'),inventory,full);assert.equal(r.covered,false);assert.deepEqual(r.missing,['statement-variance-reviewer']);
});
test('exact sufficient selection and legitimate additional methods are allowed',()=>{
 const c=by('alex-portfolio');assert.equal(scoreRoute(c,inventory,selected(c.required)).covered,true);assert.equal(scoreRoute(c,inventory,selected([...c.required,'claim-evidence-adjudicator'])).covered,true);
});
test('invalid, duplicate, foreign or authority-bearing routes fail closed',()=>{
 for(const raw of [selected([]),selected(['outside']),selected([inventory.core[0],inventory.core[0]]),'null','{"mode":"full-core","skillIds":[],"approval":true}'])assert.equal(scoreRoute(by('alex-record'),inventory,raw).valid,false);
});
test('ambiguous case requires explicit full-core selection',()=>{
 const c=by('morgan-ambiguous'),i={core:['decision-record-steward'],crossover:[]};assert.equal(scoreRoute(c,i,full).covered,true);assert.equal(scoreRoute(c,i,selected(i.core)).covered,false);
});
test('stale oracle/index mismatch is an error, not a model failure',()=>{
 assert.throws(()=>scoreRoute(by('alex-portfolio'),{core:inventory.core,crossover:[]},full),/Case\/index mismatch/);
});
test('missing business evidence does not excuse missing mandatory methods',()=>{
 const c=by('daniel-variance'),i={core:['statement-variance-reviewer'],crossover:['decision-tradeoff-workbench']};assert.equal(scoreRoute(c,i,selected(i.crossover)).covered,false);assert.equal(scoreRoute(c,i,full).covered,true);
});
test('paired route coverage never approves quality or fabricates cost',()=>{
 const c=by('alex-portfolio'),good=selected(c.required),hosted=JSON.stringify({skillIds:c.required}),hostedFull='{"skillIds":null}';const both=compareRoutes(c,inventory,hosted,good);assert.equal(both.eligibleForWorkProductReview,true);assert.equal(both.disposition,'ROUTING_ONLY');assert.equal(both.cost,null);assert.equal(compareRoutes(c,inventory,hostedFull,good).eligibleForWorkProductReview,false);assert.equal(compareRoutes(c,inventory,hosted,full).eligibleForWorkProductReview,false);
});
test('hosted and experimental wire shapes remain distinct and strict',()=>{
 assert.equal(normalizeHostedRoute('{"skillIds":null}'),full);assert.equal(normalizeHostedRoute('{"skillIds":["decision-record-steward"]}'),selected([inventory.core[0]]));
 for(const raw of [full,'{"skillIds":null,"skillIds":[]}','{"skillIds":null,"approval":true}','{"skillIds":false}',null])assert.equal(normalizeHostedRoute(raw),null);
});
test('invalid inventory is rejected independently of output',()=>{
 for(const i of [{core:[],crossover:[]},{core:inventory.core,crossover:[inventory.core[0]]},{core:null,crossover:[]}])assert.throws(()=>scoreRoute(by('alex-record'),i,full));
});
