import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('workspace markup preserves unique control IDs and static bindings',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const app=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const [,id] of app.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),'Missing control: '+id);
 for(const view of ['consult','artifacts','knowledge','archive','organization','settings']){assert.ok(ids.includes('nav-'+view));assert.ok(ids.includes('view-'+view));}
});
