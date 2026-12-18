import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {inferencePlan,parseLoopbackMockUrl} from '../src/providers.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.textContent='';this.attributes={}}
 append(...items){this.children.push(...items);if(this.tag==='select'&&!this.value&&items[0]?.value)this.value=items[0].value}
 replaceChildren(...items){this.children=items;this.value='';if(this.tag==='select'&&items[0]?.value)this.value=items[0].value}
 get options(){return this.children}
 setAttribute(key,value){this.attributes[key]=value}
 addEventListener(){}
}

test('server in-app credentials API stores keys in memory only, never echoes secrets, and enforces free-only policy',{timeout:15000},async()=>{
 const dbDir=mkdtempSync(join(tmpdir(),'cs-inapp-creds-'));
 const child=spawn(process.execPath,['src/server.mjs'],{
  cwd:root,
  env:{...process.env,PORT:'0',C_SUITE_IN_APP_CREDS:'1',ALLOW_PAID_MODELS:'0',C_SUITE_OPENROUTER_FREE_ONLY:'1',C_SUITE_DB_PATH:join(dbDir,'w.sqlite'),C_SUITE_READY_PROBE:'p',C_SUITE_READY_TOKEN:'t'},
  stdio:['ignore','pipe','pipe']
 });
 let out='';
 child.stdout.on('data',d=>{out+=d});
 try{
  const origin=await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('Server start timeout: '+out)),10000);
   child.stdout.on('data',()=>{
    const m=/C-Suite boardroom: (http:\/\/127\.0\.0\.1:\d+)/.exec(out);
    if(m){clearTimeout(timeout);resolve(m[1])}
   });
  });
  const postCreds=async body=>{
   const r=await fetch(origin+'/api/runtime/credentials',{method:'POST',headers:{origin,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify(body)});
   return {status:r.status,data:await r.json()};
  };

  // Same-origin header required
  const unauth=await fetch(origin+'/api/runtime/credentials',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'setKey',provider:'openrouter',key:'sk-or-1'})});
  assert.equal(unauth.status,403);

  // Set OpenRouter key -> hasKey true, allowPaid still false, key never echoed
  const setOr=await postCreds({action:'setKey',provider:'openrouter',key:'sk-or-secret-fixture'});
  assert.equal(setOr.status,200);
  assert.equal(setOr.data.hasKey,true);
  assert.equal(setOr.data.allowPaid,false);
  assert.doesNotMatch(JSON.stringify(setOr.data),/sk-or-secret-fixture/);

  // Direct provider models blocked while allowPaid is false
  const setAnt=await postCreds({action:'setKey',provider:'anthropic',key:'sk-ant-secret-fixture',extraModels:'claude-custom-9'});
  assert.equal(setAnt.status,200);
  assert.doesNotMatch(JSON.stringify(setAnt.data),/sk-ant-secret-fixture/);
  const antBlocked=await fetch(origin+'/api/models?provider=anthropic');
  assert.equal(antBlocked.status,403);

  // Invalid Anthropic extra model ID rejected
  const badExtra=await postCreds({action:'setKey',provider:'anthropic',key:'sk-ant-secret-fixture',extraModels:'bad:free'});
  assert.equal(badExtra.status,400);

  // Enable paid models -> allowPaid true
  const pol=await postCreds({action:'setPolicy',allowPaid:true});
  assert.equal(pol.status,200);
  assert.equal(pol.data.allowPaid,true);

  // OpenAI key + valid modelsJson catalog succeeds; malformed/free-only OpenAI catalog fails 400
  const badOpenai=await postCreds({action:'setKey',provider:'openai',key:'sk-oa-secret-fixture',modelsJson:'[{"id":"gpt-bad","context_length":128000,"pricing":{"prompt":"0","completion":"0"}}]'});
  assert.equal(badOpenai.status,400);
  const goodOpenai=await postCreds({action:'setKey',provider:'openai',key:'sk-oa-secret-fixture',modelsJson:'[{"id":"gpt-5.2","context_length":128000,"pricing":{"prompt":"0.000002","completion":"0.000010"}}]'});
  assert.equal(goodOpenai.status,200);
  assert.doesNotMatch(JSON.stringify(goodOpenai.data),/sk-oa-secret-fixture/);

  // Non-secret /api/instance returns workspace identity without credentials
  const inst=await (await fetch(origin+'/api/instance')).json();
  assert.equal(inst.productId,'com.csuite.boardroom');
  assert.ok(typeof inst.workspaceDbHash==='string'&&inst.workspaceDbHash.length===16);
  assert.ok(typeof inst.instanceNonce==='string'&&inst.instanceNonce.length>8);

  // Remove OpenRouter key -> hasKey false
  const remOr=await postCreds({action:'removeKey',provider:'openrouter'});
  assert.equal(remOr.status,200);
  assert.equal(remOr.data.hasKey,false);

  const cfg=await (await fetch(origin+'/api/config')).json();
  assert.equal(cfg.hasKey,false);
  assert.equal(cfg.providers.find(p=>p.id==='anthropic').hasKey,true);
  assert.equal(cfg.providers.find(p=>p.id==='anthropic').catalogConfigured,true);
  assert.equal(cfg.providers.find(p=>p.id==='openai').hasKey,true);
  assert.equal(cfg.providers.find(p=>p.id==='openai').catalogConfigured,true);
 }finally{
  if(child.exitCode===null){const done=once(child,'exit');child.kill();await done}
  rmSync(dbDir,{recursive:true,force:true});
 }
});

