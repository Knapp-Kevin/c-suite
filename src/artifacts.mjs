// W1 artifact contract. Model payloads are proposals, never authority or verified evidence.
import {strictJson} from './strict-json.mjs';
const fail=()=>{throw Error('Invalid artifact proposal')};
const exact=(v,keys)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))fail()};
const text=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))fail();return v.trim()};
const common=['schemaVersion','type','title','evidenceStatus','sources'];
export const ARTIFACT_CONTRACT='Return only JSON {"answer":"substantive advisory response","artifacts":[]}. Propose at most three requested artifacts. Every artifact has schemaVersion:1, type:"document"|"decision"|"chart", title, evidenceStatus:"hypothetical"|"user-supplied"|"unverified", sources:[] (plain source descriptions, not authenticated). Documents and decision drafts add body (plain text). Charts add chartType:"line"|"bar"|"scatter"|"pie"|"stacked"|"waterfall", unit (one unit for all values), data:[{"label":"Jan","value":123}] (ordered distinct labels, finite numbers or null for missing; no remote data or code). Scatter additionally requires xUnit and a finite numeric x per row. Pie requires up to twelve distinct complete nonnegative parts of a meaningful whole, with positive total. Use actual values, not rounded shares. Stacked uses series (2–8 distinct names) and data rows {label,values:[number,...]} in series order, all complete nonnegative same-unit components. Waterfall uses ordinary label/value rows: first row opening balance, remaining rows signed changes; omit closing total because the application calculates it. Use safe integers in the declared unit for waterfall (e.g. cents); no missing values. Never claim approval, invent source verification or make up actual figures. Use hypothetical for invented example data. If data is unavailable, explain the gap or provide a clearly hypothetical scenario. Empty artifacts is valid.';
export function validateArtifacts(v){
 if(!Array.isArray(v)||v.length>3)fail();
 const result=v.map(a=>{
  if(!a||!['document','decision','chart'].includes(a.type)||a.schemaVersion!==1||!['hypothetical','user-supplied','unverified'].includes(a.evidenceStatus)||!Array.isArray(a.sources)||a.sources.length>8)fail();
  const shared={schemaVersion:1,type:a.type,title:text(a.title,160),evidenceStatus:a.evidenceStatus,sources:a.sources.map(s=>text(s,300))};
  if(a.type!=='chart'){exact(a,[...common,'body']);return {...shared,body:text(a.body,6000)}}
  exact(a,[...common,'chartType','unit','data',...(a.chartType==='scatter'?['xUnit']:a.chartType==='stacked'?['series']:[])]);
  if(!['line','bar','scatter','pie','stacked','waterfall'].includes(a.chartType)||!Array.isArray(a.data)||a.data.length<1||a.data.length>60)fail();
  const numeric=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e15;
  if(a.chartType==='stacked'){
   if(!Array.isArray(a.series)||a.series.length<2||a.series.length>8||a.data.length>30)fail();
   const series=a.series.map(s=>text(s,80));if(new Set(series).size!==series.length)fail();
   const data=a.data.map(d=>{exact(d,['label','values']);if(!Array.isArray(d.values)||d.values.length!==series.length||d.values.some(v=>!numeric(v)||v<0))fail();return {label:text(d.label,100),values:d.values.slice()}});
   if(new Set(data.map(d=>d.label)).size!==data.length)fail();
   return {...shared,chartType:a.chartType,unit:text(a.unit,40),series,data};
  }
  const data=a.data.map(d=>{exact(d,['label','value',...(a.chartType==='scatter'?['x']:[])]);if(d.value!==null&&!numeric(d.value))fail();if(a.chartType==='scatter'&&!numeric(d.x))fail();return {label:text(d.label,100),value:d.value,...(a.chartType==='scatter'?{x:d.x}:{})}});
  if(a.chartType==='waterfall'){if(data.length<2||data.length>30||data.some(d=>!Number.isSafeInteger(d.value)||d.label.toLowerCase()==='closing total'))fail();let running=0;for(const d of data){running+=d.value;if(!Number.isSafeInteger(running)||Math.abs(running)>1e15)fail()}}
  if(a.chartType==='pie'&&(data.length>12||data.some(d=>d.value===null||d.value<0)||data.reduce((n,d)=>n+d.value,0)<=0))fail();
  if(new Set(data.map(d=>d.label)).size!==data.length||!data.some(d=>d.value!==null))fail();
  return {...shared,chartType:a.chartType,unit:text(a.unit,40),...(a.chartType==='scatter'?{xUnit:text(a.xUnit,40)}:{}),data};
 });
 if(JSON.stringify(result).length>16000)fail();return result;
}
export function parseArtifactReply(raw){const p=strictJson(raw);exact(p,['answer','artifacts']);return {answer:text(p.answer,16000),artifacts:validateArtifacts(p.artifacts)}}
