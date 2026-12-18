import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.textContent='';this.attributes={}}
 append(...items){this.children.push(...items);if(this.tag==='select'&&!this.value&&items[0]?.value)this.value=items[0].value}
 replaceChildren(...items){this.children=items;this.value='';if(this.tag==='select'&&items[0]?.value)this.value=items[0].value}
 get options(){return this.children}
 setAttribute(key,value){this.attributes[key]=value}
 addEventListener(){}
}

async function bootApp(tauriGlobal){
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 for(const sel of ['model','routeOfficer','routeProvider','routeModel','desktopKeyProvider'])$(sel).tag='select';
 $('desktopKeyProvider').value='openrouter';
 const document={getElementById:$,createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>[]};
 const fetch=async url=>{
  if(url==='/api/config')return {ok:true,json:async()=>({allowPaid:false,hasKey:false,providers:[{id:'openrouter',label:'OpenRouter',hasKey:false,paidOnly:false}],agents:[]})};
  return {ok:true,json:async()=>({})};
 };
 const prevWindow=globalThis.window;
 globalThis.window=tauriGlobal?{__TAURI__:tauriGlobal}:undefined;
 try{
  const AF=Object.getPrototypeOf(async function(){}).constructor;
  await new AF('document','fetch','confirm',source)(document,fetch,()=>true);
 }finally{
  globalThis.window=prevWindow;
 }
 return {$,tauriGlobal};
}

test('browser mode keeps Desktop Credential Manager panel hidden',async()=>{
 const {$}=await bootApp(null);
 assert.equal($('desktopKeyringSection').hidden,true);
});

test('Tauri desktop mode reveals keyring panel, validates input, saves, and deletes keys',async()=>{
 const calls=[];
 const saved={openrouter:false,anthropic:false};
 const tauri={
  core:{
   invoke:async(cmd,args)=>{
    calls.push({cmd,args});
    if(cmd==='desktop_status')return {openrouterSaved:saved.openrouter,anthropicSaved:saved.anthropic};
    if(cmd==='save_provider_key'){saved[args.provider]=true;return null}
    if(cmd==='delete_provider_key'){saved[args.provider]=false;return null}
    throw Error('Unexpected command: '+cmd);
   }
  }
 };
 const {$}=await bootApp(tauri);
 globalThis.window={__TAURI__:tauri};
 try{
  assert.equal($('desktopKeyringSection').hidden,false);
  assert.equal($('desktopKeyringInfo').textContent,'OpenRouter: not saved · Claude (Anthropic): not saved');

  // Whitespace key is rejected client-side without invoking IPC
  $('desktopKeyProvider').value='anthropic';
  $('desktopKeyValue').value='sk-ant bad';
  await $('saveDesktopKey').onclick();
  assert.equal(calls.filter(c=>c.cmd==='save_provider_key').length,0);
  assert.match($('error').textContent,/without whitespace/);

  // Valid key saves via IPC, wipes input, and updates status
  $('desktopKeyValue').value='sk-ant-valid-fixture';
  await $('saveDesktopKey').onclick();
  assert.equal($('desktopKeyValue').value,'');
  assert.equal(saved.anthropic,true);
  assert.ok($('desktopKeyringInfo').textContent.includes('Claude (Anthropic): saved'));
  assert.ok($('desktopKeyringInfo').textContent.includes('restart C-Suite to apply'));

  // Delete removes key via IPC and updates status
  await $('deleteDesktopKey').onclick();
  assert.equal(saved.anthropic,false);
  assert.ok($('desktopKeyringInfo').textContent.includes('Claude (Anthropic): not saved'));
 }finally{
  globalThis.window=undefined;
 }
});
