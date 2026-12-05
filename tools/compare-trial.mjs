import {readFile,stat} from 'node:fs/promises';
import {compareTrialJson} from '../src/evolution.mjs';
try {
 if(process.argv.length!==3)throw Error('Usage: node tools/compare-trial.mjs <local-trial.json>');
 const path=process.argv[2],s=await stat(path);if(!s.isFile()||s.size>1024*1024)throw Error('Trial must be a regular file of at most 1 MiB');
 console.log(JSON.stringify(compareTrialJson(await readFile(path,'utf8')),null,2));
} catch(e){console.error(e.message);process.exitCode=1}