test('in-app UI manages session credentials, factory default openrouter/free, global provider switch, reset to default, and fail-closed overrides',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element(id.includes('model')&&!id.includes('Search')||id.startsWith('route')&&!id.includes('Search')&&!id.includes('Count')&&!id.includes('Assignments')?'select':'div'));return ids.get(id)};
 for(const sel of ['model','routeOfficer','routeProvider','routeModel','globalProvider','sessionKeyProvider','desktopKeyProvider'])$(sel).tag='select';
 $('globalProvider').value='openrouter';$('sessionKeyProvider').value='openrouter';
 const agents=['alex','daniel','elena','marcus','nadia','morgan','adrian','samira','viktor'].map(id=>({id,name:id[0].toUpperCase()+id.slice(1),role:id,tagline:'',version:'1.0.0',skills:[],crossoverSkills:[]}));
 const document={getElementById:$,createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>[]};

 const sessionKeys={openrouter:false,anthropic:false,openai:false};
 let allowPaid=false;
 const store=new Map();
 const prevStorage=globalThis.localStorage;
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};

 const fetch=async(url,init)=>{
  if(url==='/api/config')return {ok:true,json:async()=>({inAppCredentials:true,allowPaid,hasKey:sessionKeys.openrouter,providers:[{id:'openrouter',label:'OpenRouter',hasKey:sessionKeys.openrouter,paidOnly:false},{id:'openai',label:'OpenAI',hasKey:sessionKeys.openai,paidOnly:true},{id:'anthropic',label:'Claude (Anthropic)',hasKey:sessionKeys.anthropic,paidOnly:true}],agents})};
  if(url==='/api/runtime/credentials'){
   const b=JSON.parse(init.body);
   if(b.action==='setKey')sessionKeys[b.provider]=true;
   if(b.action==='removeKey')sessionKeys[b.provider]=false;
   if(b.action==='setPolicy')allowPaid=b.allowPaid;
   return {ok:true,json:async()=>({ok:true,allowPaid,hasKey:sessionKeys.openrouter,providers:[{id:'openrouter',label:'OpenRouter',hasKey:sessionKeys.openrouter,paidOnly:false},{id:'openai',label:'OpenAI',hasKey:sessionKeys.openai,paidOnly:true},{id:'anthropic',label:'Claude (Anthropic)',hasKey:sessionKeys.anthropic,paidOnly:true}]})};
  }
  if(url==='/api/models')return {ok:true,json:async()=>({provider:'openrouter',models:[{id:'meta/llama:free',context_length:64000,pricing:{prompt:'0',completion:'0'},free:true},{id:'openrouter/free',context_length:128000,pricing:{prompt:'0',completion:'0'},free:true}]})};
  if(url==='/api/models?provider=anthropic')return {ok:true,json:async()=>({provider:'anthropic',models:[{id:'claude-sonnet-5-5',context_length:200000,pricing:{prompt:'0.000003',completion:'0.000015'},free:false}]})};
  return {ok:true,json:async()=>({})};
 };

 try{
  const AF=Object.getPrototypeOf(async function(){}).constructor;
  const {state}=await new AF('document','fetch','confirm',source+'\nreturn {state};')(document,fetch,()=>true);

  assert.equal($('inAppCredentialsSection').hidden,false);
  assert.equal(state.globalProvider,'openrouter');

  // Save OpenRouter key in-app -> auto-loads catalog and selects openrouter/free factory default
  $('sessionKeyProvider').value='openrouter';
  $('sessionKeyValue').value='sk-or-test-key';
  await $('saveSessionKey').onclick();
  assert.equal($('sessionKeyValue').value,'');
  assert.equal($('model').value,'openrouter/free');
  assert.equal($('paid').checked,false);

  // Save Anthropic key and enable paid capability -> $('paid').checked stays false until explicitly authorized!
  $('sessionKeyProvider').value='anthropic';
  $('sessionKeyValue').value='sk-ant-test-key';
  await $('saveSessionKey').onclick();
  $('sessionAllowPaid').checked=true;
  await $('sessionAllowPaid').onchange();
  assert.equal(state.allowPaid,true);
  assert.equal($('paid').checked,false);

  // Set explicit per-executive override for Daniel, then save v2 profile with globalDefault
  $('routeProvider').value='anthropic';
  await $('loadRouteModels').onclick();
  $('routeOfficer').value='daniel';
  $('routeModel').value='claude-sonnet-5-5';
  $('saveRoute').onclick();
  await $('saveInferenceProfile').onclick();
  const savedProfile=store.get('c-suite.inference-profile.v1');
  assert.ok(savedProfile);
  assert.equal(JSON.parse(savedProfile).schemaVersion,2);
  assert.deepEqual(JSON.parse(savedProfile).globalDefault,{provider:'openrouter',model:'openrouter/free'});
  assert.doesNotMatch(savedProfile,/sk-or|sk-ant|paid/);

  // Unavailable explicit override fails closed (unverified route blocks readiness)
  state.officerInference.daniel={provider:'anthropic',model:'claude-missing-model',paid:true,verified:false};
  state.org={name:'Org',context:'Ctx'};$('org').value='Org';$('context').value='Ctx';
  $('mode').value='direct';
  state.selected='daniel';
  $('paid').checked=true;$('providerConsent').checked=true;
  $('modelSearch').oninput();
  assert.equal($('send').disabled,true);

  // Unavailable configured global model (e.g. search/catalog mismatch) leaves model empty instead of substituting filtered[0]
  $('modelSearch').value='llama';
  $('modelSearch').oninput();
  assert.equal($('model').value,'');
  $('modelSearch').value='';
  $('modelSearch').oninput();

  // Reset to default restores openrouter/free, disables paid policy, clears overrides, AND removes persisted profile
  await $('resetInferenceDefaults').onclick();
  assert.equal(state.globalProvider,'openrouter');
  assert.equal(state.allowPaid,false);
  assert.deepEqual(Object.keys(state.officerInference),[]);
  assert.equal($('model').value,'openrouter/free');
  assert.equal(store.has('c-suite.inference-profile.v1'),false);
 }finally{
  globalThis.localStorage=prevStorage;
 }
});

