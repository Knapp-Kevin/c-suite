import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('workspace markup preserves unique control IDs and static bindings',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const app=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const [,id] of app.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),'Missing control: '+id);
 for(const view of ['consult','briefing','artifacts','knowledge','archive','organization','settings']){assert.ok(ids.includes('nav-'+view));assert.ok(ids.includes('view-'+view));}
});

test('each task view exposes one primary heading before its subsections',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const views=[...html.matchAll(/<section id="view-([^\"]+)"/g)];
 assert.equal(views.length,7);
 for(let i=0;i<views.length;i++){
  const body=html.slice(views[i].index,views[i+1]?.index??html.length);
  assert.equal([...body.matchAll(/<h1\b/g)].length,1,views[i][1]);
  assert.match(body.match(/<h[1-6]\b/)?.[0]??'',/^<h1\b/,views[i][1]);
 }
});
