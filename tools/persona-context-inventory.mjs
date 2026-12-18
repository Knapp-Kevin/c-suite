// Read-only local inventory; no inference, writes, package execution or network.
import {fileURLToPath} from 'node:url';
import {loadLibrary} from '../src/library.mjs';
import {inventoryLibrary} from '../src/persona-inventory.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const args=process.argv.slice(2);
if(args.length>1||args.length===1&&args[0]!=='--summary')throw Error('Usage: node tools/persona-context-inventory.mjs [--summary]');
const inventory=inventoryLibrary(await loadLibrary(root));
console.log(JSON.stringify({schemaVersion:1,qualification:'Exact source coverage; literal overlap leads only; no instruction removal or quality claim',agents:args[0]==='--summary'?inventory.map(({sections,exactOverlap,...a})=>({...a,sectionCount:sections.length,overlapCount:exactOverlap.length})):inventory},null,2));
