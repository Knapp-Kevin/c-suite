// Offline candidate only. No transport, production selector, model admission or
// mutation. The frozen corpus, full reference prompt and protected data stay intact.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {budget} from '../src/local-context.mjs';
import {prepareContext,expandPrimer} from '../src/context-primer.mjs';
import {PERSONA_STATUS_GUIDE,parsePersonaStatus} from '../src/persona-context.mjs';
import {splitEvidence,mergeEvidence} from '../src/skill-evidence.mjs';
import {parseArtifactReply,validateArtifacts} from '../src/artifacts.mjs';
import {memoryCorpus,prepareMemoryEvaluation,inspectPlan} from './executive-memory-evaluation.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const contract=JSON.parse(await readFile(new URL('../benchmarks/executive-context-capacity.json',import.meta.url),'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');
const hash=v=>sha(JSON.stringify(v));
const need=(v,m)=>{if(!v)throw Error(m)};
const same=(a,b)=>hash(a)===hash(b);
const lanes=['full','lossless','references','task-stack'];
const envelope='Return only JSON {"answer":"substantive advisory response","artifacts":[],"evidenceRequests":[]}.';
const compactEnvelope='Return only JSON {"answer":"substantive advisory response","artifacts":[],"evidenceRequests":[],"personaContextStatus":"SUFFICIENT"}.';
const fullSkill=s=>'\n\nPINNED SKILL '+s.id+'@'+s.version+' (apply only when its activation conditions fit; no tools available)\n'+s.content;
const taskData=messages=>{const p=JSON.parse(messages[1].content);return p.schema==='executive-context-v1'?expandPrimer(p):p};
const uniqueReplace=(text,from,to)=>{const i=text.indexOf(from);need(i>=0&&text.indexOf(from,i+from.length)<0,'Nonunique or missing exact instruction block');return text.slice(0,i)+to+text.slice(i+from.length)};
function exactProfile(agent){
 const p=contract.profiles[agent.id];
 need(p&&sha(agent.core)===p.sourceSha256&&agent.coreDigest===p.sourceSha256&&Buffer.byteLength(agent.core)===p.sourceBytes,'Persona source pin mismatch');
 need(agent.skills.length===p.skills.length&&agent.skills.every((s,i)=>s.id===p.skills[i].id&&s.version===p.skills[i].version&&s.sourceTree===p.skills[i].sourceTree&&sha(s.content)===p.skills[i].sha256&&s.digest===p.skills[i].sha256),'Skill package pin mismatch');
 const lines=agent.core.match(/[^\n]*\n|[^\n]+$/g),memory=lines.findIndex(l=>/^### Memory and continuation\s*$/.test(l));
 let last=0;
 for(const r of p.deferredRanges){
  const content=lines.slice(r.startLine-1,r.endLine).join('');
  need(Number.isSafeInteger(r.startLine)&&Number.isSafeInteger(r.endLine)&&r.startLine>last&&r.endLine>=r.startLine&&r.endLine<=memory&&/^### [47]\.\d/.test(r.heading)&&lines[r.startLine-1].trimEnd()===r.heading&&/^#{1,3} /.test(lines[r.endLine])&&sha(content)===r.sha256&&Buffer.byteLength(content)===r.bytes&&r.rationale,'Deferred reference range mismatch');
  last=r.endLine;
 }
 const retained=lines.filter((_,i)=>!p.deferredRanges.some(r=>i+1>=r.startLine&&i+1<=r.endLine)).join('');
 need(sha(retained)===p.retainedSha256&&Buffer.byteLength(retained)+p.deferredRanges.reduce((n,r)=>n+r.bytes,0)===p.sourceBytes,'Incomplete source coverage');
 return {p,retained};
}
function boundTask(caseId,officer,phase,scored,data){
 const b=contract.bindings.find(b=>b.caseId===caseId&&b.officer===officer&&b.phase===phase&&b.scored===scored);
 need(b&&sha(data.task)===b.taskSha256&&sha(data.principalQuestion)===b.principalSha256,'Unreviewed task; retain canonical full context');
 return b;
}
// Conservative structured reference test. A historical business quote mentioning
// a skill is not itself an activation; a structured pin or request is.
function referencesSkill(node,id){
 if(Array.isArray(node))return node.some(v=>referencesSkill(v,id));
 if(!node||typeof node!=='object')return false;
 return Object.entries(node).some(([k,v])=>((/skill/i.test(k)||k==='id')&&(v===id||Array.isArray(v)&&v.includes(id)))||referencesSkill(v,id));
}
function compactPair(pair,agent,model,mode){
 const {p,retained}=exactProfile(agent),data=pair.map(r=>taskData(r.messages));
 const binding=boundTask(pair[0].caseId,agent.id,pair[0].phase,pair[0].scored,data[0]);
 boundTask(pair[0].caseId,agent.id,pair[0].phase,pair[0].scored,data[1]);
 const deferred=mode==='task-stack'?p.skills.filter(s=>s.deferReason&&!data.some(d=>referencesSkill(d,s.id))):[];
 return pair.map((row,i)=>{
  let messages=structuredClone(row.messages),system=messages[0].content;
  const changed=(mode==='references'||mode==='task-stack')&&(p.deferredRanges.length>0||deferred.length>0);
  if(changed){
   system=uniqueReplace(system,agent.core,retained);
   for(const pin of deferred){const skill=agent.skills.find(s=>s.id===pin.id);system=uniqueReplace(system,fullSkill(skill),'')}
   system=uniqueReplace(system,envelope,compactEnvelope);
   system+='\n\n'+PERSONA_STATUS_GUIDE+' Exact task-bound reference subset; all other source text and evidence input cards remain. Deferred reference headings: '+JSON.stringify(p.deferredRanges.map(r=>r.heading))+
    '. Deferred complete skills: '+JSON.stringify(deferred.map(s=>s.id+'@'+s.version))+'. Any deferred skill input card is an evidence checklist, not a loaded method. Never claim to have applied deferred instructions.';
  }
  if(mode!=='full'){
   const packed=prepareContext(data[i],true);
   if(packed.guide){const candidate=[{role:'system',content:system+'\n\n'+packed.guide},{role:'user',content:packed.content}];if(budget(model,candidate,3000).wireBytes<budget(model,[{role:'system',content:system},messages[1]],3000).wireBytes){messages=candidate}}
  }
  messages[0].content=messages[0].content===row.messages[0].content?system:messages[0].content;
  need(same(taskData(messages),data[i]),'Protected task packet changed');
  for(const skill of agent.skills)need(messages[0].content.includes(fullSkill(skill))===!deferred.some(d=>d.id===skill.id),'Whole-skill partition mismatch');
  const wire=budget(model,messages,3000);
  return {...row,messages,promptSha256:hash(messages),wire,fullPromptSha256:hash(row.messages),binding,
   deferredRanges:changed?p.deferredRanges:[],deferredSkills:deferred,requiresStatus:changed};
 });
}
function pairFromPreview(c,r,j,model){
 const q=r.prerequisitePrompts[j],expected=c.currentPeers[j],b=r.prerequisiteBudgets[j];
 need(q.officerId===expected.id&&q.phase==='response'&&q.task===expected.question,'Specialist preview binding mismatch');
 const baseline=q.baselineMessages,memory=q.memoryMessages;
 const a=taskData(baseline),{institutionalMemory,...shared}=taskData(memory);
 need(same(a,shared)&&hash(institutionalMemory)===q.packetSha256&&a.principalQuestion===c.question&&a.task===expected.question&&a.peerReturns.length===0&&a.history.length===0&&same(a.organization,c.organization),'Preview protected packet or task mismatch');
 need(hash(baseline)===q.baselinePromptSha256&&hash(memory)===q.memoryPromptSha256&&same(budget(model,baseline,3000),b.baseline)&&same(budget(model,memory,3000),b.memory),'Preview exact prompt mismatch');
 return ['baseline','memory'].map(arm=>({caseId:c.id,officer:expected.id,phase:'response',scored:false,arm,messages:arm==='baseline'?baseline:memory}));
}
const validLimit=m=>Number.isSafeInteger(m?.context_length)&&m.context_length>0;
export async function qualifyExecutiveCapacity({model}){
 need(validLimit(model),'Exact declared local context required');
 const reference=await prepareMemoryEvaluation({model:{...model,context_length:1000000},repetitions:1});
 return rebuildExecutiveCapacity({model,reference});
}
// Replay from the exact private reference (fixture record identities are unique
// to that preparation). No new source or context policy is selected.
export async function rebuildExecutiveCapacity({model,reference}){
 need(validLimit(model),'Exact declared local context required');
 const validated=inspectPlan(reference);
 need(same(validated.model,{...model,context_length:1000000})&&validated.repetitions===1,'Foreign reference model or repetition');
 const corpus=memoryCorpus(),library=await loadLibrary(root);
 need(contract.schema==='executive-context-capacity-v1'&&contract.corpusSha256===validated.corpusSha256&&contract.bindings.length===16&&new Set(contract.bindings.map(b=>JSON.stringify(b))).size===16,'Frozen capacity contract mismatch');
 const pairs=[];
 for(const c of corpus.cases){
  const r=validated.cases.find(r=>r.caseId===c.id);
  need(r.prerequisitePrompts?.length===(c.currentPeers??[]).length,'Exact prerequisite prompts required');
  for(let i=0;i<r.prerequisitePrompts.length;i++)pairs.push(pairFromPreview(c,r,i,validated.model));
  pairs.push(['baseline','memory'].map(arm=>{const t=validated.trials.find(t=>t.caseId===c.id&&t.arm===arm);return {caseId:c.id,officer:t.officer,phase:t.phase,scored:true,arm,messages:t.messages}}));
 }
 const results={};
 for(const mode of lanes){
  const trials=pairs.flatMap(pair=>compactPair(pair,library.agents.get(pair[0].officer),model,mode));
  const requiredContext=Math.max(...trials.map(t=>t.wire.wireBytes+t.wire.output+t.wire.reserve));
  results[mode]={requiredContext,fitCount:trials.filter(t=>t.wire.remaining>=0).length,total:trials.length,allFit:requiredContext<=model.context_length,trials};
 }
 need(results.full.requiredContext===validated.requiredContext,'Full reference boundary changed');
 const selected=lanes.find(m=>results[m].allFit)??null;
 // Recommendation is a rehearsal candidate, never an activation or quality result.
 return {schema:'executive-context-capacity-study-v1',corpusSha256:validated.corpusSha256,contractSha256:hash(contract),referencePlanSha256:reference.sha256,model:structuredClone(model),referenceContext:1000000,
  disposition:selected?'OFFLINE_REHEARSAL_CANDIDATE':'BLOCKED_COMPLETE_PLAN_CONTEXT',candidate:selected,quality:'NOT_MEASURED_LIVE',units:'conservative ChatML wire bytes + output + 2048 reserve',results,
  reviewReferences:validated.cases.map(c=>({caseId:c.caseId,references:c.references,packetSha256:c.packetSha256}))};
}
// Strict offline rehearsal of the existing response parser and one-shot full
// fallback. This does not call a model. Keep all earlier evidence requests.
export async function checkCapacityReply(args){return (await createCapacityReplyChecker())(args)}
// Reuse one integrity-checked library per offline batch, never a caller-supplied
// package set. The isolated checker still validates every prompt and budget.
export async function createCapacityReplyChecker(){
 const library=await loadLibrary(root);
 return ({model,trial,fullTrial,raw,fullRaw})=>{
 const skills=library.agents.get(trial.officer)?.skills;
 need(skills&&trial.caseId===fullTrial.caseId&&trial.officer===fullTrial.officer&&trial.phase===fullTrial.phase&&trial.arm===fullTrial.arm&&trial.scored===fullTrial.scored&&trial.fullPromptSha256===hash(fullTrial.messages)&&trial.promptSha256===hash(trial.messages)&&same(taskData(trial.messages),taskData(fullTrial.messages)),'Foreign fallback prompt');
 need(validLimit(model)&&model.priceSource==='local-ipc'&&Object.values(model.pricing??{}).every(x=>x===0||typeof x==='string'&&/^0(?:\.0+)?$/.test(x))&&Object.hasOwn(model.pricing??{},'prompt')&&Object.hasOwn(model.pricing??{},'completion')&&same(budget(model,trial.messages,3000),trial.wire)&&same(budget(model,fullTrial.messages,3000),fullTrial.wire),'Invalid fallback budget');
 need(trial.wire.remaining>=0,'Candidate does not fit declared context');
 const first=splitEvidence(raw,skills);
 const parsed=trial.requiresStatus?parsePersonaStatus(first.raw):{status:'SUFFICIENT',raw:first.raw};
 const deferredRequested=first.requests.some(r=>trial.deferredSkills.some(d=>d.id===r.skillId));
 if(parsed.status==='NEED_FULL_PERSONA'||deferredRequested){
  if(fullTrial.wire.remaining<0){need(fullRaw===undefined,'Full retry cannot fit declared context');return {disposition:'BLOCKED_FULL_FALLBACK_CONTEXT',answer:null,artifacts:[],evidenceRequests:first.requests}};
  if(fullRaw===undefined)return {disposition:'ONE_FULL_RETRY_REQUIRED',answer:null,artifacts:[],evidenceRequests:first.requests,messages:fullTrial.messages};
  const next=splitEvidence(fullRaw,skills),reply=parseArtifactReply(next.raw);validateArtifacts(reply.artifacts);
  return {disposition:'SYNTHETIC_FULL_REPLY_CHECKED',...reply,evidenceRequests:mergeEvidence(first.requests,next.requests)};
 }
 need(fullRaw===undefined,'Unsolicited fallback reply');
 const reply=parseArtifactReply(parsed.raw);validateArtifacts(reply.artifacts);
 return {disposition:'SYNTHETIC_REPLY_CHECKED',...reply,evidenceRequests:first.requests};
 };
}

// Summary-only CLI. Library API returns an exact private prompt plan for use by
// a separately admitted evaluation runner; never print prompts by default.
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 try{
  need(process.argv.length===3,'Usage: node tools/executive-context-capacity.mjs MODEL_CATALOG_ENTRY.json');
  const model=JSON.parse(await readFile(process.argv[2],'utf8')),s=await qualifyExecutiveCapacity({model});
  const {results,reviewReferences,...header}=s;
  console.log(JSON.stringify({...header,results:Object.fromEntries(Object.entries(results).map(([k,{trials,...m}])=>[k,{...m,totalWireBytes:trials.reduce((n,t)=>n+t.wire.wireBytes,0),perPhase:trials.map(t=>({caseId:t.caseId,officer:t.officer,phase:t.phase,scored:t.scored,arm:t.arm,wire:t.wire,deferredRanges:t.deferredRanges.map(d=>d.heading),deferredSkills:t.deferredSkills.map(d=>d.id)}))}]))},null,2));
  if(!s.candidate)process.exitCode=2;
 }catch(e){console.error(e.message);process.exitCode=1}
}
