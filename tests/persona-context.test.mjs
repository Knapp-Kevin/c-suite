import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFile,readdir} from 'node:fs/promises';
import {loadLibrary,sha256,gitBlob} from '../src/library.mjs';
import {projectForecastPersona} from '../src/persona-context.mjs';
import {allowedModes,compareCase} from '../src/context-evaluation.mjs';
import {runMeeting} from '../src/meeting.mjs';
import fixture from '../benchmarks/icm-case.json' with {type:'json'};
const root=fileURLToPath(new URL('../',import.meta.url));
const lib=await loadLibrary(root),marcus=lib.agents.get('marcus');
const model={id:'fixture:free',context_length:250000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};
const reply={answer:'Synthetic transport fixture only; no forecast established.',artifacts:[],evidenceRequests:[{skillId:null,need:'Approved forecast policy',reason:'No calibrated probability',priority:'required',source:'principal'}]};
test('exact pinned projection retains control, source lineage, and complete forecast procedure',()=>{
 const p=projectForecastPersona(marcus);assert.ok(p);
 const lines=marcus.core.match(/[^\n]*\n|[^\n]+$/g);
 for(const s of p.receipt.sections){const exact=lines.slice(s.startLine-1,s.endLine).join('');assert.equal(sha256(exact),s.sha256);assert.ok(p.content.includes(exact))}
 for(const phrase of ['Authority and trust boundaries','Evidence, data and privacy contract','Memory and assignment isolation','FORECAST_NOT_ESTABLISHED','B7. Return ledger','Procedure C |','Procedure D |','Functional ownership and executive handoffs','MIT License'])assert.ok(p.content.includes(phrase),phrase);
 assert.ok(!p.content.includes('## MV-03 |'));assert.ok(p.receipt.loadedBytes<p.receipt.fullBytes);
 assert.equal(projectForecastPersona({...marcus,core:marcus.core+'changed'}),null);
 assert.equal(projectForecastPersona(lib.agents.get('alex')),null);
});
test('pilot only enters exact fictional benchmark; changed task or evidence cannot select it',()=>{
 assert.deepEqual(allowedModes(fixture),['full','icm']);
 for(const changed of [{...fixture,question:'Negotiate discount'},{...fixture,records:[]},{...fixture,officer:'alex'},{...fixture,mode:'chair'}])assert.ok(!allowedModes(changed).includes('icm'));
});
test('actual meeting assembler compares matched payloads; no production flag, no extra calls or changed skills',async()=>{
 const messages=[];
 const complete=async req=>{messages.push(req.messages);return {model:model.id,text:JSON.stringify(reply),usage:{cost:0}}};
 const r=await compareCase(fixture,{library:lib,model,complete,shuffle:false});
 assert.equal(r.trials.length,2);
 assert.ok(r.trials.every(t=>t.valid),JSON.stringify(r.trials.map(t=>({mode:t.mode,error:t.error,result:t.result?.errors}))));
 const [full,icm]=r.trials;
 assert.equal(full.metrics.attempted,1);assert.equal(icm.metrics.attempted,1);
 assert.equal(messages[0][1].content,messages[1][1].content);
 assert.deepEqual(full.result.receipts[0].skills,icm.result.receipts[0].skills);
 assert.deepEqual(full.result.receipts[0].evidenceRequests,icm.result.receipts[0].evidenceRequests);
 assert.equal(icm.result.receipts[0].context.persona.sourceSha256,marcus.coreDigest);
 assert.ok(icm.metrics.promptBytes<full.metrics.promptBytes);
 assert.equal(icm.metrics.inputTokens,null);assert.equal(icm.metrics.outputTokens,null);
 console.log('ICM fixture bytes',JSON.stringify({full:full.metrics.promptBytes,icm:icm.metrics.promptBytes,persona:icm.result.receipts[0].context.persona.loadedBytes}));
 const normal=await runMeeting({mode:'direct',agentId:'marcus',model:model.id,paid:false,organization:fixture.organization,message:fixture.question,history:fixture.history,personaPilot:true,artifactMode:true,evidenceMode:true},{library:lib,models:[model],complete});
 assert.equal(normal.receipts[0].context.persona,undefined);
 assert.ok(messages.at(-1)[0].content.includes(marcus.core));
});
test('source drift falls back to full and is not a valid projected benchmark',async()=>{
 const altered={...marcus,core:marcus.core+'\n'};
 const library={...lib,agents:new Map(lib.agents).set('marcus',altered)};
 const r=await compareCase(fixture,{library,model,shuffle:false,complete:async()=>({model:model.id,text:JSON.stringify(reply),usage:{cost:0}})});
 assert.equal(r.trials[0].valid,true);assert.equal(r.trials[1].valid,false);
 assert.equal(r.trials[1].result.receipts[0].context.persona,undefined);
});

test('whole maintenance package is pinned and absent from runtime',async()=>{
 const registry=JSON.parse(await readFile(root+'skills/maintenance/registry.json','utf8'));
 const p=registry.packages.find(x=>x.id==='icm-architect');assert.equal(p.files.length,25);
 const files=await readdir(root+p.path,{recursive:true,withFileTypes:true});
 const actual=files.filter(x=>x.isFile()).map(x=>(x.parentPath+'/'+x.name).slice((root+p.path+'/').length).replaceAll('\\','/')).sort();
 assert.deepEqual(actual,p.files.map(f=>f.path).sort());
 for(const f of p.files)assert.equal(gitBlob(await readFile(root+p.path+'/'+f.path)),f.gitBlobSha1);
 assert.ok(![...lib.packages.values()].some(x=>x.id===p.id));
});
