// Presentation-only speech queue. The caller owns trusted provider admission.
// Adapter speak must settle only when silent, including after signal.abort().
export function createVoiceQueue({ adapter, admission, profiles, onStatus = () => {} }) {
  const valid = admission?.providerId === adapter?.id &&
    admission?.approved === true && admission?.dataHandling === 'local-only' &&
    admission?.cost === 'zero' && admission?.remoteFallback === false &&
    typeof adapter?.speak === 'function';
  const voices = new Map(Object.entries(profiles ?? {}));
  let enabled = false, muted = false, rate = 1, active = null, activeOfficer = null, pending = [], fault = false;
  const status = () => ({admitted:valid,enabled,muted,rate,active:active!==null,activeOfficer,queued:pending.length,fault});
  const notify = () => {try{onStatus(status())}catch{}};
  function stop() {
    pending = [];
    active?.abort(); notify();
  }
  function disable() { enabled = false; stop(); }
  function drain() {
    if (!enabled || muted || fault || active || !pending.length) return;
    const item = pending.shift();
    const controller = new AbortController();
    active = controller; activeOfficer=item.officerId; notify();
    // Keep the lock until the adapter confirms silence, even after cancellation.
    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      return adapter.speak({ ...item, rate, signal: controller.signal });
    }).catch(() => {
      fault = true;
      disable();
    }).finally(() => { active = null; activeOfficer=null; notify(); drain(); });
  }
  return Object.freeze({
    enable(consent) {
      if (!valid || fault || consent !== true) return false;
      enabled = true; notify(); return true;
    },
    disable, stop,
    setMuted(value) { muted = value !== false; if (muted) stop(); else notify(); },
    setRate(value) {
      if (!Number.isFinite(value) || value < 0.5 || value > 2) return false;
      rate = value; notify(); return true;
    },
    enqueue({ officerId, text } = {}) {
      const voiceId = voices.get(officerId);
      if (!enabled || muted || fault || !valid || typeof voiceId !== 'string' || !voiceId ||
          typeof text !== 'string' || !text.trim() || text.length > 16000 || pending.length >= 16) return false;
      pending.push({ officerId, voiceId, text }); notify(); drain(); return true;
    },
    status
  });
}
