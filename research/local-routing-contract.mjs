// Offline compatibility experiment for GG-CORE Campaign A's restricted schema.
// Not a runtime provider, router, model execution path, or authority boundary.
import { strictJson } from '../src/strict-json.mjs';

function validatedIds(ids) {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 16 ||
      ids.some(id => typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) ||
      new Set(ids).size !== ids.length) throw Error('Unsupported method index');
  return [...ids];
}

export function routingSchema(ids) {
  const allowed = validatedIds(ids);
  return {
    type: 'object',
    properties: {
      mode: { type: 'string', enum: ['full-core', 'selected'] },
      skillIds: { type: 'array', items: { type: 'string', enum: allowed } }
    },
    required: ['mode', 'skillIds'],
    additionalProperties: false
  };
}

// Convert only an explicitly valid hypothetical candidate to the existing
// C-Suite payload shape. Host must still apply its own method and evidence
// guards. Grammar conformance alone is insufficient; no silent fallback.
export function translateRoutingCandidate(raw, ids) {
  const allowed = new Set(validatedIds(ids));
  if (typeof raw !== 'string' || Buffer.byteLength(raw) > 65536) throw Error('Invalid routing output');
  const value = strictJson(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== 2 || !Object.hasOwn(value, 'mode') ||
      !Object.hasOwn(value, 'skillIds') || !Array.isArray(value.skillIds)) throw Error('Invalid routing output');
  if (value.mode === 'full-core' && value.skillIds.length === 0) return { skillIds: null };
  if (value.mode !== 'selected' || value.skillIds.length === 0 ||
      value.skillIds.length > allowed.size || value.skillIds.some(id => !allowed.has(id)) ||
      new Set(value.skillIds).size !== value.skillIds.length) throw Error('Invalid method selection');
  return { skillIds: [...value.skillIds] };
}
