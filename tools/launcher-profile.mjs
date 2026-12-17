import {lstatSync} from 'node:fs';
import {win32,posix} from 'node:path';

// Preserve the existing source-local workspace unless the principal explicitly
// selects an existing absolute directory. No implicit migration or deletion.
export function launcherProfile({root,profileDir,platform=process.platform,stat=lstatSync}){
 const path=platform==='win32'?win32:posix;
 if(profileDir===undefined||profileDir==='')return {path:path.resolve(root,'local','workspace.sqlite'),external:false};
 if(typeof profileDir!=='string'||profileDir.includes('\0')||profileDir.trim()!==profileDir||
    !path.isAbsolute(profileDir)||(platform==='win32'?!/^[a-z]:[\\/]/i.test(profileDir):profileDir.startsWith('//')))throw Error('C_SUITE_PROFILE_DIR must be an absolute local directory');
 const directory=path.resolve(profileDir),info=stat(directory);
 if(!info.isDirectory()||info.isSymbolicLink())throw Error('C_SUITE_PROFILE_DIR must be an existing real directory');
 return {path:path.join(directory,'workspace.sqlite'),external:true};
}
