// W1 artifact contract. Model payloads are proposals, never authority or verified evidence.
import {strictJson} from './strict-json.mjs';
const fail=()=>{throw Error('Invalid artifact proposal')};
const exact=(v,keys)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))fail()};
const text=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))fail();return v.trim()};
const common=['schemaVersion','type','title','evidenceStatus','sources'];
export const ARTIFACT_CONTRACT='Return only JSON {"answer":"substantive advisory response","artifacts":[]}. Propose at most three requested artifacts. Every artifact has schemaVersion:1, type:"document"|"decision"|"chart", title, evidenceStatus:"hypothetical"|"user-supplied"|"unverified", sources:[] (plain source descriptions, not authenticated). Documents and decision drafts add body (plain text). Charts add chartType:"line"|"bar", unit (one unit for all values), data:[{"label":"Jan","value":123}] (ordered distinct labels, finite numbers or null for missing; no remote data or code). Never claim approval, invent source verification or make up actual figures. Use hypothetical for invented example data. If data is unavailable, explain the gap or provide a clearly hypothetical scenario. Empty artifacts is valid.';
export function validateArtifacts(v){
 if(!Array.isArray(v)||v.length>3)fail();
 const result=v.map(a=>{
  if(!a||!['document','decision','chart'].includes(a.type)||a.schemaVersion!==1||!['hypothetical','user-supplied','unverified'].includes(a.evidenceStatus)||!Array.isArray(a.sources)||a.sources.length>8)fail();
  const shared={schemaVersion:1,type:a.type,title:text(a.title,160),evidenceStatus:a.evidenceStatus,sources:a.sources.map(s=>text(s,300))};
  if(a.type!=='chart'){exact(a,[...common,'body']);return {...shared,body:text(a.body,6000)}}
  exact(a,[...common,'chartType','unit','data']);
  if(!['line','bar'].includes(a.chartType)||!Array.isArray(a.data)||a.data.length<1||a.data.length>60)fail();
  const data=a.data.map(d=>{exact(d,['label','value']);if(d.value!==null&&(typeof d.value!=='number'||!Number.isFinite(d.value)||Math.abs(d.value)>1e15))fail();return {label:text(d.label,100),value:d.value}});
  if(new Set(data.map(d=>d.label)).size!==data.length||!data.some(d=>d.value!==null))fail();
  return {...shared,chartType:a.chartType,unit:text(a.unit,40),data};
 });
 if(JSON.stringify(result).length>16000)fail();return result;
}
export function parseArtifactReply(raw){const p=strictJson(raw);exact(p,['answer','artifacts']);return {answer:text(p.answer,16000),artifacts:validateArtifacts(p.artifacts)}}
