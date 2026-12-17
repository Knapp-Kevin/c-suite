import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {openSync,closeSync,readSync,writeSync,fsyncSync,unlinkSync,lstatSync} from 'node:fs';
import {resolve} from 'node:path';
import {scopeTables,scopeTablesV4,scopeTablesV5,scopeTablesV6,scopeTablesV7} from './workspace-lifecycle.mjs';
function regular(path){if(!lstatSync(path).isFile())throw Error('Expected a regular database file')}
function standalone(path){for(const suffix of ['-wal','-shm','-journal']){try{lstatSync(path+suffix)}catch(e){if(e.code==='ENOENT')continue;throw e}throw Error('SQLite sidecar exists; use a closed standalone database and a new destination')}}
function inspect(path){
 regular(path);const db=new DatabaseSync(path,{readOnly:true});
 try{
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON;');
  const schemaVersion=db.prepare('PRAGMA user_version').get().user_version;
  if(![4,5,6,7,8].includes(schemaVersion))throw Error('Expected workspace schema version 4, 5, 6, 7 or 8');
  const tables=db.prepare("SELECT name,type FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all();
  const expected=(schemaVersion===4?scopeTablesV4:schemaVersion===5?scopeTablesV5:schemaVersion===6?scopeTablesV6:schemaVersion===7?scopeTablesV7:scopeTables).map(x=>x[0]).sort();
  if(tables.some(t=>t.type!=='table')||JSON.stringify(tables.map(t=>t.name))!==JSON.stringify(expected))throw Error('Unexpected workspace schema');
  const integrity=db.prepare('PRAGMA integrity_check').all();
  if(integrity.length!==1||integrity[0].integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)throw Error('Database integrity check failed');
  return {schemaVersion,organizations:db.prepare('SELECT count(*) AS n FROM organizations').get().n};
 }finally{db.close()}
}
function digest(path){const fd=openSync(path,'r'),hash=createHash('sha256'),buf=Buffer.alloc(65536);try{let n;while((n=readSync(fd,buf,0,buf.length,null))>0)hash.update(buf.subarray(0,n));return hash.digest('hex')}finally{closeSync(fd)}}
function exclusive(destination,fn){
 standalone(destination);
 const fd=openSync(destination,'wx',0o600);
 try{closeSync(fd);const result=fn();const check=openSync(destination,'r+');try{fsyncSync(check)}finally{closeSync(check)}return result}
 catch(e){unlinkSync(destination);throw e}
}
export function backupWorkspace(source,destination){
 source=resolve(source);destination=resolve(destination);inspect(source);
 return exclusive(destination,()=>{
  const db=new DatabaseSync(source,{readOnly:true});
  try{db.exec('PRAGMA trusted_schema=OFF;');db.prepare('VACUUM INTO ?').run(destination)}finally{db.close()}
  return {operation:'backup',path:destination,...inspect(destination),sha256:digest(destination)};
 });
}
export function restoreWorkspace(source,destination,expectedSha256){
 source=resolve(source);destination=resolve(destination);regular(source);standalone(source);
 if(typeof expectedSha256!=='string'||!/^[0-9a-f]{64}$/.test(expectedSha256))throw Error('Expected backup SHA-256 required');
 // A trusted, standalone backup file is copied to a new destination; no live replacement.
 if(digest(source)!==expectedSha256)throw Error('Backup checksum mismatch');
 return exclusive(destination,()=>{
  const input=openSync(source,'r');let output;
  try{output=openSync(destination,'r+');const buf=Buffer.alloc(65536);let n;while((n=readSync(input,buf,0,buf.length,null))>0){let offset=0;while(offset<n)offset+=writeSync(output,buf,offset,n-offset,null)}}finally{closeSync(input);if(output!==undefined)closeSync(output)}
  const sha256=digest(destination);if(sha256!==expectedSha256)throw Error('Restored checksum mismatch');
  return {operation:'restore',path:destination,...inspect(destination),sha256};
 });
}
