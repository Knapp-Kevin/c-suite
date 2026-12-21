// Run explicitly with Playwright available. This fixture never calls a real provider.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
for(const mode of ['browser','mobile','desktop bridge fixture'])test(mode+' Settings to direct and council with local-only routing', {timeout:40000},async t=>{
 const desktop=mode.startsWith("desktop");
 const root=await mkdtemp(join(tmpdir(),'suite-gg-'));
 const child=fork(new URL('./fixtures/gg-browser-server.mjs',import.meta.url),[],{env:{C_SUITE_LOCAL_SESSION:desktop?'1':'0',PATH:process.env.PATH,TEST_WORKSPACE:root},stdio:['ignore','pipe','inherit','ipc']});
 const calls=[],errors=[];
 child.on('message',m=>calls.push(m));
 t.after(async()=>{if(child.exitCode===null){const exit=once(child,'exit');child.kill();await exit}await rm(root,{force:true,recursive:true})});
 const base=(await once(child.stdout,'data'))[0].toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
 t.after(()=>browser.close());
 const p=await browser.newPage({viewport:mode==='mobile'?{width:390,height:844}:{width:1280,height:900}});
 let saved=null;
 if(desktop){
  await p.exposeFunction('testBridge',(command,args)=>{
   if(command==='desktop_status')return {allowPaidPolicy:false};
   if(command==='load_desktop_profile')return saved;
   if(command==='save_desktop_profile'){saved=args.profileJson;return null}
   throw Error('Unexpected desktop action');
  });
  await p.addInitScript(()=>{window.__TAURI__={core:{invoke:window.testBridge}}});
  for(const data of [{action:'setPolicy',allowPaid:true},{action:'setKey',provider:'openrouter',key:'fixture'}]){
   const r=await p.request.post(base+'/api/runtime/credentials',{headers:{origin:base,'X-Boardroom-Request':'1'},data});
   assert.equal(r.status(),403);
  }
 }
 p.setDefaultTimeout(4500);
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{if(r.request().url().startsWith(base+'/'))return r.continue();errors.push('External request');return r.abort()});
 const select=(id,v)=>p.selectOption('#'+id,v),click=id=>p.click('#'+id);
 await p.goto(base);await click('nav-organization');await p.fill('#org','Fixture Company');await click('apply');
 await click('nav-settings');if(!desktop)await select('sessionKeyProvider','ggcore');
 await p.fill('#sessionKeyValue','test-session-only');await p.fill('#ggContext','262144');await click('saveSessionKey');
 await select('globalProvider','ggcore');await select('model','local-model');
 assert.equal(await p.inputValue('#sessionKeyValue'),'');
 assert.equal(await p.isChecked('#sessionAllowPaid'),false);
 assert.equal(await p.locator('#model option[value="embed"]').count(),0);
 await click('checkGG');await p.locator('#ggResult').filter({hasText:'READY confirmed'}).waitFor();
 assert.equal(calls[0].workspace,false);
 await click('nav-consult');await p.fill('#prompt','Compare the operating options.');
 assert.ok(await p.isDisabled('#send'));await p.check('#providerConsent');await click('send');
 await p.getByText('Chair recommendation',{exact:true}).first().waitFor();
 assert.equal(calls[1].model,'local-model');
 await click('nav-settings');await p.click('#officerAssignmentsPanel summary');
 await select('routeOfficer','nadia');await select('routeProvider','ggcore');await click('loadRouteModels');
 await select('routeModel','product-model');await click('saveRoute');await click('saveInferenceProfile');
 await p.locator('#inferenceProfileStatus').filter({hasText:'Assignments saved'}).waitFor();
 const profile=desktop?saved:await readFile(join(root,'workspace.sqlite.inference-profile.json'),'utf8');
 assert.ok(!profile.includes('test-session-only'));
 assert.equal(JSON.parse(profile).assignments.nadia.model,'product-model');
 await p.reload();await click('nav-settings');await p.waitForSelector('#model option[value="local-model"]',{state:'attached'});
 assert.equal(await p.inputValue('#model'),'local-model');
 await p.click('#officerAssignmentsPanel summary');await click('validateInferenceProfile');
 await p.locator('#inferenceProfileStatus').filter({hasText:'All explicit assignments checked'}).waitFor();
 await click('nav-organization');await p.fill('#org','Fixture Company');await click('apply');await click('nav-consult');
 await select('mode','council');await p.check('#inviteList input[value="nadia"]');
 await p.click('#localMethods summary');
 for(const id of ['alex','nadia'])await p.selectOption('#localChoices select[data-officer="'+id+'"]','decision-tradeoff-workbench');
 await p.check('#providerConsent');await p.fill('#prompt','Compare the operating options.');await click('send');
 await p.getByText('Specialist recommendation',{exact:true}).first().waitFor();
 await p.getByText('Chair recommendation',{exact:true}).first().waitFor();
 assert.deepEqual(calls.map(c=>c.model),['local-model','local-model','product-model','local-model']);
 assert.equal(calls.at(-1).peer,true);assert.ok(calls.slice(1).every(c=>c.workspace));
 await click('nav-settings');
 await p.route('**/api/models?provider=ggcore',async r=>{
  const response=await r.fetch(),data=await response.json();
  await r.fulfill({response,json:{...data,models:data.models.filter(m=>m.id!=='product-model')}});
 });
 await click('refresh');await p.waitForSelector('#refresh:enabled');
 await click('nav-consult');await p.check('#providerConsent');assert.ok(await p.isDisabled('#send'));
 await click('nav-settings');if(!desktop)await select('sessionKeyProvider','ggcore');await click('removeSessionKey');
 await p.waitForSelector('#model option[value="local-model"]',{state:'detached'});
 await click('nav-consult');assert.ok(await p.isDisabled('#send'));
 assert.deepEqual(errors,[]);
});
