import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {compileEvidence} from '../research/skill-selection-evidence.mjs';
import {loadLibrary} from '../src/library.mjs';
import {runMeeting} from '../src/meeting.mjs';
import {selectKnowledge} from '../src/knowledge.mjs';

const library=await loadLibrary(fileURLToPath(new URL('../',import.meta.url)));
const {packets}=compileEvidence(await readFile(new URL('../benchmarks/skill-selection-evidence.json',import.meta.url),'utf8'));
const model={id:'fixture/assembly:free',context_length:1000000,pricing:{prompt:'0',completion:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}};

test('paired skill assemblies deliver identical complete inventories without reviewer checks',async t=>{
 const missed=[],absent=[];
 for(const {modelInput:c,review} of packets){
  const agent=library.agents.get(c.officer);
  const core=agent.skills.map(x=>x.id);
  const missing=review.requiredMethods.filter(id=>!core.includes(id));
  if(missing.length)absent.push([c.id,missing]);
  // Explicitly match all three fixture titles using the normal selector.
  // Never feed this inventory query or the review rubric into the user request.
  const knowledge=selectKnowledge(c.records,c.records.map(x=>x.title).join(' '));
  assert.equal(knowledge.records.length,3);
  const ordinary=selectKnowledge(c.records,c.question);
  if(c.records.slice(0,2).some(x=>!ordinary.records.includes(x)))missed.push(c.id);
  let previous;
  for(const selected of [false,true]){
   const ids=selected&&!review.requireFullCore?review.requiredMethods:undefined;
   const captures=[];
   const r=await runMeeting({mode:'direct',agentId:c.officer,organization:c.organization,
    message:c.question,history:c.history,model:model.id,paid:false,artifactMode:true,evidenceMode:true,
    skillMode:selected?'indexed':'core'}, {library,models:[model],knowledge,allowPaid:false,complete:async req=>{
     captures.push(req);
     const routing=selected&&captures.length===1;
     return {model:model.id,usage:{cost:0},text:JSON.stringify(routing?{skillIds:ids??null}:
      {answer:'Synthetic provisional guidance',artifacts:[],evidenceRequests:[]})};
    }});
   assert.deepEqual(r.errors,[],c.id);
   assert.equal(captures.length,selected?2:1);
   const receipt=r.results[0].receipt;
   assert.equal(receipt.authority,'advisory-only');
   assert.equal(receipt.agentId,c.officer);
   assert.deepEqual(receipt.skills.map(x=>x.id).sort(),[...(ids??core)].sort());
   for(const req of captures){
    assert.equal(req.freeOnly,true);
    const [system,user]=req.messages.map(m=>m.content);
    const body=JSON.parse(user);
    assert.deepEqual(body.retrievedKnowledge,knowledge.records,c.id);
    assert.ok(user.includes(c.question));
    for(const check of review.roleChecks)assert.ok(!system.includes(check)&&!user.includes(check));
    assert.ok(!user.includes('requiredMethods'));
   }
   const final=captures.at(-1).messages;
   assert.ok(final[0].content.includes(agent.core));
   if(previous)assert.equal(final[1].content,previous);
   previous=final[1].content;
  }
 }
 t.diagnostic(JSON.stringify({cases:packets.length,ordinaryRetrievalMissingFactOrGap:missed,fullCoreMissingRequiredMethods:absent}));
});
