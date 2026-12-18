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
  if(url==='/api/config')return {ok:true,json:async()=>({allowPaid:false,hasKey:false,providers:[{id:'openrouter',label:'OpenRouter',hasKey:false,paidOnly:false}],agents:[{id:'alex',name:'Alex Mercer',role:'CEO',tagline:'',version:'1.0.0',skills:[],crossoverSkills:[]}]})};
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

test('Tauri desktop mode separates keyring credentials from paid policy, persists desktop profile, and reports active session vs saved state',async()=>{
 const calls=[];
 const saved={openrouter:false,anthropic:false};
 const runtimeActive={openrouter:false,anthropic:true};
 let allowPaidPolicy=false;
 let desktopProfile=null;
 const tauri={
  core:{
   invoke:async(cmd,args)=>{
    calls.push({cmd,args});
    if(cmd==='desktop_status')return {
     openrouterSaved:saved.openrouter,
     anthropicSaved:saved.anthropic,
     allowPaidPolicy,
     runtimeAllowPaid:false,
     runtimeOpenrouterActive:runtimeActive.openrouter,
     runtimeAnthropicActive:runtimeActive.anthropic,
     launchMode:'dev-checkout',
     nodeSource:'system-path'
    };
    if(cmd==='desktop_diagnostics')return ['C_SUITE_READY {"port":51234,"pid":4321}','auth header [REDACTED]'];
    if(cmd==='save_provider_key'){saved[args.provider]=true;return null}
    if(cmd==='delete_provider_key'){saved[args.provider]=false;return null}
    if(cmd==='set_paid_models_policy'){allowPaidPolicy=!!args.allow;return null}
    if(cmd==='load_desktop_profile')return desktopProfile;
    if(cmd==='save_desktop_profile'){desktopProfile=args.profileJson;return null}
    if(cmd==='delete_desktop_profile'){desktopProfile=null;return null}
    throw Error('Unexpected command: '+cmd);
   }
  }
 };
 const {$}=await bootApp(tauri);
 globalThis.window={__TAURI__:tauri};
 try{
  assert.equal($('desktopKeyringSection').hidden,false);
  assert.equal($('desktopAllowPaid').checked,false);
  assert.ok($('desktopKeyringInfo').textContent.includes('Claude (Anthropic): not saved (still active in current session until restart)'));
  assert.ok($('desktopKeyringInfo').textContent.includes('Paid policy: denied'));

  // Whitespace key is rejected client-side without invoking IPC
  $('desktopKeyProvider').value='anthropic';
  $('desktopKeyValue').value='sk-ant bad';
  await $('saveDesktopKey').onclick();
  assert.equal(calls.filter(c=>c.cmd==='save_provider_key').length,0);
  assert.match($('error').textContent,/without whitespace/);

  // Valid key saves via IPC, wipes input, and does NOT flip paid policy
  $('desktopKeyValue').value='sk-ant-valid-fixture';
  await $('saveDesktopKey').onclick();
  assert.equal($('desktopKeyValue').value,'');
  assert.equal(saved.anthropic,true);
  assert.equal(allowPaidPolicy,false);
  assert.ok($('desktopKeyringInfo').textContent.includes('Claude (Anthropic): saved'));
  assert.ok($('desktopKeyringInfo').textContent.includes('Paid policy: denied'));

  // Explicit paid-provider policy toggle invokes set_paid_models_policy
  $('desktopAllowPaid').checked=true;
  await $('desktopAllowPaid').onchange();
  assert.equal(allowPaidPolicy,true);
  assert.ok($('desktopKeyringInfo').textContent.includes('Paid policy: allowed (restart to apply)'));

  // Saving and forgetting officer inference routes uses desktop profile IPC without paid/consent flags
  await $('saveInferenceProfile').onclick();
  assert.ok(desktopProfile&&desktopProfile.includes('"schemaVersion":1'));
  assert.ok(!desktopProfile.includes('paid'));
  assert.ok(!desktopProfile.includes('providerConsent'));

  await $('forgetInferenceProfile').onclick();
  assert.equal(desktopProfile,null);

  // Delete removes key via IPC and preserves honest active-session warning
  await $('deleteDesktopKey').onclick();
  assert.equal(saved.anthropic,false);
  assert.ok($('desktopKeyringInfo').textContent.includes('Claude (Anthropic): not saved (still active in current session until restart)'));
  assert.ok($('desktopKeyringInfo').textContent.includes('Runtime: dev-checkout (system-path)'));

  // Desktop diagnostics panel renders redacted lines
  await $('refreshDesktopDiagnostics').onclick();
  assert.ok($('desktopDiagnosticsLog').textContent.includes('[REDACTED]'));
 }finally{
  globalThis.window=undefined;
 }
});
