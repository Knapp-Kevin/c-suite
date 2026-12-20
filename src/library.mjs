import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative,sep} from 'node:path';
import {strictJson} from './strict-json.mjs';
const digest=(algorithm,value)=>createHash(algorithm).update(value).digest('hex');
export const sha256=value=>digest('sha256',value);
export function gitBlob(bytes){return digest('sha1',Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes]));}
// Reconstruct the exact Git tree for the registry's regular, non-executable
// package files. The registry contract uses 100644 for every file, independent
// of Windows/POSIX checkout permissions; directories have Git mode 40000.
export function gitPackageTree(files){
 if(!Array.isArray(files)||!files.length)throw Error('Invalid package file manifest');
 const root=new Map();
 for(const f of files){
  if(typeof f?.path!=='string'||typeof f.gitBlobSha1!=='string'||!/^[a-f0-9]{40}$/.test(f.gitBlobSha1)||f.path.includes('\\')||f.path.includes('\0'))throw Error('Invalid package file manifest');
  const parts=f.path.split('/');
  if(parts.some(x=>!x||x==='.'||x==='..'))throw Error('Invalid package file manifest');
  let dir=root;
  for(const part of parts.slice(0,-1)){
   if(!dir.has(part))dir.set(part,new Map());
   if(!(dir.get(part) instanceof Map))throw Error('Conflicting package paths');
   dir=dir.get(part);
  }
  const name=parts.at(-1);
  if(dir.has(name))throw Error('Duplicate or conflicting package path');
  dir.set(name,f.gitBlobSha1);
 }
 const tree=dir=>{
  const entries=[...dir].map(([name,value])=>({name,value,sub:value instanceof Map})).sort((a,b)=>Buffer.compare(Buffer.from(a.name+(a.sub?'/':'')),Buffer.from(b.name+(b.sub?'/':''))));
  const bytes=Buffer.concat(entries.map(({name,value,sub})=>Buffer.concat([Buffer.from((sub?'40000':'100644')+' '+name+'\0'),Buffer.from(sub?tree(value):value,'hex')])));
  return digest('sha1',Buffer.concat([Buffer.from('tree '+bytes.length+'\0'),bytes]));
 };
 return tree(root);
}
const json=async p=>strictJson(await readFile(p,'utf8'));
const slug=/^[a-z][a-z0-9-]{0,79}$/;
function inside(root,p){const f=resolve(root,p),r=relative(root,f);if(!r||r==='..'||r.startsWith('..'+sep))throw Error('Unsafe path');return f}
async function list(root,dir=root){let files=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,e.name);if(e.isDirectory())files.push(...await list(root,p));else if(e.isFile())files.push(relative(root,p).split(sep).join('/'));else throw Error('Nonregular package file')}return files.sort()}
export async function loadLibrary(root){
 const registry=await json(resolve(root,'skills/registry.json')),stacks=await json(resolve(root,'agents/stacks.json'));
 if(registry.schemaVersion!==1||stacks.schemaVersion!==1)throw Error('Unsupported manifest');
 const crossover=await json(resolve(root,'agents/crossover.json'));
 if(crossover.schemaVersion!==1||!crossover.agents||Object.keys(crossover.agents).sort().join(',')!==Object.keys(stacks.agents).sort().join(','))throw Error('Invalid crossover index');
 const integrity=await json(resolve(root,'agents/integrity.json'));
 if(integrity.schemaVersion!==1)throw Error('Unsupported agent integrity manifest');
 const packages=new Map(),agents=new Map();
 for(const p of registry.packages){
  const key=p.id+'@'+p.version;
  if(!slug.test(p.id)||!/^\d+\.\d+\.\d+$/.test(p.version)||!/^[a-f0-9]{40}$/.test(p.sourceTree)||p.executable!==false||p.path!=='skills/packages/'+p.id+'/'+p.version||packages.has(key))throw Error('Invalid package: '+key);
  if(gitPackageTree(p.files)!==p.sourceTree)throw Error('Skill package tree mismatch: '+key);
  const dir=inside(root,p.path),actual=await list(dir),expected=p.files.map(x=>x.path).sort();
  if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Incomplete package: '+key);
  for(const f of p.files)if(gitBlob(await readFile(inside(dir,f.path)))!==f.gitBlobSha1)throw Error('Skill integrity mismatch: '+f.path);
  if(!p.entrypoints.length||p.entrypoints.some(x=>!actual.includes(x)||!x.endsWith('.md')))throw Error('Invalid skill entrypoint');
  const content=(await Promise.all(p.entrypoints.map(x=>readFile(inside(dir,x),'utf8')))).join('\n\n');
  const preferenceOptions={};
  if(actual.includes('preferences/schema.json')){
   const schema=await json(inside(dir,'preferences/schema.json')),props=schema.properties;
   if(schema.type!=='object'||schema.additionalProperties!==false||props?.skill_id?.const!==p.id)throw Error('Unsupported preference schema: '+key);
   if(props?.schema_version?.const===1){
    if(props?.base_skill_version?.const!==p.version||props?.preferences?.additionalProperties!==false||!props.scope?.enum?.includes('user-local'))throw Error('Unsupported preference schema: '+key);
    for(const [name,spec] of Object.entries(props.preferences.properties??{})){
     if(!/^[a-z0-9][a-z0-9_-]*$/.test(name)||!Array.isArray(spec.enum)||!spec.enum.length||spec.enum.some(x=>typeof x!=='string'||x.length>100)||new Set(spec.enum).size!==spec.enum.length)throw Error('Unsupported preference field: '+key);
     preferenceOptions[name]=spec.enum;
    }
   }else if(props?.version?.const===2){
    if(typeof props?.base_skill_version?.const!=='string'||!/^\d+\.\d+\.\d+$/.test(props.base_skill_version.const))throw Error('Unsupported preference schema: '+key);
    const meta=new Set(['version','skill_id','base_skill_version','base_package_tree_sha1']);
    for(const [name,spec] of Object.entries(props)){
     if(meta.has(name))continue;
     if(!/^[a-z0-9][a-z0-9_-]*$/.test(name)||!Array.isArray(spec?.enum)||!spec.enum.length||spec.enum.some(x=>typeof x!=='string'||x.length>100)||new Set(spec.enum).size!==spec.enum.length)throw Error('Unsupported preference field: '+key);
     preferenceOptions[name]=spec.enum;
    }
   }else throw Error('Unsupported preference schema: '+key);
  }
  packages.set(key,{...p,content,digest:sha256(content),preferenceOptions});
 }
 for(const [id,refs] of Object.entries(stacks.agents)){
  if(!slug.test(id))throw Error('Invalid agent');
  const meta=await json(resolve(root,'agents',id,'manifest.json')),core=await readFile(resolve(root,'agents',id,'persona.md'),'utf8');
  if(meta.id!==id||gitBlob(Buffer.from(core,'utf8'))!==integrity.agents[id]?.coreGitBlobSha1||core.length!==meta.coreChars||!core.startsWith('BEGIN AGENT CONFIGURATION\n')||!core.endsWith('END AGENT CONFIGURATION\n'))throw Error('Core integrity mismatch: '+id);
  const skills=refs.map(r=>{const p=packages.get(r.id+'@'+r.version);if(!p||p.sourceTree!==r.sourceTree)throw Error('Unpinned skill');return p});
  if(new Set(skills.map(p=>p.id)).size!==skills.length)throw Error('Duplicate active skill');
  const refsCross=crossover.agents[id];
  if(!Array.isArray(refsCross)||refsCross.length>64)throw Error('Invalid crossover list');
  const crossoverSkills=refsCross.map(r=>{const p=packages.get(r.id+'@'+r.version);if(!p||p.sourceTree!==r.sourceTree||typeof r.reason!=='string'||!r.reason.trim()||r.reason.length>240)throw Error('Unpinned crossover skill');return {...p,crossoverReason:r.reason}});
  if(new Set([...skills,...crossoverSkills].map(p=>p.id)).size!==skills.length+crossoverSkills.length)throw Error('Duplicate core/crossover skill');
  agents.set(id,{...meta,core,coreDigest:sha256(core),skills,crossoverSkills,portraitGitBlobSha1:integrity.agents[id].portraitGitBlobSha1});
 }
 if(!agents.has('alex')||agents.size!==9)throw Error('Incomplete board');
 return {agents,packages};
}
export const availableMethods=agent=>[...agent.skills,...(agent.crossoverSkills??[])];
export function preference(agent,p){
 if(p==null)return null;
 const keys=['schema_version','skill_id','base_skill_version','base_package_tree_sha1','scope','preferences'];
 if(typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==keys.length||keys.some(k=>!Object.hasOwn(p,k)))throw Error('Invalid preference schema');
 const s=availableMethods(agent).find(x=>x.id===p.skill_id);
 if(!s||!Object.keys(s.preferenceOptions).length||p.schema_version!==1||p.base_skill_version!==s.version||p.base_package_tree_sha1!==s.sourceTree||p.scope!=='user-local')throw Error('Unbound preference');
 const v=p.preferences;
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.entries(v).some(([k,x])=>!Object.hasOwn(s.preferenceOptions,k)||!s.preferenceOptions[k].includes(x)))throw Error('Unsafe preference');
 return {skill:s.id,version:s.version,tree:s.sourceTree,values:Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))),persistence:'NOT_SAVED'};
}
export function preferenceSet(agent,overlays){
 const values=overlays==null?[]:Array.isArray(overlays)?overlays:[overlays];
 if(values.length>availableMethods(agent).length||values.some(v=>v==null))throw Error('Invalid preference set');
 const p=values.map(v=>preference(agent,v)).sort((a,b)=>a.skill.localeCompare(b.skill));
 if(new Set(p.map(x=>x.skill)).size!==p.length)throw Error('Duplicate skill preference');
 return p;
}
export function receipt(agent,pref,skills=agent.skills){return {agentId:agent.id,personaVersion:agent.version,personaSha256:agent.coreDigest,skills:skills.map(s=>({id:s.id,version:s.version,sourceTree:s.sourceTree,promptSha256:s.digest})),availableSkills:availableMethods(agent).map(s=>s.id),coreSkills:agent.skills.map(s=>s.id),crossoverSkills:skills.filter(s=>!agent.skills.some(c=>c.id===s.id)).map(s=>s.id),preferenceDigest:sha256(JSON.stringify(pref??[])),preferencePersistence:'NOT_SAVED',authority:'advisory-only'}}
export function validateTrial(t){
 const b=t?.baseline,c=t?.candidate;
 if(!['canonical','preference'].includes(t?.lane)||!['NOT_RUN','OBSERVED'].includes(t.state)||!t.caseId||!t.model||!t.harnessVersion||!Array.isArray(t.criteria)||!t.criteria.length||!b||!c||![b.tree,c.tree].every(x=>/^[a-f0-9]{40}$/.test(x))||![b.preferenceDigest,c.preferenceDigest].every(x=>typeof x==='string'))throw Error('Invalid trial');
 if(t.lane==='canonical'&&(b.tree===c.tree||b.preferenceDigest!==c.preferenceDigest))throw Error('Isolate canonical change');
 if(t.lane==='preference'&&(b.tree!==c.tree||b.preferenceDigest===c.preferenceDigest))throw Error('Isolate preference change');
 if(t.state==='OBSERVED'&&(!Array.isArray(t.evidence)||!t.evidence.length||!t.criteria.every(k=>typeof b.observations?.[k]==='string'&&typeof c.observations?.[k]==='string')))throw Error('Paired evidence required');
 if(t.state==='NOT_RUN'&&(b.observations||c.observations||t.evidence?.length))throw Error('Unrun trial cannot assert results');
 return t;
}
