import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadLibrary,sha256} from '../src/library.mjs';
import {partitionPersona,reconstructPersona,literalOverlap,inventoryLibrary} from '../src/persona-inventory.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),lib=await loadLibrary(root);
test('all nine canonical personas reconstruct byte-for-byte from exhaustive source index',()=>{
 const inventory=inventoryLibrary(lib);
 assert.equal(inventory.length,9);assert.equal(inventory.reduce((n,a)=>n+a.sourceBytes,0),513084);
 for(const index of inventory){
  const agent=lib.agents.get(index.id);assert.equal(index.sourceSha256,agent.coreDigest);assert.equal(reconstructPersona(agent.core,index),agent.core);
  assert.equal(index.sections.at(-1).endByteExclusive,index.sourceBytes);
 }
 assert.deepEqual(inventory,inventoryLibrary(lib));
});
test('UTF-8 and heading boundaries preserve blank lines, unicode, and missing trailing newline',()=>{
 const core='préambule\n\n### Title 😀\n内容\n\n# Second\nEnd';
 const index=partitionPersona(core);assert.equal(index.sections.length,3);assert.equal(reconstructPersona(core,index),core);
 assert.equal(index.sections.at(-1).endByteExclusive,Buffer.byteLength(core));
 assert.equal(index.sourceSha256,sha256(core));
});
test('reconstruction refuses source drift, missing, duplicate, shuffled, or forged sections',()=>{
 const core='a\n# B\ntext\n# C\nlast\n',index=partitionPersona(core);
 assert.throws(()=>reconstructPersona(core+'x',index),/drift/);
 for(const sections of [index.sections.slice(1),index.sections.slice(0,-1),[index.sections[0],...index.sections],[...index.sections].reverse(),index.sections.map((s,i)=>i===1?{...s,sha256:'0'.repeat(64)}:s)])assert.throws(()=>reconstructPersona(core,{...index,sections}),/inventory|mismatch/);
});
test('literal duplicate investigation does not infer semantic redundancy or double count across skills',()=>{
 const paragraph='Long canonical control text. '.repeat(10),skill={id:'one',version:'1',sourceTree:'tree',digest:'pin',content:paragraph};
 const a={core:'intro\n\n'+paragraph+'\n\n'+paragraph,skills:[skill,{...skill,id:'two'}]};
 const matches=literalOverlap(a);assert.equal(matches.length,2);assert.equal(matches[0].skills.length,2);assert.equal(matches[1].bytes,Buffer.byteLength(paragraph));assert.ok(matches[1].startByte>matches[0].startByte);
 assert.equal(literalOverlap({...a,skills:[{...skill,content:paragraph.toUpperCase()}]}).length,0);
});
