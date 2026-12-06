// Provider prices are nonnegative finite decimal numbers, not coercible booleans or containers.
/** @param {unknown} v @returns {number|null} */
export function parsePrice(v){
 if(typeof v==='number')return Number.isFinite(v)&&v>=0?v:null;
 if(typeof v!=='string'||v.length>100||!/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v))return null;
 const n=Number(v);
 if(!Number.isFinite(n)||n<0)return null;
 // Do not turn a positive decimal into a free price via floating-point underflow.
 if(n===0&&/[1-9]/.test(v.split(/[eE]/)[0]))return null;
 return n;
}
/** @param {import("../types/contracts.js").PriceCandidate|null|undefined} m @returns {m is import("../types/contracts.js").PricedModel} */
export function knownPrice(m){
 const p=/** @type {Record<string,unknown>|null|undefined} */ (m?.pricing);
 return !!p&&typeof p==='object'&&!Array.isArray(p)&&['prompt','completion'].every(k=>Object.hasOwn(p,k)&&parsePrice(p[k])!==null)&&Object.values(p).every(v=>parsePrice(v)!==null);
}
/** @param {import("../types/contracts.js").PriceCandidate|null|undefined} m @returns {boolean} */
export function isFree(m){return knownPrice(m)&&typeof m.id==='string'&&(m.id.endsWith(':free')||m.id==='openrouter/free')&&Object.values(m.pricing).every(v=>parsePrice(v)===0)}
