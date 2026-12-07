import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateCashflow, compareCashflow } from '../src/scenario-cashflow.mjs';
const amount = value => ({ value, unit: 'USD-cent', provenance: 'Fictional test assumption' });
const fixture = () => ({ kind: 'hypothetical-cashflow-v1', months: 3, assumptions: { openingCash: amount(10000), monthlyReceipts: amount(5000), monthlyPayments: amount(8000) }, receiptDeclineBps: 0, paymentIncreaseBps: 0 });
test('exact integer monthly projection and deterministic identity', () => {
  const input = fixture(); const a = simulateCashflow(input); const b = simulateCashflow(structuredClone(input));
  assert.deepEqual(a, b); assert.match(a.scenarioId, /^hyp-[a-f0-9]{64}$/);
  assert.deepEqual(a.timeline.map(x => x.closingCash), [7000, 4000, 1000]);
  assert.equal(a.firstNegativeMonth, null); assert.equal(a.hypothetical, true);
});
test('adverse alternatives report sensitivity and cash shortfall', () => {
  const result = compareCashflow(fixture(), [{ receiptDeclineBps: 2000 }, { paymentIncreaseBps: 2500 }]);
  assert.deepEqual(result.comparisons.map(x => x.result.closingCash), [-2000, -5000]);
  assert.deepEqual(result.comparisons.map(x => x.closingCashDelta), [-3000, -6000]);
  assert.deepEqual(result.comparisons.map(x => x.result.firstNegativeMonth), [3, 3]);
});
test('rounding is conservative and zero receipts remains valid', () => {
  const input = fixture(); input.assumptions.monthlyReceipts.value = 1; input.assumptions.monthlyPayments.value = 1;
  input.receiptDeclineBps = 1; input.paymentIncreaseBps = 1;
  const a = simulateCashflow(input); assert.equal(a.timeline[0].receipts, 0); assert.equal(a.timeline[0].payments, 2);
  input.receiptDeclineBps = 10000; assert.equal(simulateCashflow(input).timeline[0].receipts, 0);
});
test('invalid units, missing provenance, unsafe money and out-of-range sensitivity are rejected', () => {
  for (const mutate of [i => i.assumptions.openingCash.unit = 'USD', i => i.assumptions.openingCash.provenance = '', i => i.assumptions.openingCash.value = NaN, i => i.assumptions.openingCash.value = -1, i => i.assumptions.openingCash.value = 1.5, i => i.assumptions.openingCash.value = Number.MAX_SAFE_INTEGER, i => i.months = 61, i => i.receiptDeclineBps = 10001, i => i.kind = 'actual']) {
    const input = fixture(); mutate(input); assert.throws(() => simulateCashflow(input));
  }
});
test('immutable output, no source mutation, assumption provenance changes identity', () => {
  const input = fixture(); const snapshot = structuredClone(input); const a = simulateCashflow(input);
  assert.deepEqual(input, snapshot); assert.throws(() => a.timeline[0].closingCash = 0, TypeError);
  input.assumptions.openingCash.provenance = 'Different source';
  assert.notEqual(simulateCashflow(input).scenarioId, a.scenarioId);
  assert.equal(a.assumptions.openingCash.provenance, snapshot.assumptions.openingCash.provenance);
});
test('comparison denies duplicate scenarios, bounds alternatives and preserves horizon', () => {
  assert.throws(() => compareCashflow(fixture(), [{}]), /duplicate/);
  assert.throws(() => compareCashflow(fixture(), Array(21).fill({ receiptDeclineBps: 1 })), /alternatives/);
  assert.throws(() => compareCashflow(fixture(), [{ months: 2, receiptDeclineBps: 1 }]), /alternative fields/);
  assert.throws(() => compareCashflow(fixture(), [{ kind: 'actual' }]), /alternative fields/);
});