test('inferencePlan supports global defaultProvider while enforcing paid opt-in and sharing consent',()=>{
 const plan=inferencePlan({mode:'chair',agentId:'alex',defaultProvider:'anthropic',model:'claude-sonnet-5-5',paid:true,allowProviderSharing:true,officerInference:{elena:{provider:'openrouter',model:'openrouter/free'}}},['alex','elena','daniel'],true);
 assert.equal(plan.routes.alex.provider,'anthropic');
 assert.equal(plan.routes.daniel.provider,'anthropic');
 assert.equal(plan.routes.elena.provider,'openrouter');
 assert.deepEqual(plan.destinations,['anthropic','openrouter']);
});

test('workspace-scoped inference profile survives server restarts on different loopback ports and isolates separate workspaces',{timeout:15000},async()=>{
 const dir1=mkdtempSync(join(tmpdir(),'cs-prof-1-'));
 const dir2=mkdtempSync(join(tmpdir(),'cs-prof-2-'));
 const db1=join(dir1,'w.sqlite'),db2=join(dir2,'w.sqlite');
 const startSrv=dbPath=>spawn(process.execPath,['src/server.mjs'],{cwd:root,env:{...process.env,PORT:'0',C_SUITE_DB_PATH:dbPath},stdio:['ignore','pipe','pipe']});
 const waitOrigin=c=>new Promise((resolve,reject)=>{
  let out='';const t=setTimeout(()=>reject(Error('timeout '+out)),8000);
  c.stdout.on('data',d=>{out+=d;const m=/C-Suite boardroom: (http:\/\/127\.0\.0\.1:\d+)/.exec(out);if(m){clearTimeout(t);resolve(m[1])}});
 });
 const s1=startSrv(db1);
 try{
  const o1=await waitOrigin(s1);
  const v2=JSON.stringify({schemaVersion:2,globalDefault:{provider:'anthropic',model:'claude-sonnet-5-5'},assignments:{daniel:{provider:'openrouter',model:'openrouter/free'}}});
  const saveRes=await fetch(o1+'/api/runtime/profile',{method:'POST',headers:{origin:o1,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({action:'save',profileJson:v2})});
  assert.equal(saveRes.status,200);
 }finally{if(s1.exitCode===null){const d=once(s1,'exit');s1.kill();await d}}

 const s2=startSrv(db1),sOther=startSrv(db2);
 try{
  const [o2,oOther]=await Promise.all([waitOrigin(s2),waitOrigin(sOther)]);
  assert.notEqual(o2,oOther);
  const got2=await (await fetch(o2+'/api/runtime/profile')).json();
  assert.equal(JSON.parse(got2.profile).globalDefault.model,'claude-sonnet-5-5');
  const gotOther=await (await fetch(oOther+'/api/runtime/profile')).json();
  assert.equal(gotOther.profile,null,'Separate workspace must not see saved profile');
  const delRes=await fetch(o2+'/api/runtime/profile',{method:'POST',headers:{origin:o2,'x-boardroom-request':'1','Content-Type':'application/json'},body:JSON.stringify({action:'delete'})});
  assert.equal(delRes.status,200);
  const afterDel=await (await fetch(o2+'/api/runtime/profile')).json();
  assert.equal(afterDel.profile,null);
 }finally{
  for(const c of [s2,sOther])if(c.exitCode===null){const d=once(c,'exit');c.kill();await d}
  rmSync(dir1,{recursive:true,force:true});rmSync(dir2,{recursive:true,force:true});
 }
});

test('parseLoopbackMockUrl requires explicit test opt-in and rejects malformed or non-loopback endpoints',()=>{
 const prev=process.env.C_SUITE_ALLOW_LOOPBACK_MOCKS;
 try{
  delete process.env.C_SUITE_ALLOW_LOOPBACK_MOCKS;
  assert.equal(parseLoopbackMockUrl('http://127.0.0.1:9000/or'),null);
  process.env.C_SUITE_ALLOW_LOOPBACK_MOCKS='1';
  assert.equal(parseLoopbackMockUrl('http://127.0.0.1:9000/or/'),'http://127.0.0.1:9000/or');
  for(const bad of ['http://127.0.0.1.evil.com:9000','http://u:p@127.0.0.1:9000','https://127.0.0.1:9000','http://127.0.0.1:80','http://127.0.0.1:9000/a/../b','http://127.0.0.1:9000?q=1','not-a-url']){
   assert.throws(()=>parseLoopbackMockUrl(bad),/Invalid loopback mock URL/);
  }
 }finally{
  if(prev===undefined)delete process.env.C_SUITE_ALLOW_LOOPBACK_MOCKS;
  else process.env.C_SUITE_ALLOW_LOOPBACK_MOCKS=prev;
 }
});
