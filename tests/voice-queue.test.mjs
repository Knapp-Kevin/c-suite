import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceQueue } from '../public/voice-queue.mjs';
const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture(overrides = {}) {
  const calls = [];
  const adapter = { id: 'synthetic', speak(request) {
    return new Promise((resolve, reject) => calls.push({ ...request, resolve, reject }));
  } };
  const admission = { providerId: 'synthetic', approved: true, dataHandling: 'local-only', cost: 'zero', remoteFallback: false, ...overrides };
  const queue = createVoiceQueue({ adapter, admission, profiles: { alex: 'fictional-a', nadia: 'fictional-n' } });
  return { queue, calls };
}
const alex = { officerId: 'alex', text: 'Exact <literal> text.' };
const nadia = { officerId: 'nadia', text: 'Different response.' };
test('denied, paid, remote, mismatched or missing consent never dispatches', async () => {
  for (const options of [{ approved: false }, { cost: 'paid' }, { dataHandling: 'remote' }, { remoteFallback: true }, { providerId: 'other' }]) {
    const { queue, calls } = fixture(options);
    assert.equal(queue.enable(true), false); assert.equal(queue.enqueue(alex), false);
    await tick(); assert.equal(calls.length, 0);
  }
  const { queue, calls } = fixture();
  assert.equal(queue.enable(false), false); assert.equal(queue.enqueue(alex), false);
  await tick(); assert.equal(calls.length, 0);
});
test('explicit opt-in preserves exact text, officer identity, order and speed without overlap', async () => {
  const { queue, calls } = fixture();
  assert.equal(queue.enable(true), true); assert.equal(queue.setRate(1.5), true);
  assert.equal(queue.enqueue(alex), true); assert.equal(queue.enqueue(nadia), true);
  await tick(); assert.equal(calls.length, 1);
  assert.equal(calls[0].voiceId, 'fictional-a'); assert.equal(calls[0].officerId, 'alex');
  assert.equal(calls[0].text, alex.text); assert.equal(calls[0].rate, 1.5);
  calls[0].resolve(); await tick(); assert.equal(calls.length, 2);
  assert.equal(calls[1].voiceId, 'fictional-n'); assert.equal(calls[1].text, nadia.text);
  calls[1].resolve(); await tick(); assert.equal(queue.status().active, false);
});
test('Stop aborts active speech and discards queued text; new speech waits for silence', async () => {
  const { queue, calls } = fixture(); queue.enable(true); queue.enqueue(alex); queue.enqueue(nadia);
  await tick(); queue.stop(); assert.equal(calls[0].signal.aborted, true); assert.equal(queue.status().queued, 0);
  queue.enqueue(nadia); await tick(); assert.equal(calls.length, 1);
  calls[0].resolve(); await tick(); assert.equal(calls.length, 2);
  calls[1].resolve(); await tick();
});
test('mute clears speech, unmute does not replay, disable cancels before dispatch', async () => {
  const { queue, calls } = fixture(); queue.enable(true); queue.enqueue(alex); queue.enqueue(nadia);
  await tick(); queue.setMuted(true); assert.equal(calls[0].signal.aborted, true);
  assert.equal(queue.enqueue(alex), false); calls[0].resolve(); await tick();
  queue.setMuted(false); await tick(); assert.equal(calls.length, 1);
  queue.enqueue(alex); queue.disable(); await tick(); assert.equal(calls.length, 1);
  assert.equal(queue.enqueue(alex), false);
});
test('provider rejection fails closed without fallback or retry', async () => {
  const { queue, calls } = fixture(); queue.enable(true); queue.enqueue(alex); queue.enqueue(nadia);
  await tick(); calls[0].reject(new Error('permission denied/offline')); await tick();
  assert.equal(queue.status().fault, true); assert.equal(queue.status().enabled, false);
  assert.equal(queue.status().queued, 0); assert.equal(queue.enable(true), false);
  assert.equal(queue.enqueue(nadia), false); assert.equal(calls.length, 1);
});
test('unknown identity, invalid text/rate and queue overflow are refused', async () => {
  const { queue, calls } = fixture(); queue.enable(true);
  for (const item of [{ officerId: 'unknown', text: 'x' }, { officerId: 'alex', text: ' ' }, { officerId: 'alex', text: 'x'.repeat(16001) }]) assert.equal(queue.enqueue(item), false);
  for (const rate of [NaN, Infinity, 0, 3, '1']) assert.equal(queue.setRate(rate), false);
  assert.equal(queue.enqueue(alex), true);
  for (let i = 0; i < 16; i++) assert.equal(queue.enqueue(nadia), true);
  assert.equal(queue.enqueue(nadia), false); await tick(); queue.disable(); calls[0].resolve(); await tick();
  assert.equal(calls.length, 1);
});
