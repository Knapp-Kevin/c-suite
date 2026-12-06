import {backupWorkspace,restoreWorkspace} from '../src/workspace-recovery.mjs';
const [action,source,destination,sha256,...extra]=process.argv.slice(2);
try{
 if(!source||!destination||extra.length||(action==='backup'&&sha256!==undefined)||!['backup','restore'].includes(action))throw Error('Usage: node tools/workspace-recovery.mjs backup SOURCE NEW_FILE | restore BACKUP NEW_FILE SHA256');
 console.log(JSON.stringify(action==='backup'?backupWorkspace(source,destination):restoreWorkspace(source,destination,sha256),null,2));
}catch(e){console.error(e.message);process.exitCode=1}
