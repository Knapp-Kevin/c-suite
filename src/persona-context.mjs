// Evaluation-only ICM projection. The full canonical persona remains the only production default.
import {createHash} from 'node:crypto';
import contract from '../agents/marcus/context/forecast.json' with {type:'json'};
const digest=value=>createHash('sha256').update(value).digest('hex');
const GUIDE='ICM evaluation: this is an exact, source-pinned subset of the canonical persona for forecast readiness only. Apply its supplied methods and mandatory controls. Other embedded persona sections may be deferred; separately supplied pinned skills remain available. Do not claim to apply a method whose instruction is absent. If the task requires an absent method, identify INSTRUCTION_GAP and return provisional advice. No external access or authority is granted.';
export const isForecastTask=task=>typeof task==='string'&&digest(task)==='68643a730438faa7a7dde522ad0cdebb4d7fe792e6ee1bf8664b428def644089';
export function projectForecastPersona(agent){
 if(agent?.id!=='marcus'||typeof agent.core!=='string'||digest(agent.core)!==contract.sourceSha256||Buffer.byteLength(agent.core)!==contract.sourceBytes)return null;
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
 const content=parts.join('')+'\n'+GUIDE;
 if(Buffer.byteLength(content)>=contract.sourceBytes)throw Error('Persona projection must reduce bytes');
 return {content,receipt:{id:contract.id,source:contract.source,sourceSha256:contract.sourceSha256,projectionSha256:digest(content),sections:contract.sections.map(s=>({...s})),selectedSourceBytes,deferredSourceBytes,deferredSections,fullBytes:contract.sourceBytes,loadedBytes:Buffer.byteLength(content)}};
}
