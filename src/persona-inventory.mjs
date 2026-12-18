// Development/qualification only. Content boundaries are exact source intervals,
// not summaries, semantic classifications, or authorization to omit content.
import {createHash} from 'node:crypto';
const digest=x=>createHash('sha256').update(x).digest('hex');
const bytes=x=>Buffer.byteLength(x,'utf8');
export function partitionPersona(core){
 if(typeof core!=='string'||!core.length)throw Error('Missing canonical persona');
 const lines=core.match(/[^\n]*\n|[^\n]+$/g),sections=[];
 let start=0,offset=0;
 const append=end=>{
  if(end===start)return;
  const content=lines.slice(start,end).join(''),size=bytes(content);
  sections.push({id:'section-'+String(sections.length+1).padStart(3,'0'),startLine:start+1,endLine:end,startByte:offset,endByteExclusive:offset+size,sha256:digest(content),heading:lines[start].match(/^#{1,6} (.+?)\s*$/)?.[1]??null});
  offset+=size;start=end;
 };
 for(let i=1;i<lines.length;i++)if(/^#{1,6} /.test(lines[i]))append(i);
 append(lines.length);
 return {sourceSha256:digest(core),sourceBytes:bytes(core),sections};
}
export function reconstructPersona(core,index){
 if(typeof core!=='string'||digest(core)!==index.sourceSha256||bytes(core)!==index.sourceBytes)throw Error('Canonical persona drift');
 const source=Buffer.from(core,'utf8'),parts=[];let offset=0,line=1;
 if(!Array.isArray(index.sections)||!index.sections.length)throw Error('Missing persona inventory');
 for(const section of index.sections){
  if(!Number.isSafeInteger(section.startByte)||!Number.isSafeInteger(section.endByteExclusive)||section.startByte!==offset||section.endByteExclusive<=offset||section.endByteExclusive>source.length||section.startLine!==line||!Number.isSafeInteger(section.endLine)||section.endLine<line)throw Error('Noncontiguous persona inventory');
  const content=source.subarray(offset,section.endByteExclusive);
  const text=content.toString('utf8');
  if(digest(content)!==section.sha256||Buffer.compare(Buffer.from(text),content)!==0||text.match(/[^\n]*\n|[^\n]+$/g).length!==section.endLine-line+1)throw Error('Persona inventory section mismatch');
  parts.push(content);offset=section.endByteExclusive;line=section.endLine+1;
 }
 if(offset!==source.length)throw Error('Incomplete persona inventory');
 const reconstructed=Buffer.concat(parts);
 if(digest(reconstructed)!==index.sourceSha256)throw Error('Persona reconstruction mismatch');
 return reconstructed.toString('utf8');
}
// Conservative literal paragraph matches only. Do not normalize or equate meaning.
// A match is a review lead, not permission to remove either instruction.
export function literalOverlap(agent){
 const paragraphs=agent.core.split(/\n\n+/),matches=[];let offset=0;
 for(const paragraph of paragraphs){
  if(bytes(paragraph)<160)continue;
  const index=agent.core.indexOf(paragraph,offset);offset=index+paragraph.length;
  const found=agent.skills.filter(skill=>skill.content.includes(paragraph)).map(s=>({id:s.id,version:s.version,sourceTree:s.sourceTree,promptSha256:s.digest}));
  if(found.length)matches.push({startByte:bytes(agent.core.slice(0,index)),bytes:bytes(paragraph),sha256:digest(paragraph),skills:found});
 }
 return matches;
}
export function inventoryLibrary(library){
 return [...library.agents.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(agent=>{
  const index=partitionPersona(agent.core);
  if(index.sourceSha256!==agent.coreDigest||reconstructPersona(agent.core,index)!==agent.core)throw Error('Persona preservation failed: '+agent.id);
  const overlap=literalOverlap(agent);
  return {id:agent.id,version:agent.version,source:'agents/'+agent.id+'/persona.md',...index,defaultSkills:agent.skills.map(s=>({id:s.id,version:s.version,sourceTree:s.sourceTree,promptSha256:s.digest,bytes:bytes(s.content)})),exactOverlap:overlap,exactOverlapBytes:overlap.reduce((n,x)=>n+x.bytes,0)};
 });
}
