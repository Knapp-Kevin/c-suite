// Evaluation-only ICM projection. The full canonical persona remains the only production default.
import {createHash} from 'node:crypto';
import {strictJson} from './strict-json.mjs';
import contract from '../agents/marcus/context/forecast.json' with {type:'json'};
const digest=value=>createHash('sha256').update(value).digest('hex');
const GUIDE='ICM evaluation: this is an exact, source-pinned subset of the canonical persona for forecast readiness only. Apply its supplied methods and mandatory controls. Other embedded persona sections may be deferred; separately supplied pinned skills remain available. Do not claim to apply a method whose instruction is absent. If the task requires an absent method, request the full canonical persona using the response contract. No external access or authority is granted.';
export const isForecastTask=task=>typeof task==='string'&&digest(task)==='68643a730438faa7a7dde522ad0cdebb4d7fe792e6ee1bf8664b428def644089';
export const PERSONA_STATUS_GUIDE='PERSONA CONTEXT STATUS: Add personaContextStatus to the single JSON reply. Use "SUFFICIENT" only when the supplied instructions cover the task, and give the normal substantive answer and artifacts. If an additional embedded method or deferred skill is genuinely necessary, use "NEED_FULL_PERSONA" with answer:"" and artifacts:[]; the host can retry once with the full canonical persona and complete default skill stack. Preserve specific evidence requests in either response. Missing business evidence alone does not justify expansion. Do not request tools, data, permissions or another officer via this field.';
export function parsePersonaStatus(raw){
 const p=strictJson(raw);
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==3||!['answer','artifacts','personaContextStatus'].every(k=>Object.hasOwn(p,k))||!['SUFFICIENT','NEED_FULL_PERSONA'].includes(p.personaContextStatus)||typeof p.answer!=='string'||!Array.isArray(p.artifacts))throw Error('Invalid persona context status');
 if(p.personaContextStatus==='NEED_FULL_PERSONA'&&(p.answer!==''||p.artifacts.length))throw Error('Persona fallback cannot include a draft');
 return {status:p.personaContextStatus,raw:JSON.stringify({answer:p.answer,artifacts:p.artifacts})};
}
const matchesPins=(skills,pins)=>Array.isArray(skills)&&skills.length===pins.length&&skills.every((s,i)=>{const p=pins[i];return s?.id===p.id&&s.version===p.version&&s.sourceTree===p.sourceTree&&s.digest===p.sha256&&typeof s.content==='string'&&digest(s.content)===p.sha256});
const taskPins=()=>{const all=contract.requiredSkills.map(s=>s.id),{loaded,deferred}=contract.taskSkillCandidate;
 if(!loaded.length||!deferred.length||new Set([...loaded,...deferred]).size!==all.length||[...loaded,...deferred].length!==all.length||[...loaded,...deferred].some(id=>!all.includes(id)))throw Error('Incomplete task skill partition');
 return contract.requiredSkills.filter(s=>loaded.includes(s.id));
};
export function forecastTaskSkillIds(agent){
 if(!Array.isArray(agent?.skills))return null;
 const ids=taskPins().map(s=>s.id),selected=agent.skills.filter(s=>ids.includes(s.id));
 return projectForecastPersona(agent,selected,'task-stack')?ids:null;
}
export function projectForecastPersona(agent,skills=agent?.skills,deliveryMode='full-stack'){
 if(agent?.id!=='marcus'||typeof agent.core!=='string'||digest(agent.core)!==contract.sourceSha256||Buffer.byteLength(agent.core)!==contract.sourceBytes)return null;
 if(agent.coreDigest!==contract.sourceSha256||!matchesPins(agent.skills,contract.requiredSkills)||!['full-stack','task-stack'].includes(deliveryMode))return null;
 const pins=deliveryMode==='task-stack'?taskPins():contract.requiredSkills;
 if(!matchesPins(skills,pins))return null;
 const loadedSkillIds=pins.map(s=>s.id),deferredSkills=contract.requiredSkills.filter(s=>!loadedSkillIds.includes(s.id));
 const sectionIds=contract.sections.map(s=>s.id),dependencies=contract.dependencies.flatMap(d=>d.sections);
 if(new Set(sectionIds).size!==sectionIds.length||new Set(dependencies).size!==dependencies.length||dependencies.length!==sectionIds.length||dependencies.some(id=>!sectionIds.includes(id)))throw Error('Incomplete persona dependency contract');
 const lines=agent.core.match(/[^\n]*\n|[^\n]+$/g),parts=[],deferredSections=[];let last=0,selectedSourceBytes=0;
 const defer=(start,end)=>{if(start>end)return;const text=lines.slice(start-1,end).join('');deferredSections.push({startLine:start,endLine:end,sha256:digest(text),bytes:Buffer.byteLength(text)});};
 for(const section of contract.sections){
  if(!Number.isSafeInteger(section.startLine)||!Number.isSafeInteger(section.endLine)||section.startLine<=last||section.endLine<section.startLine||section.endLine>lines.length)throw Error('Invalid persona context section');
  const content=lines.slice(section.startLine-1,section.endLine).join('');
  if(digest(content)!==section.sha256)throw Error('Persona context section integrity mismatch');
  defer(last+1,section.startLine-1);parts.push(content);selectedSourceBytes+=Buffer.byteLength(content);last=section.endLine;
 }
 defer(last+1,lines.length);
 const deferredSourceBytes=deferredSections.reduce((n,s)=>n+s.bytes,0);
 if(selectedSourceBytes+deferredSourceBytes!==contract.sourceBytes)throw Error('Incomplete persona coverage');
 const content=parts.join('')+'\n'+GUIDE+(deliveryMode==='task-stack'?' One complete default skill is deferred for this task; request full recovery if its expertise is needed.':'');
 if(Buffer.byteLength(content)>=contract.sourceBytes)throw Error('Persona projection must reduce bytes');
 return {content,receipt:{id:contract.id,source:contract.source,sourceSha256:contract.sourceSha256,projectionSha256:digest(content),sections:contract.sections.map(s=>({...s})),selectedSourceBytes,deferredSourceBytes,deferredSections,dependencies:contract.dependencies.map(d=>({id:d.id,sections:[...d.sections]})),requiredSkills:contract.requiredSkills.map(s=>({...s})),deliveryMode,loadedSkills:pins.map(s=>({...s})),deferredSkills:deferredSkills.map(s=>({...s})),fullBytes:contract.sourceBytes,loadedBytes:Buffer.byteLength(content)}};
}
