import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const gitBlob=b=>createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');

test('ADR-012 presentation/boardroom.json binds 9 exact original portraits with null rig/voice and no authority',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../presentation/boardroom.json',import.meta.url),'utf8'));
 const integrity=JSON.parse(await readFile(new URL('../agents/integrity.json',import.meta.url),'utf8'));
 assert.equal(manifest.kind,'presentation-only');
 assert.equal(manifest.authority,'none');
 assert.equal(manifest.seats.length,9);
 const seen=new Set();
 for(const seat of manifest.seats){
  assert.ok(!seen.has(seat.officerId));
  seen.add(seat.officerId);
  const expected=integrity.agents[seat.officerId];
  assert.ok(expected,'Missing integrity entry for '+seat.officerId);
  assert.equal(seat.portrait.path,'public/portraits/'+seat.officerId+'.png');
  assert.equal(seat.portrait.gitBlobSha1,expected.portraitGitBlobSha1);
  assert.equal(seat.portrait.bytes,expected.portraitBytes);
  const bytes=await readFile(new URL('../'+seat.portrait.path,import.meta.url));
  assert.equal(bytes.length,seat.portrait.bytes);
  assert.equal(gitBlob(bytes),seat.portrait.gitBlobSha1);
  assert.equal(seat.rig,null);
  assert.equal(seat.voice,null);
  assert.equal(seat.motion,'none');
  assert.equal(seat.fallback,'text-and-original-portrait');
 }
});
