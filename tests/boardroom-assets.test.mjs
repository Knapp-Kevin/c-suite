import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const sha256=b=>createHash('sha256').update(b).digest('hex');
const gitBlob=b=>createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');

function parseGlbCheck(buf){
 assert.ok(buf.length>=28,'GLB too small');
 assert.equal(buf.readUInt32LE(0),0x46546C67,'Invalid glTF magic');
 assert.equal(buf.readUInt32LE(4),2,'Expected glTF version 2');
 assert.equal(buf.readUInt32LE(8),buf.length,'GLB total length mismatch');

 const jsonLen=buf.readUInt32LE(12);
 assert.equal(buf.readUInt32LE(16),0x4E4F534A,'First chunk must be JSON');
 assert.equal(jsonLen%4,0,'JSON chunk must be 4-byte aligned');
 const jsonText=buf.subarray(20,20+jsonLen).toString('utf8');
 const gltf=JSON.parse(jsonText);

 const binStart=20+jsonLen;
 const binLen=buf.readUInt32LE(binStart);
 assert.equal(buf.readUInt32LE(binStart+4),0x004E4942,'Second chunk must be BIN');
 assert.equal(binLen%4,0,'BIN chunk must be 4-byte aligned');
 assert.equal(binStart+8+binLen,buf.length,'BIN chunk must reach EOF');
 assert.ok(Array.isArray(gltf.nodes)&&gltf.nodes.length>0);
 assert.ok(Array.isArray(gltf.meshes)&&gltf.meshes.length>0);
 assert.ok(Array.isArray(gltf.materials)&&gltf.materials.length>0);
 assert.ok(Array.isArray(gltf.accessors)&&gltf.accessors.length>0);
 assert.ok(Array.isArray(gltf.bufferViews)&&gltf.bufferViews.length>0);
 return gltf;
}

test('ADR-012 portable GLB boardroom manifest, binary headers, portrait UVs, stable nodes, and integrity hashes match',async()=>{
 const boardroom=JSON.parse(await readFile(new URL('../presentation/boardroom.json',import.meta.url),'utf8'));
 const models=JSON.parse(await readFile(new URL('../presentation/models/manifest.json',import.meta.url),'utf8'));

 assert.equal(models.schemaVersion,1);
 assert.equal(models.kind,'presentation-only');
 assert.equal(models.authority,'none');
 assert.equal(models.seats.length,9);

 const envBytes=await readFile(new URL('../'+models.environment.path,import.meta.url));
 assert.equal(envBytes.length,models.environment.bytes);
 assert.equal(sha256(envBytes),models.environment.sha256);
 assert.equal(gitBlob(envBytes),models.environment.gitBlobSha1);
 const envGltf=parseGlbCheck(envBytes);
 for(const reqNode of ['BoardroomRoot','BoardroomFloor','ConferenceTable','PresentationDisplay','PresentationScreen']){
  assert.ok(envGltf.nodes.some(n=>n.name===reqNode),'Missing environment node: '+reqNode);
 }

 for(let i=0;i<9;i++){
  const base=boardroom.seats[i];
  const seat=models.seats[i];
  assert.equal(seat.officerId,base.officerId);
  assert.equal(seat.seatId,base.seatId);
  assert.equal(seat.portraitReference,'public/portraits/'+seat.officerId+'.png');
  assert.equal(seat.faceUvBox.length,4);
  assert.equal(seat.fallback,'text-and-original-portrait');
  assert.equal(seat.seatTransform.position.length,3);
  assert.equal(typeof seat.seatTransform.rotationY,'number');

  const bytes=await readFile(new URL('../'+seat.path,import.meta.url));
  assert.equal(bytes.length,seat.bytes);
  assert.equal(sha256(bytes),seat.sha256);
  assert.equal(gitBlob(bytes),seat.gitBlobSha1);

  const gltf=parseGlbCheck(bytes);
  const id=seat.officerId;
  for(const prefix of ['SeatRoot_','ExecutiveChair_','Bust_','Nameplate_','SpeakerBeacon_']){
   assert.ok(gltf.nodes.some(n=>n.name===prefix+id),'Missing executive node: '+prefix+id);
  }
  const bustMesh=gltf.meshes.find(m=>m.name==='BustMesh_'+id);
  assert.ok(bustMesh,'Missing BustMesh_'+id);
  const prim=bustMesh.primitives[0];
  assert.ok(Number.isInteger(prim?.attributes?.TEXCOORD_0),'BustMesh_'+id+' must expose TEXCOORD_0');
  const tex=gltf.materials[prim.material]?.pbrMetallicRoughness?.baseColorTexture;
  assert.ok(tex,'BustMesh_'+id+' must use an embedded base colour texture');
  const image=gltf.images[gltf.textures[tex.index].source];
  assert.match(image.mimeType,/^image\/(jpeg|png)$/);
  assert.ok(Number.isInteger(image.bufferView),'bust texture must be embedded in the GLB');
  const source=await readFile(new URL('../'+seat.bustSource.path,import.meta.url));
  assert.equal(sha256(source),seat.bustSource.sha256);
  assert.equal(seat.bustSource.generator,'microsoft/TRELLIS-image-large (MIT), generated locally from the canonical portrait');
 }
});
