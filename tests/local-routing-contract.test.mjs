import test from 'node:test';
import assert from 'node:assert/strict';
import { routingSchema, translateRoutingCandidate } from '../research/local-routing-contract.mjs';

const ids = ['decision-record-steward', 'decision-tradeoff-workbench', 'claim-evidence-adjudicator'];
const candidate = (mode, skillIds) => JSON.stringify({ mode, skillIds });

test('candidate schema uses only the inspected closed-object, string-enum and array subset', () => {
  const schema = routingSchema(ids);
  assert.deepEqual(schema, { type:'object', properties:{ mode:{type:'string',enum:['full-core','selected']}, skillIds:{type:'array',items:{type:'string',enum:ids}} }, required:['mode','skillIds'],additionalProperties:false });
  assert.notEqual(schema.properties.skillIds.items.enum, ids);
});
test('explicit full-core maps to legacy null, not an empty selected stack', () => {
  assert.deepEqual(translateRoutingCandidate(candidate('full-core', []), ids), {skillIds:null});
  for (const raw of [candidate('full-core', [ids[0]]), candidate('selected', []), candidate('full-core', null)]) assert.throws(() => translateRoutingCandidate(raw,ids));
});
test('selected core and crossover IDs retain exact identity and order', () => {
  assert.deepEqual(translateRoutingCandidate(candidate('selected', [ids[2],ids[0]]),ids),{skillIds:[ids[2],ids[0]]});
});
test('unknown, duplicated, foreign and non-string method selections fail closed', () => {
  for (const selection of [['other-officer-only'],[ids[0],ids[0]],[42],[null],[{}]]) assert.throws(() => translateRoutingCandidate(candidate('selected',selection),ids));
});
test('malformed, conflicting and authority-bearing output is rejected', () => {
  for (const raw of ['null','[]','{}','{"mode":"selected","mode":"full-core","skillIds":[]}', '{"mode":"selected","skillIds":[],"authority":"approved"}', '{"mode":"other","skillIds":[]}', '{"mode":"full-core","skillIds":[]} trailing', ' '.repeat(65537)]) assert.throws(() => translateRoutingCandidate(raw,ids));
});
test('candidate cannot silently narrow a method inventory beyond enum bounds', () => {
  const seventeen = Array.from({length:17},(_,i)=>`skill-${i}`);
  for (const invalid of [[],[ids[0],ids[0]],['a.b'],['a'.repeat(65)],seventeen]) {
    assert.throws(() => routingSchema(invalid));
    assert.throws(() => translateRoutingCandidate(candidate('full-core',[]),invalid));
  }
  assert.equal(routingSchema(seventeen.slice(0,16)).properties.skillIds.items.enum.length,16);
});
test('method index changes invalidate a stale selected route', () => {
  const raw = candidate('selected',[ids[2]]);
  assert.deepEqual(translateRoutingCandidate(raw,ids),{skillIds:[ids[2]]});
  assert.throws(() => translateRoutingCandidate(raw,ids.slice(0,2)));
});
