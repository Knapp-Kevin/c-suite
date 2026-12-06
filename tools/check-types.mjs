import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),root=fileURLToPath(new URL('../',import.meta.url));
const expected='Version 5.8.3';
let compiler;
try{compiler=process.env.C_SUITE_TSC_JS||require.resolve('typescript/bin/tsc')}catch{console.error('Install the pinned developer compiler: npm install --no-save --package-lock=false typescript@5.8.3, or set C_SUITE_TSC_JS to that compiler entrypoint.');process.exit(1)}
const version=spawnSync(process.execPath,[compiler,'--version'],{cwd:root,encoding:'utf8'});
if(version.error||version.status!==0||version.stdout.trim()!==expected){console.error('Expected TypeScript 5.8.3; refusing a different or unavailable compiler.');process.exit(1)}
const checked=spawnSync(process.execPath,[compiler,'--project','tsconfig.json','--pretty','false'],{cwd:root,stdio:'inherit'});
process.exitCode=checked.status===0?0:1;
