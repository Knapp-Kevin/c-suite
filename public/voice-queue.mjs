// Presentation-only speech queue. The caller owns trusted provider admission.
// Adapter speak must settle only when silent, including after signal.abort().
export function createVoiceQueue({ adapter, admission, profiles }) {
  const valid = admission?.providerId === adapter?.id &&
    admission?.approved === true && admission?.dataHandling === 'local-only' &&
    admission?.cost === 'zero' && admission?.remoteFallback === false &&
    typeof adapter?.speak === 'function';
  const voices = new Map(Object.entries(profiles ?? {}));
  let enabled = false, muted = false, rate = 1, active = null, pending = [], fault = false;
  function stop() {
    pending = [];
    active?.abort();
  }
  function disable() { enabled = false; stop(); }
  function drain() {
    if (!enabled || muted || fault || active || !pending.length) return;
    const item = pending.shift();
    const controller = new AbortController();
    active = controller;
    // Keep the lock until the adapter confirms silence, even after cancellation.
    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      return adapter.speak({ ...item, rate, signal: controller.signal });
    }).catch(() => {
      fault = true;
      disable();
    }).finally(() => { active = null; drain(); });
  }
  return Object.freeze({
    enable(consent) {
      if (!valid || fault || consent !== true) return false;
      enabled = true; return true;
    },
    disable, stop,
    setMuted(value) { muted = value !== false; if (muted) stop(); },
    setRate(value) {
      if (!Number.isFinite(value) || value < 0.5 || value > 2) return false;
      rate = value; return true;
    },
    enqueue({ officerId, text } = {}) {
      const voiceId = voices.get(officerId);
      if (!enabled || muted || fault || !valid || typeof voiceId !== 'string' || !voiceId ||
          typeof text !== 'string' || !text.trim() || text.length > 16000 || pending.length >= 16) return false;
      pending.push({ officerId, voiceId, text }); drain(); return true;
    },
    status() { return { admitted: valid, enabled, muted, rate, active: active !== null, queued: pending.length, fault }; }
  });
}
