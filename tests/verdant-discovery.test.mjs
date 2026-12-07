import test from 'node:test';
import assert from 'node:assert/strict';
import { selectKnowledge } from '../src/knowledge.mjs';

// Research-only pre-logit lexical probe. Not Verdant execution or a provider.
// Source inspected: afflom/verdant-engine@9d22f5ac364db8352d12434e1c9c3dbed65ac6c9,
// crates/verdant-core/src/observer_language.rs (MIT OR Apache-2.0).
// ASCII tokenization, stop words, simple plural handling, overlap and tie order.
// No tensor kernel, dialogue classifier, domain construction, or world mutation.
const stops = new Set('the and for with that this from into what where who how which when why are is was were does do did can has have about tell me you your please one two que donde quien como quel quelle est les des une para del'.split(' '));
function tokens(text) {
  return text.replace(/[A-Z]/g, c => c.toLowerCase()).split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !stops.has(w)).map(w => w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
}
function lexicalProbe(rows, question) {
  const query = new Set(tokens(question));
  return rows.map((row, index) => ({ id: row.sourceId, index, overlap: tokens(row.body).filter(w => query.has(w)).length }))
    .filter(x => x.overlap > 0).sort((a, b) => b.overlap - a.overlap || a.index - b.index).map(x => x.id);
}
const record = (sourceId, body, title = 'Record') => ({ kind: 'document', sourceId, revision: 1, title, body });
const baseline = (rows, question) => selectKnowledge(rows, question).records.map(r => r.sourceId);

test('plural normalization recovers a literal singular missed by baseline', () => {
  const rows = [record('invoice', 'An invoice is due.')];
  assert.deepEqual(baseline(rows, 'What invoices?'), []);
  assert.deepEqual(lexicalProbe(rows, 'What invoices?'), ['invoice']);
});
test('ASCII-only tokenization loses a Japanese exact match preserved by baseline', () => {
  const rows = [record('sales', '売上')];
  assert.deepEqual(baseline(rows, '売上'), ['sales']);
  assert.deepEqual(lexicalProbe(rows, '売上'), []);
});
test('repeated matching words outrank a more specific passage in overlap probe', () => {
  const rows = [record('noise', 'cash cash cash'), record('specific', 'cash runway', 'Cash runway')];
  assert.deepEqual(baseline(rows, 'cash runway'), ['specific', 'noise']);
  assert.deepEqual(lexicalProbe(rows, 'cash runway'), ['noise', 'specific']);
});
test('lexical overlap cannot resolve a contradictory cash restriction', () => {
  const rows = [record('a', 'cash reserve is not unrestricted'), record('b', 'cash reserve is unrestricted')];
  assert.deepEqual(baseline(rows, 'Is cash reserve unrestricted?'), ['a', 'b']);
  assert.deepEqual(lexicalProbe(rows, 'Is cash reserve unrestricted?'), ['a', 'b']);
  assert.deepEqual(lexicalProbe(rows.slice().reverse(), 'Is cash reserve unrestricted?'), ['b', 'a']);
});
test('both mechanisms return no candidates for disjoint content', () => {
  const rows = [record('a', 'Quarterly insurance premium')];
  assert.deepEqual(baseline(rows, 'What is payroll?'), []);
  assert.deepEqual(lexicalProbe(rows, 'What is payroll?'), []);
});
test('body-only passage mapping drops baseline title evidence', () => {
  const rows = [record('a', 'Revised in July', 'Liquidity runway')];
  assert.deepEqual(baseline(rows, 'Liquidity runway'), ['a']);
  assert.deepEqual(lexicalProbe(rows, 'Liquidity runway'), []);
});
test('overlap can retrieve a passage that does not answer the question', () => {
  const rows = [record('a', 'Cash reserve must be monitored')];
  assert.deepEqual(baseline(rows, 'What is the cash reserve amount?'), ['a']);
  assert.deepEqual(lexicalProbe(rows, 'What is the cash reserve amount?'), ['a']);
});
test('candidate lexical hits alone do not preserve baseline exclusion or coverage bounds', () => {
  const rows = Array.from({ length: 6 }, (_, i) => record(String(i), 'Cash runway'));
  const packet = selectKnowledge(rows, 'cash runway', { exclude: [rows[0]] });
  assert.deepEqual(packet.records.map(r => r.sourceId), ['1', '2', '3', '4']);
  assert.equal(packet.matched, 5); assert.equal(packet.omitted, 1);
  assert.deepEqual(lexicalProbe(rows, 'cash runway'), ['0', '1', '2', '3', '4', '5']);
});
