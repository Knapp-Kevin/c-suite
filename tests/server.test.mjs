import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {readFile} from 'node:fs/promises';
import {gitBlob} from '../src/library.mjs';
test('clean local startup, configuration, static board and nine verified portraits without provider credentials',async()=>{
 const n=createServer();n.listen(0,'127.0.0.1');await once(n,'listening');const port=n.address().port;await new Promise(r=>n.close(r));
 const child=spawn(process.execPath,['src/server.mjs'],{env:{...process.env,PORT:String(port),OPENROUTER_API_KEY:'',ALLOW_PAID_MODELS:'0'},stdio:['ignore','pipe','pipe']});
 let stderr='';child.stderr.on('data',b=>{stderr+=b.toString()});const base='http://127.0.0.1:'+port;
 try{
  let response;for(let i=0;i<100;i++){if(child.exitCode!==null)throw Error('Server exited: '+stderr);try{response=await fetch(base+'/api/config');if(response.ok)break}catch{}await sleep(100)}
  assert.ok(response?.ok,'Local config endpoint did not respond: '+stderr);
  const c=await response.json();assert.equal(c.agents.length,9);assert.equal(c.hasKey,false);assert.equal(c.allowPaid,false);assert.ok(c.agents.every(a=>a.skills.length));
  const page=await fetch(base+'/');assert.equal(page.status,200);assert.match(await page.text(),/Executive boardroom/);
  const integrity=JSON.parse(await readFile(new URL('../agents/integrity.json',import.meta.url),'utf8'));
  for(const a of c.agents){const r=await fetch(base+'/portraits/'+a.id+'.png');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');const b=Buffer.from(await r.arrayBuffer());assert.equal(gitBlob(b),integrity.agents[a.id].portraitGitBlobSha1)}
  assert.equal((await fetch(base+'/api/models')).status,503);
  assert.equal((await fetch(base+'/api/meeting',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1',Origin:'https://example.invalid'},body:'{}'})).status,403);
  assert.equal((await fetch(base+'/api/meeting',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1',Origin:base},body:'{}'})).status,503);
 }finally{if(child.exitCode===null){const exit=once(child,'exit');child.kill();await exit}}
});
