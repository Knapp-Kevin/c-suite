import {closeSync,lstatSync,openSync} from 'node:fs';
import {dirname,resolve} from 'node:path';

// Single-principal local storage. Requires a trusted directory tree; this is not
// a defense against another process running as the same OS user.
export function prepareWorkspacePath(path){
 if(path===':memory:')return path;
 if(typeof path!=='string'||!path.trim()||path.includes('\0'))throw Error('Expected a local database path');
 const file=resolve(path),parent=lstatSync(dirname(file)),posix=process.platform!=='win32'&&typeof process.getuid==='function';
 if(!parent.isDirectory())throw Error('Workspace directory must be a real directory');
 const uid=posix?process.getuid():null;
 if(posix&&(parent.uid!==uid||(parent.mode&0o022)!==0))throw Error('Workspace directory must be owned by the principal and not group/other writable');
 const privateDirectory=posix&&(parent.mode&0o077)===0;
 function check(target){
  let st;try{st=lstatSync(target)}catch(e){if(e.code==='ENOENT')return false;throw e}
  if(!st.isFile()||st.nlink!==1)throw Error('Workspace database and sidecars must be regular, unaliased files');
  if(posix&&(st.uid!==uid||(!privateDirectory&&(st.mode&0o077)!==0)))throw Error('Workspace database and sidecars must be private; review local file permissions');
  return true;
 }
 for(const suffix of ['-journal','-wal','-shm'])check(file+suffix);
 if(!check(file)){
  // Exclusive creation keeps the new database private even with a permissive umask.
  // A concurrent creator fails rather than silently opening its file.
  const fd=openSync(file,'wx',0o600);closeSync(fd);
 }
 return file;
}
