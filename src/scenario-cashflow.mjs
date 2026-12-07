import { createHash } from 'node:crypto';

// Hypothetical cash-flow model only. No register, provider, or storage imports.
const fields = ['openingCash', 'monthlyReceipts', 'monthlyPayments'];
const MAX_CENTS = 1_000_000_000_000;
function integer(value, min, max, field) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new RangeError(field);
  return value;
}
function assumption(input, field) {
  if (input?.unit !== 'USD-cent' || typeof input.provenance !== 'string' ||
      !input.provenance.trim() || input.provenance.length > 500) throw new TypeError(field + ' unit/provenance');
  return { value: integer(input.value, 0, MAX_CENTS, field), unit: input.unit, provenance: input.provenance };
}
function freeze(value) {
  if (value && typeof value === 'object') { for (const child of Object.values(value)) freeze(child); Object.freeze(value); }
  return value;
}
function scale(cents, bps, roundUp) {
  const numerator = BigInt(cents) * BigInt(bps);
  return Number((numerator + (roundUp ? 9999n : 0n)) / 10000n);
}
export function simulateCashflow(input) {
  if (input?.kind !== 'hypothetical-cashflow-v1') throw new TypeError('scenario kind');
  const months = integer(input.months, 1, 60, 'months');
  const assumptions = Object.fromEntries(fields.map(key => [key, assumption(input.assumptions?.[key], key)]));
  const receiptDeclineBps = integer(input.receiptDeclineBps, 0, 10000, 'receiptDeclineBps');
  const paymentIncreaseBps = integer(input.paymentIncreaseBps, 0, 10000, 'paymentIncreaseBps');
  const canonical = { kind: input.kind, months, assumptions, receiptDeclineBps, paymentIncreaseBps };
  const scenarioId = 'hyp-' + createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
  const receipts = scale(assumptions.monthlyReceipts.value, 10000 - receiptDeclineBps, false);
  const payments = scale(assumptions.monthlyPayments.value, 10000 + paymentIncreaseBps, true);
  let cash = assumptions.openingCash.value;
  let firstNegativeMonth = null;
  const timeline = [];
  for (let month = 1; month <= months; month++) {
    cash += receipts - payments;
    if (cash < 0 && firstNegativeMonth === null) firstNegativeMonth = month;
    timeline.push({ month, receipts, payments, closingCash: cash });
  }
  return freeze({ scenarioId, ...canonical, hypothetical: true, unit: 'USD-cent', timeline, closingCash: cash, firstNegativeMonth });
}
export function compareCashflow(input, alternatives) {
  if (!Array.isArray(alternatives) || alternatives.length < 1 || alternatives.length > 20) throw new RangeError('alternatives');
  const baseline = simulateCashflow(input);
  const seen = new Set([baseline.scenarioId]);
  const comparisons = alternatives.map(alternative => {
    if (!alternative || typeof alternative !== 'object' || Array.isArray(alternative) ||
        Object.keys(alternative).some(key => !['assumptions', 'receiptDeclineBps', 'paymentIncreaseBps'].includes(key))) throw new TypeError('alternative fields');
    const result = simulateCashflow({ ...input, ...alternative });
    if (seen.has(result.scenarioId)) throw new Error('duplicate scenario');
    seen.add(result.scenarioId);
    return { result, closingCashDelta: result.closingCash - baseline.closingCash };
  });
  return freeze({ baseline, comparisons });
}
