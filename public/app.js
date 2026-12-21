const $=id=>document.getElementById(id);
const state={followUps:[],artifactEdits:new Map(),guidedPin:null,recovery:null,profileBlocked:false,officerInference:{},providers:[],providerState:{},routeModels:[],view:'consult',presentation:'workspace',artifactFilter:{type:'',status:'',search:''},agents:[],models:[],selected:'alex',org:null,workspace:null,meetingId:null,turn:0,persistenceFailed:false,knowledge:[],evidenceRequirements:[],reassessment:null,decisionEvents:[],supersessions:[],history:[],receipts:[],artifacts:[],preferences:{},skillChoice:{},busy:false,allowPaid:false,hasKey:false,inAppCredentials:false,globalProvider:'openrouter',globalModel:'openrouter/free'};
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const agent=id=>state.agents.find(a=>a.id===id);
// Voice is optional and scoped to this browser session/organization. The
// local preview must be explicitly enabled by the operator and the principal.
let voiceQueue=null,voiceModules=null,sonicRiftModule=null,voiceProfiles=[],voiceLoadEpoch=0,voiceLoading=false,voiceNotice='';
let pendingSpeech=[],testingVoices=false,voiceStatusLive;
let voiceProviderChoice='none',sonicRiftCatalog=[],sonicRiftModels=[],sonicRiftSavedVoices={},sonicRiftLoaded=false,previewAbort=null;
function syncVoiceSpeaker(status){
 if(typeof meetingInFlight==='undefined'||meetingInFlight)return;
 const speaking=status?.active&&status.activeOfficer?status.activeOfficer:null;
 if(activeSpeaker!==speaking){
  activeSpeaker=speaking;
  for(const b of document.querySelectorAll('.officer'))b.setAttribute('aria-pressed',String(b.dataset.id===state.selected));
  for(const b of document.querySelectorAll('.officer'))b.setAttribute('data-active-speaker',String(!!speaking&&b.dataset.id===speaking));
  syncBoardroom3d();
 }
}
function voiceAvailable(){
 if(voiceProviderChoice==='sonic-rift-local')return state.sonicRiftSupported===true;
 return voiceProviderChoice==='browser-local-speech'&&state.localVoiceEnabled===true;
}
function playbackNotice(status,manual){
 if(voiceProviderChoice==='none')return 'Text only. Choose a voice provider in Settings.';
 if(!voiceAvailable())return 'Voice preview disabled by operator. Text remains available.';
 if(status?.fault)return 'Local voice failed. Text remains available. Reload voices before retrying.';
 if(testingVoices&&status?.active)return 'Voice test · '+voiceSample(agent(status.activeOfficer));
 if(status?.active)return (agent(status.activeOfficer)?.name??status.activeOfficer)+' · '+(status.enabled?'reading reply':'stopping')+' · '+status.queued+' queued';
 if(!status?.enabled)return (voiceProviderChoice==='sonic-rift-local'?'Voice off (Sonic Rift selected).':'Voice off.')+' Load local voices and consent to enable.';
 if(status.muted)return 'Voice muted';
 if(!manual)return 'Voice enabled for new completed replies';
 return pendingSpeech.length?'Replies ready. Choose Play latest replies.':'Voice enabled. Waiting for new replies.';
}
function voiceSample(a){return 'This is '+a.name+'. This is a local voice test.'}
function voiceControls(){
 const status=voiceQueue?.status();
 const available=voiceAvailable();
 const stopFocused=document.activeElement===$('voiceStop');
 const finished=!status?.active&&!status?.queued;
 if(finished)testingVoices=false;
 $('voiceTest').disabled=!status?.enabled||status.muted||!finished||state.busy||!!pendingSpeech.length;
 if(status?.fault){pendingSpeech=[];$('voiceConsent').checked=false}
 const manual=$('voiceOnDemand').checked;
 $('voiceOnDemand').disabled=!available||!!status?.enabled||!!status?.active||state.busy;
 $('voicePlay').hidden=!manual;
 $('voicePlay').disabled=!manual||!pendingSpeech.length||!status?.enabled||status.muted||status.active||state.busy;
 syncVoiceSpeaker(status);
 const configured=!voiceLoading&&voiceProfiles.length===state.agents.length&&voiceProfiles.length===9&&voiceProfiles.every(p=>p.select.value);
 $('voiceLoad').disabled=!available||voiceLoading||state.busy||!!status?.enabled||!!status?.active;
 $('voiceConsent').disabled=!available||!configured||!!status?.enabled||!!status?.active||!!status?.fault||state.busy;
 $('voiceEnable').disabled=!available||!state.org||!configured||!$('voiceConsent').checked||!!status?.enabled||!!status?.active||!!status?.fault||state.busy;
 $('voiceRate').disabled=!available||!configured;
 for(const p of voiceProfiles)p.select.disabled=!!status?.enabled||!!status?.active||state.busy;
 $('voicePlayback').hidden=!status?.enabled&&!status?.active;
 $('voiceMute').disabled=!status?.enabled;$('voiceMute').setAttribute('aria-pressed',String(!!status?.muted));
 $('voiceMute').textContent=status?.muted?'Unmute':'Mute';
 if(stopFocused&&finished&&state.view==='consult'){
  if(status.enabled)$('voiceMute').focus();
  else $('voiceSetup').querySelector('summary').focus();
 }
 $('voiceStop').disabled=finished;
 $('voiceDisable').disabled=!status?.enabled&&!status?.active;
 // Keep captions readable without asking assistive technology to echo each speaker.
 const live=finished?'polite':'off';
 if(voiceStatusLive!==live){voiceStatusLive=live;$('voiceStatus').setAttribute('aria-live',live)}
 const notice=voiceNotice||playbackNotice(status,manual);
 if($('voiceStatus').textContent!==notice)$('voiceStatus').textContent=notice;
}
function resetVoiceCatalog(){
 disableVoice();voiceProfiles=[];voiceModules=null;$('voiceProfiles').replaceChildren();
}
function disableVoice(){
 pendingSpeech=[];
 voiceLoadEpoch++;voiceLoading=false;voiceNotice='';
 previewAbort?.abort();previewAbort=null;
 voiceQueue?.disable();$('voiceConsent').checked=false;voiceControls();
}
function populatePanelVoiceProfiles(voices,preferred){
 voiceProfiles=[];$('voiceProfiles').replaceChildren();voiceQueue=null;$('voiceConsent').checked=false;
 for(const [i,a] of state.agents.entries()){
  const label=el('label',a.name+' voice'),select=el('select');
  select.id='voice-'+a.id;select.setAttribute('aria-label',a.name+' voice');
  for(const v of voices){const option=el('option',v.label);option.value=v.id;select.append(option)}
  const wanted=preferred?.[a.id];
  if(preferred&&!(wanted&&voices.some(v=>v.id===wanted))){const option=el('option','Choose a voice for '+a.name);option.value='';select.prepend?select.prepend(option):select.append(option);select.value=''}
  else select.value=(wanted&&voices.some(v=>v.id===wanted))?wanted:voices[i%voices.length].id;
  select.onchange=()=>{$('voiceConsent').checked=false;voiceControls()};
  label.append(select);$('voiceProfiles').append(label);voiceProfiles.push({id:a.id,select});
 }
}
$('voiceLoad').onclick=async()=>{
 const usingSonicRift=voiceProviderChoice==='sonic-rift-local';
 const available=voiceAvailable();
 if($('voiceLoad').disabled||!available)return;
 const epoch=++voiceLoadEpoch;voiceLoading=true;voiceProfiles=[];$('voiceProfiles').replaceChildren();$('voiceConsent').checked=false;voiceNotice=usingSonicRift?'Connecting to local Sonic Rift voices…':'Loading local device voices…';voiceControls();
 try{
  if(usingSonicRift){
   const [sr,queue]=await Promise.all([import('/sonic-rift-voice.mjs'),import('/voice-queue.mjs')]);
   if(epoch!==voiceLoadEpoch)return;
   sonicRiftModule=sr;voiceModules={local:null,queue};
   const [h,v]=await Promise.all([api('/api/voice/sonic-rift/health'),api('/api/voice/sonic-rift/voices')]);
   if(epoch!==voiceLoadEpoch)return;
   if(!h?.reachable)throw Error('Sonic Rift local service unavailable. Text remains available.');
   const rawVoices=Array.isArray(v?.voices)?v.voices:[];
   if(!rawVoices.length)throw Error('Sonic Rift returned no voices. Text remains available.');
   sonicRiftCatalog=rawVoices.map(x=>({id:x.id??x.name,label:(x.name??x.id)+(x.language?' ('+x.language+')':'')}));
   sonicRiftLoaded=true;
   const preferred={...sr.DEFAULT_KOKORO_VOICES,...Object.fromEntries(Object.entries(sonicRiftSavedVoices).filter(([,v])=>v))};
   populatePanelVoiceProfiles(sonicRiftCatalog,preferred);
   renderSonicRiftOfficerVoices();
   voiceNotice=sonicRiftCatalog.length<9?'Sonic Rift loaded fewer than nine voices; review assignments before consenting.':'Sonic Rift voices loaded. Review the nine voice assignments, then consent.';
  }else{
   const [local,queue]=await Promise.all([import('/local-voice.mjs'),import('/voice-queue.mjs')]);
   if(epoch!==voiceLoadEpoch)return;
   voiceModules={local,queue};
   const voices=local.localVoices(globalThis.speechSynthesis);
   if(!voices.length||typeof globalThis.SpeechSynthesisUtterance!=='function')throw Error('No local speech voice available. Text remains available.');
   populatePanelVoiceProfiles(voices.map(v=>({id:v.voiceURI,label:v.name+' ('+v.lang+')'})),null);
   voiceNotice=voices.length<9?'Local voices loaded. Some executives share a device voice; review assignments before consenting.':'Review the nine voice assignments, then consent.';
  }
 }catch(e){
  if(epoch===voiceLoadEpoch){voiceProfiles=[];$('voiceProfiles').replaceChildren();voiceNotice=e.message||'Local voice unavailable. Text remains available.'}
 }finally{if(epoch===voiceLoadEpoch){voiceLoading=false;voiceControls()}}
};
$('voiceConsent').onchange=()=>{voiceNotice='';voiceControls()};
$('voiceEnable').onclick=()=>{
 const usingSonicRift=voiceProviderChoice==='sonic-rift-local';
 const available=voiceAvailable();
 if($('voiceEnable').disabled||!voiceModules||!available||voiceQueue?.status().active)return;
 const profiles=Object.fromEntries(voiceProfiles.map(p=>[p.id,p.select.value]));
 let adapter;
 if(usingSonicRift){
  if(!sonicRiftModule||Object.values(profiles).some(id=>!sonicRiftCatalog.some(v=>v.id===id))){voiceNotice='Selected Sonic Rift voice unavailable. Reload voices.';voiceControls();return}
  adapter=sonicRiftModule.createSonicRiftVoiceAdapter({model:$('sonicRiftModel').value||'hexgrad/Kokoro-82M'});
 }else{
  const voices=voiceModules.local.localVoices(globalThis.speechSynthesis);
  if(Object.values(profiles).some(id=>!voices.some(v=>v.voiceURI===id))){voiceNotice='A selected local voice disappeared. Reload voices.';voiceControls();return}
  adapter=voiceModules.local.createLocalVoiceAdapter({synth:globalThis.speechSynthesis,Utterance:globalThis.SpeechSynthesisUtterance});
 }
 // Server preview flag or local Sonic Rift loopback is the operator admission; consent is session-specific.
 voiceQueue=voiceModules.queue.createVoiceQueue({adapter,admission:{providerId:adapter.id,approved:true,dataHandling:'local-only',cost:'zero',remoteFallback:false},profiles,onStatus:voiceControls});
 voiceNotice='';voiceQueue.setRate(Number($('voiceRate').value)||1);if(voiceQueue.enable($('voiceConsent').checked===true)){$('voiceSetup').open=false;$('voiceSetup').querySelector?.('summary')?.focus()}voiceControls();
};
$('voiceRate').onchange=()=>voiceQueue?.setRate(Number($('voiceRate').value));
$('voiceTest').onclick=()=>{
 if($('voiceTest').disabled||state.view!=='consult')return;
 testingVoices=true;
 for(const a of state.agents)voiceQueue.enqueue({officerId:a.id,text:voiceSample(a)});
 $('voiceStop').focus();
};
$('voicePlay').onclick=()=>{
 if($('voicePlay').disabled||state.view!=='consult'||state.persistenceFailed)return;
 for(const item of pendingSpeech.splice(0))voiceQueue.enqueue(item);
 voiceControls();$('voiceStop').focus();
};
$('voiceStop').onclick=()=>{voiceQueue?.stop();$('voiceMute').focus()};
$('voiceDisable').onclick=()=>{disableVoice();$('voiceSetup').querySelector('summary').focus()};
globalThis.addEventListener?.('pagehide',disableVoice);
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)disableVoice()});
$('voiceMute').onclick=()=>{pendingSpeech=[];voiceQueue?.setMuted(!voiceQueue.status().muted);voiceControls()};
function speakCompleted(result){
 if(!voiceQueue?.status().enabled||voiceQueue.status().muted||state.view!=='consult'||state.persistenceFailed)return;
 if(state.workspace&&result.persistence?.status!=='saved')return;
 const items=result.results.map(({id,text})=>({officerId:id,text}));
 if($('voiceOnDemand').checked){pendingSpeech=items;voiceControls();return}
 for(const item of items)voiceQueue.enqueue(item);
}
let activeAbort=null,activeTurnId=null,stopRequested=false,meetingInFlight=false;
function cancelledError(message){return Object.assign(Error(message),{meetingCancelled:true})}
function error(msg=''){$('error').textContent=msg;$('error').hidden=!msg}
async function api(path,options){const r=await fetch(path,options);const d=await r.json();if(!r.ok)throw Error(d.error??'Request failed');return d}
function eventReader(onProgress){
 let turnId=null,meetingId=null,sequence=0,terminal=false,result;
 return {accept(e){
  if(terminal||!e||e.schemaVersion!==1||typeof e.turnId!=='string'||typeof e.meetingId!=='string'||e.sequence!==sequence+1||e.eventId!==e.turnId+':'+e.sequence)throw Error('Invalid meeting event sequence');
  if(sequence===0){if(e.type!=='turn.started')throw Error('Missing meeting start');turnId=e.turnId;meetingId=e.meetingId}
  else if(e.turnId!==turnId||e.meetingId!==meetingId||e.type==='turn.started')throw Error('Meeting event identity changed');
  if(!['turn.started','officer.started','officer.returned','officer.failed','turn.completed','turn.failed','turn.cancelled'].includes(e.type))throw Error('Unknown meeting event');
  sequence=e.sequence;
  if(e.type==='turn.cancelled'){terminal=true;throw cancelledError(e.payload?.error??'Meeting cancelled before local commit')}
  if(e.type==='turn.failed'){terminal=true;throw Object.assign(Error(e.payload?.error??'Meeting failed'),{meetingFailed:true})}
  if(e.type==='turn.completed'){terminal=true;result=e.payload?.result;if(!result||!Array.isArray(result.results)||!Array.isArray(result.errors)||!Array.isArray(result.receipts))throw Error('Invalid meeting result')}
  else onProgress(e);
 },finish(){if(!terminal||!result)throw Error('Meeting connection ended before final result; check the saved archive before retrying');return result}};
}
function showProgress(e){
 const p=e.payload??{},who=agent(p.officerId)?.name??p.officerId??'Executive';
 if(e.type==='turn.started'){activeTurnId=e.turnId;$('status').textContent='Meeting started';controls()}
 else if(e.type==='officer.started')$('status').textContent=who+' · '+p.phase+' · call '+p.call+' in progress';
 else if(e.type==='officer.returned')$('status').textContent=who+' · response received; validating';
 else if(e.type==='officer.failed')$('status').textContent=who+' · '+p.phase+' failed';
 $('meetingProgress').textContent=$('status').textContent;
 activeSpeaker=e.type==='officer.started'?p.officerId:null;
 for(const b of document.querySelectorAll('.officer'))b.setAttribute('data-active-speaker',String(e.type==='officer.started'&&b.dataset.id===p.officerId));
 syncBoardroom3d();
}
async function meetingRequest(request,submission=null){
 const options={...(activeAbort?{signal:activeAbort.signal}:{}),method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(request)};
 if(!state.meetingEvents)return api('/api/meeting',options);
 options.headers.Accept='application/x-ndjson';if(submission)options.headers['X-Boardroom-Submission']=submission;
 const response=await fetch('/api/meeting',options);
 if(!response.ok){const d=await response.json();throw Error(d.error??'Meeting failed')}
 if(!(response.headers.get('content-type')??'').startsWith('application/x-ndjson')||!response.body)throw Error('Meeting stream unavailable; no automatic retry');
 const reader=response.body.getReader(),decoder=new TextDecoder(),events=eventReader(showProgress);let pending='';
 try{
  while(true){const {done,value}=await reader.read();pending+=decoder.decode(value,{stream:!done});if(pending.length>4000000)throw Error('Meeting event too large');let i;while((i=pending.indexOf('\n'))>=0){const line=pending.slice(0,i);pending=pending.slice(i+1);if(line)events.accept(JSON.parse(line))}if(done)break}
  if(pending.trim())throw Error('Incomplete meeting event');return events.finish();
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
$('stopMeeting').onclick=async()=>{
 if(!meetingInFlight||stopRequested)return;stopRequested=true;controls();
 if(!activeTurnId){activeAbort?.abort();$('meetingProgress').textContent='Connection stop requested; check archive before retrying';return}
 const target=activeTurnId;
 try{const ack=await api('/api/meeting/cancel',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({turnId:target})});if(ack.requested!==true||ack.turnId!==target)throw Error('Cancellation acknowledgement mismatch');if(meetingInFlight&&activeTurnId===target)$('meetingProgress').textContent='Stop requested; awaiting terminal result'}catch(e){if(meetingInFlight&&activeTurnId===target){stopRequested=false;error(e.message);controls()}}
};
$('conferenceStop').onclick=()=>$('stopMeeting').onclick();
function conferenceStopControls(){
 const button=$('conferenceStop'),visible=state.presentation==='conference'&&meetingInFlight;
 if(!visible&&document.activeElement===button)$('presentationConference').focus?.();
 button.hidden=!visible;button.disabled=!visible||stopRequested||(!activeAbort&&!activeTurnId);
}
function clearRecovery(){state.recovery=null;$('recoveryView').replaceChildren();$('recoverMeeting').hidden=true}
function inspectReplay(events,target){
 if(!Array.isArray(events)||!events.length||events.length>32)throw Error('Invalid recovery events');
 const reader=eventReader(()=>{});
 for(let i=0;i<events.length;i++){
  const e=events[i];if(target.turnId&&e?.turnId!==target.turnId)throw Error('Recovered turn identity changed');
  try{reader.accept(e)}catch(error){if(i===events.length-1&&(error.meetingCancelled||error.meetingFailed))return {status:error.meetingCancelled?'cancelled':'failed',message:error.message};throw error}
 }
 const result=reader.finish();if(result.submissionId!==target.submissionId||(result.persistence?.organizationId&&result.persistence.organizationId!==target.organizationId))throw Error('Recovered submission identity changed');
 return {status:'completed',result};
}
$('recoverMeeting').onclick=()=>workspaceOperation(async()=>{
 const target=state.recovery;if(!target||state.workspace?.id!==target.organizationId||state.workspace?.revision!==target.organizationRevision)return;
 const d=await api('/api/meeting/replay',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({organizationId:target.organizationId,organizationRevision:target.organizationRevision,submissionId:target.submissionId})});
 const view=$('recoveryView');view.replaceChildren();let message;
 if(d.status==='active')message='Original submission still active. Check again; do not resend.';
 else if(d.status==='unavailable')message='Replay unavailable. The outcome is uncertain; inspect the saved archive before starting a new meeting.';
 else if(d.status==='committed'){if(typeof d.meetingId!=='string'||!Number.isSafeInteger(d.turn)||d.turn<1)throw Error('Invalid committed receipt');message='Original submission committed: meeting '+d.meetingId+' / turn '+d.turn+'. Inspect the saved archive. No inference was repeated.'}
 else if(d.status==='replay'){const recovered=inspectReplay(d.events,target);message='Recovered '+recovered.status+' terminal record. Read-only; not added to the conversation. '+(recovered.message??'Inspect the result and saved archive before starting a new meeting.');if(recovered.result)view.append(el('pre',JSON.stringify(recovered.result,null,2)))}
 else throw Error('Invalid recovery response');
 view.append(el('p',message));
});
const VIEWS=['consult','briefing','artifacts','knowledge','organization','settings'];
function focusViewHeading(view){
 const heading=$('view-'+view).querySelector?.('h1');
 if(heading){heading.tabIndex=-1;heading.focus()}
}
function showView(view){
 if(!VIEWS.includes(view))return;
 const previous=state.view,active=document.activeElement;
 const moveFocus=previous!==view&&active&&$('view-'+previous).contains?.(active);
 if(previous==='consult'&&view!=='consult')disableVoice();state.view=view;followSummary();
 for(const id of VIEWS){$('view-'+id).hidden=id!==view;$('nav-'+id).setAttribute('aria-pressed',String(id===view))}
 if(moveFocus)focusViewHeading(view);
}
for(const id of VIEWS)$('nav-'+id).onclick=()=>showView(id);
let boardroom3d=null,boardroom3dLoading=null,activeSpeaker=null,cameraPreset='overview';
function setCameraPreset(preset){
 if(!['overview','focus','head'].includes(preset))return;
 cameraPreset=preset;
 $('camOverview').setAttribute('aria-pressed',String(preset==='overview'));
 $('camFocus').setAttribute('aria-pressed',String(preset==='focus'));
 $('camHead').setAttribute('aria-pressed',String(preset==='head'));
 if(boardroom3d){
  boardroom3d.focusCamera(preset==='overview'?'boardroom':preset,preset==='focus'?state.selected:null);
 }
}
$('camOverview').onclick=()=>setCameraPreset('overview');
$('camFocus').onclick=()=>setCameraPreset('focus');
$('camHead').onclick=()=>setCameraPreset('head');
function boardroom3dPayload(){
 const latest=state.artifacts[0];
 const artifactSummary=latest?latest.title+' ('+latest.type+')':state.artifacts.length+' artifact(s)';
 return {
  selected:state.selected,
  speaker:activeSpeaker,
  orgName:state.org?.name??'No organization selected',
  artifactSummary,
  officers:state.agents.map(a=>({id:a.id,name:a.name,role:a.role}))
 };
}
function syncBoardroom3d(){
 if(boardroom3d&&state.presentation==='immersive3d')boardroom3d.setState(boardroom3dPayload());
}
async function activateBoardroom3d(){
 if(boardroom3d){boardroom3d.resize?.();syncBoardroom3d();return}
 if(boardroom3dLoading)return boardroom3dLoading;
 $('boardroom3dStatus').textContent='Loading 3D boardroom assets…';
 boardroom3dLoading=(async()=>{
  try{
   const mod=await import('/boardroom-3d.mjs');
   if(state.presentation!=='immersive3d')return;
   boardroom3d=await mod.mountBoardroom3d({
    container:$('boardroom3dStage'),
    canvas:$('boardroom3dCanvas'),
    statusEl:$('boardroom3dStatus'),
    displayEl:$('boardroom3dDisplay'),
    onSelectOfficer:id=>{if(!state.busy)selectOfficer(id)},
    onFallback:reason=>{
     boardroom3d?.dispose();boardroom3d=null;
     if(typeof window!=='undefined')delete window.__CSUITE_BOARDROOM_3D__;
     setPresentation('conference','3D Boardroom unavailable ('+reason+'); using still portraits.');
    }
   });
   if(boardroom3d){
    if(typeof window!=='undefined')window.__CSUITE_BOARDROOM_3D__=boardroom3d;
    syncBoardroom3d();
   }
  }catch(e){
   setPresentation('conference','3D Boardroom failed to load ('+e.message+'); using still portraits.');
  }finally{boardroom3dLoading=null}
 })();
 return boardroom3dLoading;
}
function setPresentation(mode,note=''){
 if(!['workspace','conference','immersive3d'].includes(mode))return;
 state.presentation=mode;conferenceStopControls();$('view-consult').setAttribute('data-presentation',mode);
 $('presentationWorkspace').setAttribute('aria-pressed',String(mode==='workspace'));
 $('presentationConference').setAttribute('aria-pressed',String(mode==='conference'));
 $('presentation3d').setAttribute('aria-pressed',String(mode==='immersive3d'));
 $('boardroom3dStage').hidden=mode!=='immersive3d';
 if(mode==='immersive3d'){
  $('presentationDescription').textContent=note||'3D Boardroom · portable glTF executives · shared meeting and artifacts';
  void activateBoardroom3d();
 }else{
  $('presentationDescription').textContent=note||(mode==='conference'?'Conference view · fictional AI executives · still portraits · shared meeting and artifacts':'Workspace view · shared meeting and artifacts');
 }
}
$('presentationWorkspace').onclick=()=>setPresentation('workspace');
$('presentationConference').onclick=()=>setPresentation('conference');
$('presentation3d').onclick=()=>setPresentation('immersive3d');
setPresentation('workspace');

function updateOverview(){
 const counts={countDocuments:state.artifacts.filter(a=>a.type==='document').length,countCharts:state.artifacts.filter(a=>a.type==='chart').length,countDrafts:state.artifacts.filter(a=>a.type==='decision'&&a.status==='draft').length,countApproved:state.artifacts.filter(a=>a.type==='decision'&&a.status==='principal-approved').length,countKnowledge:state.knowledge.filter(k=>k.active).length};
 for(const [key,value] of Object.entries(counts))$(key).textContent=String(value);
 $('activeOrganization').textContent=state.org?.name??'No organization selected';
 $('workspaceIdentity').textContent=state.org?state.org.name+' · '+(state.workspace?'saved workspace':'unsaved session'):'Select or create an organization to begin.';
 renderBriefing();
 syncBoardroom3d();
}
let briefingKey='';
function briefingRecords(){
 const orgId=state.workspace?.id??null;
 const artifacts=state.artifacts.filter(a=>orgId?a.organizationId===orgId:!a.organizationId);
 const {rows,gaps,overdue}=agenda();
 return {artifacts,rows,gaps,overdue,knowledge:state.knowledge.filter(k=>k.active)};
}
function reviewArtifacts(type,status){
 if(state.busy)return;
 state.artifactFilter={type,status,search:''};$('artifactType').value=type;$('artifactStatus').value=status;$('artifactSearch').value='';
 renderArtifacts();showView('artifacts');
}
function briefingSection(title,count,empty){
 const s=el('section',null,'artifactPanel briefing-section'),h=el('h2',title+' ('+count+')');s.append(h);
 if(!count)s.append(el('p',empty,'briefing-empty'));
 return s;
}
function renderBriefing(){
 const root=$('briefingReport');if(!root)return;
 const r=briefingRecords(),officer=id=>agent(id)?.name??id;
 const key=JSON.stringify([state.workspace?.id,state.busy,r.artifacts.map(a=>[a.artifactId??a.id,a.revision,a.status]),r.rows.map(x=>x.label),r.gaps.map(g=>[g.id,g.revision,g.status]),r.knowledge.map(k=>[k.id,k.revision])]);
 if(key===briefingKey)return;briefingKey=key;
 root.replaceChildren();
 if(!state.org){$('briefingSummary').textContent='Select or create an organization; the briefing fills in as you consult the executive team.';return}
 const drafts=r.artifacts.filter(a=>a.type==='decision'&&a.status==='draft'),approved=r.artifacts.filter(a=>a.type==='decision'&&a.status==='principal-approved'),work=r.artifacts.filter(a=>a.type!=='decision');
 $('briefingSummary').textContent=drafts.length+' decision'+(drafts.length===1?'':'s')+' awaiting you · '+r.gaps.length+' open evidence request'+(r.gaps.length===1?'':'s')+' · '+r.overdue+' overdue follow-up'+(r.overdue===1?'':'s')+' · '+work.length+' work product'+(work.length===1?'':'s')+(state.workspace?'':' · unsaved session: records clear when you leave');
 const pending=briefingSection('Decisions awaiting you',drafts.length,'No decision drafts are waiting. Ask an executive for a recommendation in Consult.');
 for(const a of drafts){const b=el('article',null,'artifact');b.append(el('h3',a.title),el('small',officer(a.officerId)+' · draft'+(a.approvalBlocked?' · needs reassessment before approval':'')));pending.append(b)}
 if(drafts.length){const go=el('button','Review decision drafts','secondary');go.type='button';go.disabled=state.busy;go.onclick=()=>reviewArtifacts('decision','draft');pending.append(go)}
 const team=briefingSection('Executive contributions',new Set(r.artifacts.map(a=>a.officerId)).size,'No executive work products yet.');
 const byOfficer=new Map();for(const a of r.artifacts){const list=byOfficer.get(a.officerId)??[];list.push(a);byOfficer.set(a.officerId,list)}
 for(const [id,list] of byOfficer){const b=el('article',null,'artifact'),n=t=>list.filter(a=>a.type===t).length,latest=list[list.length-1];b.append(el('h3',officer(id)),el('small',n('document')+' document(s) · '+n('chart')+' chart(s) · '+n('decision')+' decision(s)'),el('p','Latest: '+latest.title+' ('+latest.type+')'));team.append(b)}
 const products=briefingSection('Latest work products',work.length,'Documents and charts the executives produce appear here.');
 for(const a of work.slice(-6).reverse()){const b=el('article',null,'artifact');b.append(el('h3',a.title),el('small',officer(a.officerId)+' · '+a.type+(a.evidenceStatus?' · '+a.evidenceStatus:'')));products.append(b)}
 if(work.length){const go=el('button','Open all work products','secondary');go.type='button';go.disabled=state.busy;go.onclick=()=>reviewArtifacts('','');products.append(go)}
 const gaps=briefingSection('Evidence the team still needs',r.gaps.length,'No open evidence requests.');
 for(const g of r.gaps){const b=el('article',null,'artifact');b.append(el('h3',g.request.need),el('small',officer(g.officerId)+' · '+g.request.priority+' · '+g.status));gaps.append(b)}
 if(r.gaps.length){const go=el('button','Answer with a document','secondary');go.type='button';go.disabled=state.busy;go.onclick=()=>showView('knowledge');gaps.append(go)}
 const follow=r.rows.filter(x=>x.open);
 const plan=briefingSection('Scheduled follow-ups',follow.length,'No follow-ups scheduled.');
 for(const x of follow){const b=el('article',null,'artifact');b.append(el('h3',x.a.title),el('small',officer(x.a.officerId)+' · '+x.label));plan.append(b)}
 const log=briefingSection('Approved decisions',approved.length,'No decisions approved yet.');
 for(const a of approved.slice(-6).reverse()){const b=el('article',null,'artifact');b.append(el('h3',a.title),el('small',officer(a.officerId)+' · approved by you'));log.append(b)}
 const docs=briefingSection('Documents on file',r.knowledge.length,'No documents added. Add one under Knowledge when the team asks for evidence.');
 if(r.knowledge.length){const ul=el('ul');for(const k of r.knowledge)ul.append(el('li',k.title));docs.append(ul)}
 root.append(pending,gaps,products,team,plan,log,docs);
}
function candidateOfficers(){const mode=$('mode').value;return mode==='direct'?[state.selected]:mode==='council'?['alex',...Array.from(document.querySelectorAll('#inviteList input:checked')).map(x=>x.value)]:state.agents.map(a=>a.id)}
function globalProviderHasKey(){const p=state.providers.find(x=>x.id===state.globalProvider);return p?!!p.hasKey:(state.globalProvider==='openrouter'&&state.hasKey)}
function routeReadiness(){const ids=candidateOfficers();return !state.profileBlocked&&ids.length>0&&ids.every(id=>{const route=state.officerInference[id];if(route)return route.verified===true&&!!state.providers.find(p=>p.id===route.provider&&p.hasKey)&&(!route.paid||state.allowPaid&&$('paid').checked);return globalProviderHasKey()&&(['openrouter','ggcore'].includes(state.globalProvider)||(state.allowPaid&&$('paid').checked))&&state.models.some(m=>m.id===$('model').value&&(m.free||state.allowPaid&&$('paid').checked))})}
function needsConsent(){return state.globalProvider!=='openrouter'||candidateOfficers().some(id=>state.officerInference[id]?.provider&&state.officerInference[id].provider!=='openrouter')||state.receipts.some(r=>r.inferenceDestinations?.some(p=>p!=='openrouter'))}
let followTarget=null;
function localDay(){
 const now=new Date();
 return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}
function agenda(){
 const today=localDay(),latest=new Map(state.followUps.map(x=>[x.artifactId,x]));
 const rows=state.artifacts.filter(a=>state.workspace&&a.organizationId===state.workspace.id&&a.type==='decision'&&['draft','principal-approved'].includes(a.status)).map(a=>{
  const last=latest.get(a.artifactId),current=last?.artifactRevision===a.revision?last:null;
  const open=current?.status==='scheduled',due=open?current.due:'';
  const stage=a.status==='draft'?'Decision pending':'Approved';
  const label=open?(due<today?'Overdue':due===today?'Due today':'Scheduled')+' · '+due:
   current?.status==='completed'?'Principal reported complete':current?.status==='cancelled'?'Follow-up cancelled':'No date set';
  return {a,last,open,due,label:stage+' · '+label};
 });
 rows.sort((x,y)=>(x.due||'~').localeCompare(y.due||'~'));
 const gaps=state.evidenceRequirements.filter(r=>['pending','review-required'].includes(r.status));
 return {rows,gaps,overdue:rows.filter(x=>x.open&&x.due<today).length,
  pending:rows.filter(x=>x.open||x.a.status==='draft').length};
}
function followSummary(){
 const {rows,gaps,overdue,pending}=agenda();
 const summary='Overdue '+overdue+' · Pending '+pending+' · Evidence requests '+gaps.length;
 for(const id of ['consultFollow','registerFollow']){
  const button=$(id);
  button.hidden=!state.workspace||(!rows.length&&!gaps.length);
  button.disabled=state.busy;
  button.textContent='Follow-ups · '+pending+(overdue?' ('+overdue+' overdue)':'')+(gaps.length?' · '+gaps.length+' evidence':'');
 }
 return summary;
}
function showAgenda(){
 followTarget=null;
 $('followForm').hidden=true;$('followList').hidden=false;
 $('followError').textContent='';
 $('followSummary').textContent=followSummary();
 const list=$('followList'),{rows,gaps}=agenda();
 list.replaceChildren();
 for(const row of rows){
  const b=el('button',row.a.title+' · '+row.label,'secondary');
  if(row.open)b.append(el('small',row.last.note));
  b.type='button';b.onclick=()=>editFollow(row);list.append(b);
 }
 if(gaps.length){
  list.append(el('h3','Evidence to review in Knowledge'));
  for(const r of gaps)list.append(el('p',(agent(r.officerId)?.name??r.officerId)+' · '+r.request.need));
 }
}
function editFollow(row){
 const {a,open,last}=row;
 followTarget=row;
 $('followList').hidden=true;$('followForm').hidden=false;
 $('followDecision').textContent=a.title+' · '+row.label;
 $('followBody').textContent=a.body+(open?'\nCurrent follow-up: '+last.note:'');
 const action=$('followAction');
 action.replaceChildren();
 for(const [value,label] of [['scheduled',a.status==='draft'?'Set review date':'Schedule commitment'],['completed','Report completed'],['cancelled','Cancel follow-up']]){
  if(value!=='scheduled'&&!open||value==='completed'&&a.status==='draft')continue;
  const option=el('option',label);option.value=value;action.append(option);
 }
 action.onchange=()=>{$('followDue').disabled=action.value!=='scheduled';if(action.value!=='scheduled')$('followDue').value=last.due};
 action.onchange();$('followDue').value=row.due;$('followNote').value='';
 const history=$('followHistory');history.replaceChildren();
 for(const x of state.followUps.filter(x=>x.artifactId===a.artifactId))history.append(el('li','Decision revision '+x.artifactRevision+' · '+x.status+' · due '+x.due+' · '+x.note+' · '+x.at));
 action.focus();
}
function closeFollow(){
 if(state.busy)return;
 if($('followNote').value.trim()&&followTarget&&!confirm('Discard the unsaved follow-up note?'))return;
 $('followDialog').close();followTarget=null;$('followNote').value='';
}
$('closeFollow').onclick=closeFollow;
$('followDialog').oncancel=e=>{e.preventDefault();closeFollow()};
$('backFollow').onclick=()=>{
 if(state.busy||$('followNote').value.trim()&&!confirm('Discard the unsaved follow-up note?'))return;
 showAgenda();$('closeFollow').focus();
};
for(const id of ['consultFollow','registerFollow'])$(id).onclick=()=>{
 if(!state.workspace||state.busy)return;
 showAgenda();$('followDialog').showModal();
};
$('followForm').onsubmit=async event=>{
 event.preventDefault();
 if(!followTarget||state.busy)return;
 const {a,last}=followTarget;
 if(a.organizationId!==state.workspace?.id)return;
 if(state.artifactEdits.has(editKey(a))){$('followError').textContent='Save or discard decision edits before recording a follow-up.';return}
 const note=$('followNote').value.trim();
 if(!note){$('followError').textContent='Enter a commitment, outcome or reason.';return}
 const status=$('followAction').value;
 if(status!=='scheduled'&&!confirm(status==='completed'?'Record this commitment as completed by principal report?':'Cancel this follow-up?'))return;
 state.busy=true;$('saveFollow').disabled=true;
 try{
  const result=await workspaceCommand({action:'recordFollowUp',organizationId:a.organizationId,contextRevision:state.workspace.revision,
   artifactId:a.artifactId,artifactRevision:a.revision,expectedRevision:last?.revision??0,status,due:$('followDue').value,note});
  state.followUps=result.followUps;$('followNote').value='';renderArtifacts();showAgenda();$('closeFollow').focus();
 }catch(e){$('followError').textContent=e.message}
 finally{state.busy=false;$('saveFollow').disabled=false;controls()}
};
function updateReadiness(){
 followSummary();
 const model=state.models.find(m=>m.id===$('model').value&&(m.free||(state.allowPaid&&$('paid').checked))),setup=$('consultSetup'),settings=$('consultSettings');
 const issues=[];if(!state.org)issues.push('Select or create an organization.');if(!routeReadiness())issues.push('Choose an eligible inference model or explicit officer assignments in Settings.');if(needsConsent()&&!$('providerConsent').checked)issues.push('Confirm sharing consultation context with assigned providers.');if(state.persistenceFailed)issues.push('Saved continuation is unavailable. Check the meeting archive, export unsaved results and start a new meeting.');
 if(state.org&&(state.org.name!==$('org').value.trim()||state.org.context!==$('context').value.trim()))issues.push('Apply or save edited organization context.');
 $('consultReadiness').textContent=issues.length?issues.join(' '):'Ready · '+(state.officerInference[state.selected]?state.officerInference[state.selected].provider+' / '+state.officerInference[state.selected].model:model?.id??'officer-specific routes')+(model?.free?' · free-only default':'')+' · '+(state.workspace?'saved meeting':'session only');
 setup.hidden=!!state.org&&!issues.includes('Apply or save edited organization context.');settings.hidden=routeReadiness();
 $('consultArchive').hidden=!state.persistenceFailed||!state.workspace;
 $('consultArtifacts').textContent='View records ('+state.artifacts.length+')';
}
$('consultSetup').onclick=()=>showView('organization');$('consultSettings').onclick=()=>showView('settings');$('consultArchive').onclick=()=>{showView('artifacts');$('archiveHeading').scrollIntoView?.({block:'start'})};$('consultArtifacts').onclick=()=>showView('artifacts');
$('org').oninput=controls;$('context').oninput=controls;$('model').onchange=()=>{resetLocalCheck();$('providerConsent').checked=false;if($('model').value)state.globalModel=$('model').value;renderRouteAssignments();controls()};
function readArtifactFilters(){state.artifactFilter={type:$('artifactType').value,status:$('artifactStatus').value,search:$('artifactSearch').value.trim().toLowerCase()};renderArtifacts()}
function resetArtifactFilters(){state.artifactFilter={type:'',status:'',search:''};for(const id of ['artifactType','artifactStatus','artifactSearch'])$(id).value=''}
for(const id of ['artifactType','artifactStatus'])$(id).onchange=readArtifactFilters;
$('artifactSearch').oninput=readArtifactFilters;
$('clearArtifactFilters').onclick=()=>{resetArtifactFilters();renderArtifacts()};
function councilChoices(){
 const box=$('localChoices'),ids=$('mode').value==='council'?candidateOfficers().filter(id=>(state.officerInference[id]?.provider??state.globalProvider)==='ggcore'):[];
 $('localMethods').hidden=!ids.length;
 if(box.dataset.officers!==ids.join(',')){
  box.dataset.officers=ids.join(',');
  box.replaceChildren();
  for(const id of ids){
   const a=agent(id),label=el('label',a.name),select=el('select');
   select.dataset.officer=id;
   const all=el('option','Full core stack');all.value='';select.append(all);
   for(const skill of [...a.skills,...(a.crossoverSkills??[])]){
    const opt=el('option',skill.id);opt.value=skill.id;select.append(opt);
   }
   select.onchange=()=>{$('providerConsent').checked=false;controls()};
   label.append(select);box.append(label);
  }
 }
 for(const select of box.querySelectorAll('select'))select.disabled=state.busy;
}
function controls(){
 councilChoices();
 $('ggTest').hidden=state.globalProvider!=='ggcore';
 $('checkGG').disabled=state.busy||!$('model').value;
 voiceControls();conferenceStopControls();pinnedKnowledgeControls();
 updateEditSummary();
 $('recoverMeeting').hidden=!state.recovery;$('recoverMeeting').disabled=state.busy||!state.recovery;
 $('stopMeeting').disabled=!meetingInFlight||stopRequested||(!activeAbort&&!activeTurnId);
 updateOverview();
 updateReadiness();
 const eligible=state.models.some(m=>m.id===$('model').value&&(m.free||(state.allowPaid&&$('paid').checked)));
 const enabled=!!state.org&&(!state.guidedPin||guidedPinCurrent())&&!state.persistenceFailed&&!state.busy&&routeReadiness()&&(!needsConsent()||$('providerConsent').checked)&&state.org.name===$('org').value.trim()&&state.org.context===$('context').value.trim();
 $('send').disabled=!enabled;
 for(const id of ['apply','reset','refresh','resetInferenceDefaults','globalProvider','mode','org','context','prompt','artifactMode','savedWorkspaces','listWorkspaces','openWorkspace','createWorkspace','updateWorkspace','includeKnowledge','knowledgeTitle','knowledgeBody','addKnowledge','listMeetings','meetingArchive','openMeetingArchive','previewDeletion','deletionConfirmation','deleteWorkspace','modelSearch','routeOfficer','routeProvider','routeModel','routeSearch','loadRouteModels','saveRoute','saveAllRoutes','clearRoute','saveInferenceProfile','validateInferenceProfile','forgetInferenceProfile','providerConsent','evidenceMode','primerMode','brokerMode','refreshEvidence','clearReassessment','artifactType','artifactStatus','artifactSearch','clearArtifactFilters','desktopKeyProvider','desktopKeyValue','saveDesktopKey','deleteDesktopKey','sessionKeyProvider','sessionKeyValue','ggContext','sessionExtraModels','sessionOpenaiModels','saveSessionKey','removeSessionKey','sessionAllowPaid','voiceProvider','sonicRiftEndpoint','sonicRiftToken','saveSonicRiftConfig','clearSonicRiftToken','loadSonicRift','sonicRiftModel','applyKokoroDefaults','saveVoiceProfile','resetVoiceProfile'])$(id).disabled=state.busy;
 $('paid').disabled=state.busy||!state.allowPaid;
 $('model').disabled=state.busy||!state.models.length;
 document.querySelectorAll('.officer,#inviteList input,#preferences select,#skillChoice').forEach(e=>e.disabled=state.busy);
 $('skillChoice').disabled=state.busy||$('mode').value!=='direct';
 $('updateWorkspace').disabled=state.busy||!state.workspace;
 $('previewDeletion').disabled=state.busy||!state.workspace;$('deleteWorkspace').disabled=state.busy||!state.workspace||!state.deletionPreview||$('deletionConfirmation').value!==state.workspace.id;
 $('refreshEvidence').disabled=state.busy||!state.workspace;$('includeKnowledge').disabled=state.busy||!state.workspace||!!state.guidedPin;$('brokerMode').disabled=state.busy||!state.workspace||!!state.guidedPin||!$('includeKnowledge').checked||!$('evidenceMode').checked;$('addKnowledge').disabled=state.busy||!state.workspace;$('knowledgeFile').disabled=state.busy||!state.workspace;$('listMeetings').disabled=state.busy||!state.workspace;$('meetingArchive').disabled=state.busy||!state.workspace;$('openMeetingArchive').disabled=state.busy||!state.workspace||!$('meetingArchive').value;
 $('openWorkspace').disabled=state.busy||!$('savedWorkspaces').value;
 document.querySelectorAll('.decision-action').forEach(e=>e.disabled=state.busy);
}
// Optional planning worksheets were removed (owner decision 2026-12-18). The pinned-source helpers below remain for Consult.
function guidedPinCurrent(){return !!state.workspace&&state.guidedPin?.organizationId===state.workspace.id&&state.guidedPin?.contextRevision===state.workspace.revision&&state.knowledge.some(k=>k.active&&k.id===state.guidedPin.ref.sourceId&&k.revision===state.guidedPin.ref.revision)}
function clearGuidedPin(){if(state.guidedPin){state.guidedPin=null;$('includeKnowledge').checked=false;$('brokerMode').checked=false;$('providerConsent').checked=false}}
function pinnedKnowledgeControls(){
 const p=state.guidedPin,notice=$('pinnedKnowledgeNotice'),button=$('clearPinnedKnowledge');
 notice.hidden=button.hidden=!p;button.disabled=state.busy||meetingInFlight;
 if(p)notice.textContent=guidedPinCurrent()?'Exact selected source: '+p.ref.sourceId+' revision '+p.ref.revision+' · only this document will be shared on Send.':'Selected source changed or is unavailable. Sending is blocked until reviewed or removed.';
}
$('clearPinnedKnowledge').onclick=()=>{if(state.busy||meetingInFlight||!state.guidedPin||!confirm('Remove the selected source from this consultation? The unsent question is retained; evidence may now be incomplete.'))return;clearGuidedPin();controls()};
function selectOfficer(id){clearReassessment();state.selected=id;$('providerConsent').checked=false;document.querySelectorAll('.officer').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===id)));updateMode();controls();syncBoardroom3d()}
function updateMode(){
 const mode=$('mode').value,a=agent(mode==='direct'?state.selected:'alex');
 if(!a)return;
 $('chatTitle').textContent=mode==='direct'?a.name:mode==='chair'?'Alex · CEO-led consultation':'Selected council';
 $('modeHelp').textContent=mode==='direct'?'Speak to the selected officer.':mode==='chair'?'Alex selects up to four specialists, then synthesizes their actual replies.':'Choose specialists for separate first passes, then Alex synthesizes.';
 $('hint').textContent=mode==='direct'?'One inference call':mode==='chair'?'At most six inference calls':'At most five inference calls';
 $('invites').hidden=mode!=='council';
 $('skillInfo').textContent=a.name+' · '+a.version+' · '+(a.skills.map(s=>s.id+'@'+s.version).join(', ')||'Embedded professional methods');
 const choice=$('skillChoice');choice.replaceChildren();
 const all=el('option','Full core stack (default)');all.value='';choice.append(all);
 const adaptive=el('option','Adaptive context (up to 3 calls)');adaptive.value='@adaptive';choice.append(adaptive);
 const indexed=el('option','Choose from skill index (up to 2 calls)');indexed.value='@indexed';choice.append(indexed);
 for(const skill of a.skills){const option=el('option','Core · '+skill.id+'@'+skill.version);option.value=skill.id;choice.append(option)}
 for(const skill of a.crossoverSkills??[]){const option=el('option','Crossover · '+skill.id+'@'+skill.version);option.value=skill.id;option.title=skill.reason??'';choice.append(option)}
 choice.value=state.skillChoice[a.id]??'';choice.disabled=state.busy||mode!=='direct';
 $('skillSelection').hidden=mode!=='direct';
 const hint=()=>{if(mode==='direct')$('hint').textContent=choice.value==='@adaptive'?'Up to three inference calls (route, answer, optional expansion)':choice.value==='@indexed'?'Up to two inference calls (index selection + answer)':'One inference call'};hint();
 choice.onchange=()=>{state.skillChoice[a.id]=choice.value;hint()};
 const panel=$('preferences');panel.replaceChildren();
 for(const skill of [...a.skills,...(a.crossoverSkills??[])]){for(const [key,choices] of Object.entries(skill.preferenceOptions??{})){
  const label=el('label',skill.id+' · '+key.replaceAll('-',' ')),select=el('select');
  select.append(el('option','Neutral default'));select.options[0].value='';
  for(const choice of choices){const o=el('option',choice.replaceAll('-',' '));o.value=choice;select.append(o)}
  select.value=(state.preferences[a.id]??[]).find(p=>p.skill_id===skill.id)?.preferences?.[key]??'';
  select.onchange=()=>{const set=(state.preferences[a.id]??[]).filter(p=>p.skill_id!==skill.id),previous=(state.preferences[a.id]??[]).find(p=>p.skill_id===skill.id),values={...previous?.preferences};if(select.value)values[key]=select.value;else delete values[key];if(Object.keys(values).length)set.push({schema_version:1,skill_id:skill.id,base_skill_version:skill.version,base_package_tree_sha1:skill.sourceTree,scope:'user-local',preferences:values});state.preferences[a.id]=set};
  label.append(select);panel.append(label);
 }}

}
function buildBoard(){
 for(const a of state.agents){
  const b=el('button',null,'officer');b.type='button';b.dataset.id=a.id;b.setAttribute('aria-pressed','false');
  const avatar=el('span',a.name.split(' ').map(x=>x[0]).join(''),'avatar'),img=el('img');img.alt='';img.addEventListener('error',()=>img.remove());img.src='/portraits/'+a.id+'.png';avatar.append(img);
  b.append(avatar,el('strong',a.name),el('small',a.role));b.addEventListener('click',()=>{if($('mode').value!=='direct')$('mode').value='direct';selectOfficer(a.id)});$('board').append(b);
  if(a.id!=='alex'){const l=el('label',null,'check'),c=el('input');c.type='checkbox';c.value=a.id;c.addEventListener('change',()=>{if(document.querySelectorAll('#inviteList input:checked').length>4){c.checked=false;error('Select at most four specialists.')}$('providerConsent').checked=false;controls()});l.append(c,document.createTextNode(a.name));$('inviteList').append(l)}
 }
 selectOfficer('alex');
}
const PROFILE_KEY='c-suite.inference-profile.v1';
let globalModelsEpoch=0,routeModelsEpoch=0;
function profileStorage(){if(typeof localStorage==='undefined')throw Error('Browser storage unavailable');return localStorage}
function parseInferenceProfile(raw){
 if(typeof raw!=='string'||raw.length>16000)throw Error('Invalid inference profile');
 const p=JSON.parse(raw);
 if(!p||Array.isArray(p)||![1,2].includes(p.schemaVersion))throw Error('Invalid inference profile');
 if(p.schemaVersion===1&&(Object.keys(p).length!==2||!p.assignments||Array.isArray(p.assignments)||typeof p.assignments!=='object'))throw Error('Invalid inference profile');
 if(p.schemaVersion===2&&(Object.keys(p).length!==3||!p.globalDefault||Array.isArray(p.globalDefault)||typeof p.globalDefault!=='object'||Object.keys(p.globalDefault).length!==2||!['openrouter','openai','anthropic','ggcore'].includes(p.globalDefault.provider)||typeof p.globalDefault.model!=='string'||!p.globalDefault.model.trim()||p.globalDefault.model!==p.globalDefault.model.trim()||p.globalDefault.model.length>200||/[\u0000-\u001f]/.test(p.globalDefault.model)||!p.assignments||Array.isArray(p.assignments)||typeof p.assignments!=='object'))throw Error('Invalid inference profile');
 if(Object.keys(p.assignments).length>state.agents.length)throw Error('Invalid inference profile');
 const routes=Object.create(null);
 for(const [id,r] of Object.entries(p.assignments)){
  if(!agent(id)||!r||Array.isArray(r)||Object.keys(r).length!==2||!['openrouter','openai','anthropic','ggcore'].includes(r.provider)||typeof r.model!=='string'||!r.model.trim()||r.model!==r.model.trim()||r.model.length>200||/[\u0000-\u001f]/.test(r.model))throw Error('Invalid saved officer assignment');
  routes[id]={provider:r.provider,model:r.model,paid:true,verified:false};
 }
 const globalDefault=p.schemaVersion===2?{provider:p.globalDefault.provider,model:p.globalDefault.model}:{provider:'openrouter',model:'openrouter/free'};
 return {globalDefault,routes};
}
async function restoreInferenceProfile(){
 const invoke=tauriInvoke();
 let raw=null;
 try{
  if(invoke){
   raw=await invoke('load_desktop_profile');
  }else{
   let serverRaw=null;
   if(state.hasRuntimeProfile){try{const r=await api('/api/runtime/profile');if(typeof r?.profile==='string')serverRaw=r.profile}catch{}}
   if(serverRaw!==null){
    raw=serverRaw;
   }else{
    try{raw=profileStorage().getItem(PROFILE_KEY)}catch{}
    if(typeof raw==='string'&&state.hasRuntimeProfile){
     try{parseInferenceProfile(raw);await api('/api/runtime/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'save',profileJson:raw})})}catch{}
    }
   }
  }
 }catch{$('inferenceProfileStatus').textContent=(invoke?'Desktop profile':'Workspace profile')+' unavailable; assignments are session-only.';return}
 if(raw===null||raw===undefined){$('inferenceProfileStatus').textContent='No saved '+(invoke?'desktop':'workspace')+' profile. Save explicitly to retain assignments.';return}
 try{
  const parsed=parseInferenceProfile(raw);
  state.globalProvider=parsed.globalDefault.provider;
  state.globalModel=parsed.globalDefault.model;
  if($('globalProvider').tag==='SELECT'||$('globalProvider').tagName==='SELECT')$('globalProvider').value=state.globalProvider;
  state.officerInference=parsed.routes;
  state.profileBlocked=false;
  $('inferenceProfileStatus').textContent='Saved assignments restored; validate current provider catalogs before consulting.';
 }catch{
  state.profileBlocked=true;
  $('inferenceProfileStatus').textContent='Saved profile invalid. Forget it or explicitly replace it; consultation is blocked.';
 }
 $('paid').checked=false;$('providerConsent').checked=false;renderRouteAssignments();
}
function renderRouteAssignments(){const list=$('routeAssignments');list.replaceChildren();const defModel=$('model').value||state.globalModel||'unselected';const defLabel=state.globalProvider==='openrouter'&&defModel==='openrouter/free'?'Default: openrouter / openrouter/free':'Default: '+state.globalProvider+' / '+defModel;for(const a of state.agents){const route=state.officerInference[a.id];list.append(el('p',a.name+' · '+(route?route.provider+' / '+route.model+(route.verified?' · catalog checked':' · validation required'):defLabel)))}}
function recheckAssignments(provider,models){
 for(const r of Object.values(state.officerInference))if(r.provider===provider){
  const m=models.find(x=>x.id===r.model);r.verified=!!m;r.paid=!['openrouter','ggcore'].includes(provider)||!m?.free;
 }
 renderRouteAssignments();
}
$('saveInferenceProfile').onclick=async()=>{
 if(state.busy)return;
 try{
  const globalModel=$('model').value||state.globalModel||(state.globalProvider==='openrouter'?'openrouter/free':'');
  if(!globalModel)throw Error('Select an eligible global model before saving assignments');
  const raw=JSON.stringify({schemaVersion:2,globalDefault:{provider:state.globalProvider,model:globalModel},assignments:Object.fromEntries(Object.entries(state.officerInference).map(([id,{provider,model}])=>[id,{provider,model}]))});
  parseInferenceProfile(raw);
  const invoke=tauriInvoke();
  if(invoke){
   await invoke('save_desktop_profile',{profileJson:raw});
   $('inferenceProfileStatus').textContent='Assignments saved to local desktop profile. Paid consent and credentials are not saved.';
  }else{
   if(state.hasRuntimeProfile)await api('/api/runtime/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'save',profileJson:raw})});
   try{const storage=profileStorage();storage.setItem(PROFILE_KEY,raw)}catch{}
   $('inferenceProfileStatus').textContent='Assignments saved to '+(state.hasRuntimeProfile?'workspace profile':'this browser')+'. Paid consent and credentials are not saved.';
  }
  state.profileBlocked=false;$('providerConsent').checked=false;controls();
 }catch(e){error(e.message)}
};
$('forgetInferenceProfile').onclick=async()=>{
 if(state.busy||!confirm('Forget saved assignments and reset current executive routes to the OpenRouter default?'))return;
 try{
  const invoke=tauriInvoke();
  if(invoke){
   await invoke('delete_desktop_profile');
  }else{
   if(state.hasRuntimeProfile)await api('/api/runtime/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'delete'})});
   try{const storage=profileStorage();storage.removeItem(PROFILE_KEY)}catch{}
  }
  state.officerInference=Object.create(null);state.profileBlocked=false;$('paid').checked=false;$('providerConsent').checked=false;$('inferenceProfileStatus').textContent='Saved profile removed; assignments reset.';renderRouteAssignments();renderModels();
 }catch(e){error(e.message)}
};
$('validateInferenceProfile').onclick=()=>workspaceOperation(async()=>{
 $('providerConsent').checked=false;
 for(const route of Object.values(state.officerInference))route.verified=false;
 renderRouteAssignments();const failures=[];
 for(const provider of new Set(Object.values(state.officerInference).map(r=>r.provider))){
  try{const d=await api('/api/models?provider='+encodeURIComponent(provider));if(d.provider!==provider||!Array.isArray(d.models))throw Error('Provider catalog mismatch');state.providerState[provider]={status:'verified',count:d.models.length,detail:''};renderProviderStatus();recheckAssignments(provider,d.models)}
  catch(e){state.providerState[provider]={status:'error',count:0,detail:e.message};renderProviderStatus();failures.push(provider)}
 }
 const unresolved=Object.values(state.officerInference).filter(r=>!r.verified).length;
 $('inferenceProfileStatus').textContent=unresolved?unresolved+' assignments unavailable or unverified. No fallback.':'All explicit assignments checked against current catalogs.';
 if(failures.length)error('Catalog checks failed: '+failures.join(', '));
});
function initProviderState(){
 state.providerState={};
 for(const p of state.providers)state.providerState[p.id]={status:p.hasKey?'configured':'not-configured',count:0,detail:''};
 renderProviderStatus();
}
function renderProviderStatus(){
 const box=$('providerStatus');box.replaceChildren();
 for(const p of state.providers){
  const st=state.providerState[p.id]??{status:p.hasKey?'configured':'not-configured',count:0,detail:''};
  const label=st.status==='not-configured'?p.label+(p.id==='ggcore'?' · Session token missing':' · Not configured (no API key)'):st.status==='verified'?p.label+' · Verified · '+st.count+' eligible model(s)':st.status==='error'?p.label+' · Verification failed · '+st.detail:p.label+' · Configured · unverified (load models to verify)';
  box.append(el('p',label));
 }
}
function tauriInvoke(){return typeof window!=='undefined'&&typeof window.__TAURI__?.core?.invoke==='function'?window.__TAURI__.core.invoke:null}
function describeKeyState(label,saved,active){
 if(saved)return label+': saved'+(active===false?' (restart to activate)':'');
 if(active)return label+': not saved (still active in current session until restart)';
 return label+': not saved';
}
async function refreshDesktopKeyring(note=''){
 const invoke=tauriInvoke();
 if(!invoke){$('desktopKeyringSection').hidden=true;return}
 $('desktopKeyringSection').hidden=false;
 try{
  const s=await invoke('desktop_status');
  $('desktopAllowPaid').checked=!!s.allowPaidPolicy;
  const paidNote='Paid policy: '+(s.allowPaidPolicy?'allowed':'denied')+(s.runtimeAllowPaid!==undefined&&s.runtimeAllowPaid!==s.allowPaidPolicy?' (restart to apply)':'');
  const runtimeNote=s.launchMode&&s.nodeSource?' · Runtime: '+s.launchMode+' ('+s.nodeSource+')':'';
  const summary=describeKeyState('OpenRouter',s.openrouterSaved,s.runtimeOpenrouterActive)+' · '+describeKeyState('Claude (Anthropic)',s.anthropicSaved,s.runtimeAnthropicActive)+' · '+paidNote+runtimeNote;
  $('desktopKeyringInfo').textContent=note?summary+' · '+note:summary;
 }catch(e){$('desktopKeyringInfo').textContent='Desktop keyring unavailable: '+e}
}
$('refreshDesktopDiagnostics').onclick=()=>workspaceOperation(async()=>{
 const invoke=tauriInvoke();if(!invoke)return;
 const lines=await invoke('desktop_diagnostics');
 $('desktopDiagnosticsLog').textContent=Array.isArray(lines)&&lines.length?lines.join('\n'):'No diagnostic lines recorded.';
});
$('desktopAllowPaid').onchange=()=>workspaceOperation(async()=>{
 const invoke=tauriInvoke();if(!invoke)return;
 await invoke('set_paid_models_policy',{allow:$('desktopAllowPaid').checked});
 await refreshDesktopKeyring('Paid-provider policy updated; restart C-Suite to apply.');
});
$('saveDesktopKey').onclick=()=>workspaceOperation(async()=>{
 const invoke=tauriInvoke();if(!invoke)return;
 const key=$('desktopKeyValue').value.trim();
 if(!key||/\s/.test(key))throw Error('API key must be non-empty without whitespace');
 await invoke('save_provider_key',{provider:$('desktopKeyProvider').value,key});
 $('desktopKeyValue').value='';
 await refreshDesktopKeyring('Key saved to OS credential manager; restart C-Suite to apply.');
});
$('deleteDesktopKey').onclick=()=>workspaceOperation(async()=>{
 const invoke=tauriInvoke();if(!invoke)return;
 await invoke('delete_provider_key',{provider:$('desktopKeyProvider').value});
 $('desktopKeyValue').value='';
 await refreshDesktopKeyring('Saved key removed from OS credential manager; restart C-Suite to apply.');
});
function routeSelectors(){const officer=$('routeOfficer'),provider=$('routeProvider');officer.replaceChildren();provider.replaceChildren();for(const a of state.agents){const o=el('option',a.name);o.value=a.id;officer.append(o)}for(const p of state.providers){const o=el('option',p.label+(p.hasKey?'':' · key missing'));o.value=p.id;provider.append(o)}renderRouteAssignments()}
function renderInAppCredentials(){
 const show=state.localSession===true||state.inAppCredentials===true&&!tauriInvoke();
 $('inAppCredentialsSection').hidden=!show;
 if(!show)return;
 if(state.localSession){
  $('sessionKeyProvider').value='ggcore';
  $('sessionKeyProvider').closest('label').hidden=true;
  $('sessionAllowPaid').closest('label').hidden=true;
  $('inAppCredentialsHeading').textContent='GG-CORE local session';
 }
 $('sessionAllowPaid').checked=!!state.allowPaid;
 const pSel=$('sessionKeyProvider').value||'openrouter';
 $('ggContextLabel').hidden=pSel!=='ggcore';
 $('sessionKeyValue').placeholder=pSel==='ggcore'?'Paste local daemon token':'Paste API key';
 $('saveSessionKey').textContent=pSel==='ggcore'?'Save token for session':'Save key for session';
 $('removeSessionKey').textContent=pSel==='ggcore'?'Remove token':'Remove key';
 $('sessionExtraModelsLabel').hidden=pSel!=='anthropic';
 $('sessionOpenaiModelsLabel').hidden=pSel!=='openai';
 const summary=state.providers.map(p=>p.label+': '+(p.hasKey?'configured in session':'not configured')).join(' · ');
 $('sessionKeyStatus').textContent=summary+' · Paid policy: '+(state.allowPaid?'allowed':'disabled (free-only)');
}
$('sessionKeyProvider').onchange=()=>{$('sessionKeyValue').value='';renderInAppCredentials()};
function resetLocalCheck(){
 $('ggResult').textContent='Uses a fixed prompt and up to 32 output tokens. No workspace data is sent.';
}
$('checkGG').onclick=()=>workspaceOperation(async()=>{
 const model=$('model').value;
 if(state.globalProvider!=='ggcore'||!model)throw Error('Choose a GG-CORE model first');
 $('ggResult').textContent='Testing local generation…';
 try{
  const r=await api('/api/ggcore/check',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({model})});
  $('ggResult').textContent=model+' generated '+r.tokens+' tokens. '+(r.matched?'READY confirmed.':'Expected READY. Check model and prompt format.')+' Full consultation capacity is checked separately.';
 }catch(e){$('ggResult').textContent='Local check failed. '+e.message}
});
async function applySessionCredentialResponse(d){
 clearRoutes();resetLocalCheck();
 globalModelsEpoch++;
 routeModelsEpoch++;
 state.allowPaid=!!d.allowPaid;
 state.hasKey=!!d.hasKey;
 if(Array.isArray(d.providers))state.providers=d.providers;
 if(!state.allowPaid)$('paid').checked=false;
 $('providerConsent').checked=false;
 initProviderState();routeSelectors();renderInAppCredentials();
 for(const route of Object.values(state.officerInference))route.verified=false;
 renderRouteAssignments();
 if(globalProviderHasKey()){
  await loadGlobalModels();
 }else{
  state.models=[];
  const ph=el('option',(state.providers.find(p=>p.id===state.globalProvider)?.label??state.globalProvider)+' key not configured');ph.value='';
  $('model').replaceChildren(ph);
  controls();
 }
}
$('saveSessionKey').onclick=()=>workspaceOperation(async()=>{
 const provider=$('sessionKeyProvider').value||'openrouter';
 const key=$('sessionKeyValue').value.trim();
 if(!key||/\s/.test(key))throw Error('API key must be non-empty without whitespace');
 const payload={action:'setKey',provider,key};
 if(provider==='ggcore')payload.contextLength=Number($('ggContext').value);
 if(provider==='anthropic')payload.extraModels=$('sessionExtraModels').value;
 if(provider==='openai')payload.modelsJson=$('sessionOpenaiModels').value;
 const d=await api('/api/runtime/credentials',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(payload)});
 $('sessionKeyValue').value='';
 $('paid').checked=false;
 await applySessionCredentialResponse(d);
 $('status').textContent=provider==='ggcore'?'GG-CORE session token saved':'Session API key saved for '+provider;
});
$('removeSessionKey').onclick=()=>workspaceOperation(async()=>{
 const provider=$('sessionKeyProvider').value||'openrouter';
 const d=await api('/api/runtime/credentials',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'removeKey',provider})});
 $('sessionKeyValue').value='';
 $('paid').checked=false;
 await applySessionCredentialResponse(d);
 $('status').textContent=provider==='ggcore'?'GG-CORE session token removed':'Session API key removed for '+provider;
});
$('sessionAllowPaid').onchange=()=>workspaceOperation(async()=>{
 const allow=$('sessionAllowPaid').checked===true;
 const d=await api('/api/runtime/credentials',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'setPolicy',allowPaid:allow})});
 if(!allow)$('paid').checked=false;
 await applySessionCredentialResponse(d);
});
$('globalProvider').onchange=()=>{
 const next=$('globalProvider').value||'openrouter';
 state.globalProvider=next;resetLocalCheck();$('model').replaceChildren();$('modelSearch').value='';
 state.globalModel=next==='openrouter'?'openrouter/free':'';
 $('providerConsent').checked=false;
 state.models=[];
 renderRouteAssignments();
 if(globalProviderHasKey())void refresh();
 else{const ph=el('option',(state.providers.find(p=>p.id===next)?.label??next)+' key not configured');ph.value='';$('model').replaceChildren(ph);controls()}
};
$('resetInferenceDefaults').onclick=()=>workspaceOperation(async()=>{
 globalModelsEpoch++;
 routeModelsEpoch++;
 state.globalProvider='openrouter';
 state.globalModel='openrouter/free';
 if($('globalProvider').tag==='SELECT'||$('globalProvider').tagName==='SELECT')$('globalProvider').value='openrouter';
 state.officerInference=Object.create(null);
 state.profileBlocked=false;
 $('modelSearch').value='';
 $('paid').checked=false;
 $('providerConsent').checked=false;
 const invoke=tauriInvoke();
 if(invoke){
  try{await invoke('delete_desktop_profile')}catch{}
 }else{
  if(state.hasRuntimeProfile){try{await api('/api/runtime/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'delete'})})}catch{}}
  try{profileStorage().removeItem(PROFILE_KEY)}catch{}
 }
 if(state.inAppCredentials&&state.allowPaid){
  const d=await api('/api/runtime/credentials',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'setPolicy',allowPaid:false})});
  state.allowPaid=!!d.allowPaid;state.hasKey=!!d.hasKey;if(Array.isArray(d.providers))state.providers=d.providers;
  initProviderState();routeSelectors();renderInAppCredentials();
 }
 renderRouteAssignments();
 $('inferenceProfileStatus').textContent='Reset to factory defaults: OpenRouter (openrouter/free), paid inference disabled, all executives inherit global default.';
 if(globalProviderHasKey()){
  await loadGlobalModels();
 }else{
  state.models=[];
  const ph=el('option','OpenRouter key not configured');ph.value='';
  $('model').replaceChildren(ph);
 }
});
function renderSonicRiftSettings(){
 const show=voiceProviderChoice==='sonic-rift-local';
 $('sonicRiftConfigBox').hidden=!show;
 $('voiceProvider').value=voiceProviderChoice;
}
function renderSonicRiftOfficerVoices(){
 const box=$('sonicRiftVoiceProfiles');box.replaceChildren();
 const catalog=sonicRiftCatalog.length?sonicRiftCatalog:Object.entries(sonicRiftSavedVoices).map(([id,v])=>({id:v,label:v}));
 for(const a of state.agents){
  const row=el('div'),label=el('label',a.name+' voice'),select=el('select');
  select.id='sr-voice-'+a.id;select.setAttribute('aria-label',a.name+' Sonic Rift voice');
  const cur=sonicRiftSavedVoices[a.id];
  if(!cur){const o=el('option','Choose a voice for '+a.name);o.value='';select.append(o)}
  for(const v of catalog){const o=el('option',v.label);o.value=v.id;select.append(o)}
  if(cur&&!catalog.some(v=>v.id===cur)&&!(sonicRiftModule?.BLOCKED_VOICES??['am_adam']).includes(cur)){const o=el('option',cur);o.value=cur;select.append(o)}
  select.value=cur&&[...select.options].some(o=>o.value===cur)?cur:'';
  select.onchange=()=>{sonicRiftSavedVoices[a.id]=select.value};
  const previewBtn=el('button','Preview '+a.name.split(' ')[0],'secondary');
  previewBtn.type='button';
  previewBtn.onclick=async()=>{
   previewAbort?.abort();previewAbort=new AbortController();
   try{
    const sr=sonicRiftModule??await import('/sonic-rift-voice.mjs');
    sonicRiftModule=sr;
    const adapter=sr.createSonicRiftVoiceAdapter({model:$('sonicRiftModel').value||'hexgrad/Kokoro-82M'});
    await adapter.speak({officerId:a.id,voiceId:select.value,text:'Hello, this is '+a.name+', '+a.role+'.',rate:Number($('voiceRate').value)||1,signal:previewAbort.signal});
   }catch(e){error(e.message)}
  };
  label.append(select);row.append(label,previewBtn);box.append(row);
 }
}
async function restoreVoiceProfile(){
 if(!state.hasRuntimeProfile)return;
 try{
  const d=await api('/api/voice/profile');
  if(d?.endpoint)$('sonicRiftEndpoint').value=d.endpoint;
  if(typeof d?.profile==='string'){
   const p=JSON.parse(d.profile);
   voiceProviderChoice=p.provider||'none';
   if(p.endpoint)$('sonicRiftEndpoint').value=p.endpoint;
   if(p.model)$('sonicRiftModel').value=p.model;
   if(typeof p.rate==='number')$('voiceRate').value=String(p.rate);
   sonicRiftSavedVoices=p.voices&&typeof p.voices==='object'?{...p.voices}:{};
  }
  renderSonicRiftSettings();renderSonicRiftOfficerVoices();voiceControls();
 }catch{}
}
$('voiceProvider').onchange=()=>{
 resetVoiceCatalog();
 voiceProviderChoice=$('voiceProvider').value||'none';
 renderSonicRiftSettings();voiceControls();
};
$('saveSonicRiftConfig').onclick=()=>workspaceOperation(async()=>{
 const endpoint=$('sonicRiftEndpoint').value.trim(),token=$('sonicRiftToken').value.trim();
 const payload={action:'setConfig',endpoint,...(token?{token}:{})};
 const d=await api('/api/voice/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(payload)});
 $('sonicRiftToken').value='';
 $('sonicRiftStatus').textContent='Saved loopback endpoint '+d.endpoint+(d.hasToken?' (Bearer token held in server memory)':' (no token set)');
});
$('clearSonicRiftToken').onclick=()=>workspaceOperation(async()=>{
 const d=await api('/api/voice/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'clearToken'})});
 $('sonicRiftToken').value='';
 $('sonicRiftStatus').textContent='Session token cleared for '+d.endpoint;
});
$('loadSonicRift').onclick=()=>workspaceOperation(async()=>{
 const [h,m,v,sr]=await Promise.all([api('/api/voice/sonic-rift/health'),api('/api/voice/sonic-rift/models'),api('/api/voice/sonic-rift/voices'),import('/sonic-rift-voice.mjs')]);
 sonicRiftModule=sr;
 if(!h?.reachable)throw Error(h?.error||'Sonic Rift unreachable');
 const models=Array.isArray(m?.models)?m.models:[];
 const voices=Array.isArray(v?.voices)?v.voices:[];
 sonicRiftModels=models;
 const sel=$('sonicRiftModel'),oldModel=sel.value;
 sel.replaceChildren();
 for(const x of models){const o=el('option',(x.label||x.id)+(x.backend?' ('+x.backend+')':''));o.value=x.id;sel.append(o)}
 if(oldModel&&models.some(x=>x.id===oldModel))sel.value=oldModel;
 else if(models.some(x=>x.id==='hexgrad/Kokoro-82M'))sel.value='hexgrad/Kokoro-82M';
 sonicRiftCatalog=voices.map(x=>({id:x.id??x.name,label:(x.name??x.id)+(x.language?' ('+x.language+')':'')}));
 sonicRiftLoaded=true;
 // Officers without a saved voice (including one dropped by policy) take the current default.
 for(const a of state.agents)if(!sonicRiftSavedVoices[a.id])sonicRiftSavedVoices[a.id]=sr.DEFAULT_KOKORO_VOICES[a.id]??'';
 renderSonicRiftOfficerVoices();
 $('sonicRiftStatus').textContent='Connected · '+models.length+' model(s), '+voices.length+' voice(s) on '+h.endpoint;
});
$('applyKokoroDefaults').onclick=async()=>{
 const sr=sonicRiftModule??await import('/sonic-rift-voice.mjs');
 sonicRiftModule=sr;
 sonicRiftSavedVoices={...sr.DEFAULT_KOKORO_VOICES};
 renderSonicRiftOfficerVoices();
 $('voiceProfileStatus').textContent='Applied 9 distinct Kokoro preset voices; save explicitly to persist.';
};
$('saveVoiceProfile').onclick=()=>workspaceOperation(async()=>{
 const profileJson=JSON.stringify({schemaVersion:1,provider:voiceProviderChoice,endpoint:$('sonicRiftEndpoint').value.trim(),model:$('sonicRiftModel').value||'hexgrad/Kokoro-82M',rate:Number($('voiceRate').value)||1,voices:Object.fromEntries(Object.entries(sonicRiftSavedVoices).filter(([,v])=>v))});
 await api('/api/voice/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'save',profileJson})});
 $('voiceProfileStatus').textContent='Voice profile saved to workspace (no tokens or consent saved).';
});
$('resetVoiceProfile').onclick=()=>workspaceOperation(async()=>{
 resetVoiceCatalog();
 await api('/api/voice/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify({action:'delete'})});
 voiceProviderChoice='none';sonicRiftSavedVoices={};sonicRiftCatalog=[];
 renderSonicRiftSettings();renderSonicRiftOfficerVoices();voiceControls();
 $('voiceProfileStatus').textContent='Voice profile deleted and reset to disabled.';
});
function modelLabel(id){
 const family=/^claude-(haiku|sonnet|opus)-/.exec(id)?.[1];
 if(family)return 'Claude '+family[0].toUpperCase()+family.slice(1)+' · '+id;
 return id==='openrouter/free'?'Automatic free routing · '+id:id;
}
function filterRoutes(){
 const select=$('routeModel'),old=select.value,query=$('routeSearch').value.trim().toLowerCase();
 const matches=state.routeModels.filter(m=>modelLabel(m.id).toLowerCase().includes(query));
 select.replaceChildren();
 for(const m of matches){
  const o=el('option',modelLabel(m.id)+(m.priceSource==='local-ipc'?' · local':m.free?' · free':' · USD '+(Number(m.pricing.prompt)*1e6).toPrecision(4)+' / '+(Number(m.pricing.completion)*1e6).toPrecision(4)+' per M input/output tokens'));
  o.value=m.id;select.append(o);
 }
 if(matches.some(m=>m.id===old))select.value=old;
 $('routeCount').textContent=matches.length?matches.length+' eligible model(s)':query?'No matching models':'No eligible models';
}
function clearRoutes(){
 state.routeModels=[];$('routeSearch').value='';$('routeModel').replaceChildren();$('routeCount').textContent='';
}
$('routeSearch').oninput=filterRoutes;
$('routeProvider').onchange=clearRoutes;
$('loadRouteModels').onclick=()=>workspaceOperation(async()=>{
 const provider=$('routeProvider').value,p=state.providers.find(x=>x.id===provider);
 const old=$('routeModel').value;
 const epoch=++routeModelsEpoch;
 clearRoutes();
 if(!p?.hasKey)throw Error('Configure provider API key locally');
 if(p.paidOnly&&!state.allowPaid)throw Error('Enable paid inference locally');
 try{
  const d=await api('/api/models?provider='+encodeURIComponent(provider));
  if(epoch!==routeModelsEpoch||provider!==$('routeProvider').value)return;
  if(d.provider!==provider)throw Error('Provider catalog mismatch');
  state.routeModels=d.models.map(m=>({...m,provider}));
  state.providerState[provider]={status:'verified',count:d.models.length,detail:''};
  renderProviderStatus();
  recheckAssignments(provider,d.models);filterRoutes();
  if(old)$('routeModel').value=old;
 }catch(e){
  if(epoch===routeModelsEpoch&&p?.hasKey){if(provider==='ggcore')recheckAssignments(provider,[]);state.providerState[provider]={status:'error',count:0,detail:e.message};renderProviderStatus();}
  if(epoch===routeModelsEpoch)throw e;
 }
});
$('saveRoute').onclick=()=>{if(state.busy)return;const officer=$('routeOfficer').value,provider=$('routeProvider').value,m=state.routeModels.find(x=>x.id===$('routeModel').value&&x.provider===provider);if(!agent(officer)||!m)return error('Select an officer and load its provider models');state.officerInference[officer]={provider,model:m.id,paid:!['openrouter','ggcore'].includes(provider)||!m.free,verified:true};$('inferenceProfileStatus').textContent='Assignments changed; save explicitly to retain them.';$('providerConsent').checked=false;renderRouteAssignments();controls()};
$('saveAllRoutes').onclick=()=>{if(state.busy)return;const provider=$('routeProvider').value,m=state.routeModels.find(x=>x.id===$('routeModel').value&&x.provider===provider);if(!m)return error('Load provider models and choose an exact model first');for(const a of state.agents)state.officerInference[a.id]={provider,model:m.id,paid:!['openrouter','ggcore'].includes(provider)||!m.free,verified:true};$('inferenceProfileStatus').textContent='Assigned '+provider+' / '+m.id+' to all executives; save explicitly to retain them.';$('providerConsent').checked=false;renderRouteAssignments();controls()};
$('clearRoute').onclick=()=>{if(state.busy)return;delete state.officerInference[$('routeOfficer').value];$('inferenceProfileStatus').textContent='Assignments changed; save explicitly to retain them.';$('providerConsent').checked=false;renderRouteAssignments();controls()};
$('providerConsent').onchange=controls;$('includeKnowledge').onchange=controls;$('evidenceMode').onchange=controls;
function renderModels(){
 const wanted=$('model').value||state.globalModel||(state.globalProvider==='openrouter'?'openrouter/free':'');
 const query=$('modelSearch').value.trim().toLowerCase();
 $('model').replaceChildren();
 const filtered=state.models.filter(m=>(m.free||(state.allowPaid&&$('paid').checked))&&(!query||modelLabel(m.id).toLowerCase().includes(query)));
 const wantedAvailable=!!wanted&&filtered.some(m=>m.id===wanted);
 if(!wantedAvailable&&!query){
  const placeholder=el('option',wanted?'Unavailable: '+wanted+' — select an eligible model':'Select an eligible model');
  placeholder.value='';
  $('model').append(placeholder);
 }
 for(const m of filtered){
  const price=m.priceSource==='local-ipc'?' · local':m.free?' · free':' · USD '+(Number(m.pricing.prompt)*1e6).toFixed(2)+' / '+(Number(m.pricing.completion)*1e6).toFixed(2)+' per M input/output tokens'+(m.priceSource==='local-config'?' · local config':'');
  const o=el('option',modelLabel(m.id)+' · '+Math.round(m.context_length/1000)+'k context'+price);
  o.value=m.id;
  $('model').append(o);
 }
 if(wantedAvailable){
  $('model').value=wanted;
  state.globalModel=wanted;
 }else{
  $('model').value='';
 }
 renderRouteAssignments();
 controls();
}
$('modelSearch').oninput=renderModels;
async function loadGlobalModels(){
 const provider=state.globalProvider||'openrouter',epoch=++globalModelsEpoch;
 try{
  const endpoint=provider==='openrouter'?'/api/models':'/api/models?provider='+encodeURIComponent(provider);
  const d=await api(endpoint);
  if(epoch!==globalModelsEpoch||provider!==state.globalProvider)return;
  if(d.provider!==undefined&&d.provider!==provider||!Array.isArray(d.models))throw Error('Provider catalog mismatch');
  if(provider==='ggcore'){
   resetLocalCheck();recheckAssignments(provider,d.models);
   if($('routeProvider').value===provider)clearRoutes();
  }
  state.models=d.models;
  state.providerState[provider]={status:'verified',count:d.models.length,detail:''};
  renderProviderStatus();renderModels();
  if(!state.models.length)error('No eligible models returned.');
 }catch(e){
  if(epoch!==globalModelsEpoch||provider!==state.globalProvider)return;
  if(provider==='ggcore'){
   resetLocalCheck();recheckAssignments(provider,[]);
   if($('routeProvider').value===provider)clearRoutes();
  }
  state.providerState[provider]={status:'error',count:0,detail:e.message};
  renderProviderStatus();error(e.message);state.models=[];renderModels();
 }
}
async function refresh(){if(state.busy)return;state.busy=true;controls();try{await loadGlobalModels()}finally{state.busy=false;controls()}}
function clear(){disableVoice();clearGuidedPin();state.followUps=[];followTarget=null;
 for(const id of ['followDecision','followBody','followList','followHistory','followSummary','followError'])$(id).replaceChildren();
 $('followNote').value='';$('followDue').value='';state.artifactEdits.clear();clearRecovery();clearReassessment();resetArtifactFilters();$('artifactCount').textContent='0 of 0 artifacts · no artifacts yet';$('providerConsent').checked=false;state.deletionPreview=null;$('deletionPreview').replaceChildren();$('deletionConfirmation').value='';state.meetingId=null;state.turn=0;state.persistenceFailed=false;state.history=[];state.receipts=[];state.artifacts=[];state.decisionEvents=[];state.supersessions=[];state.knowledge=[];state.evidenceRequirements=[];$('evidenceList').replaceChildren();$('prompt').value='';$('includeKnowledge').checked=false;$('brokerMode').checked=false;$('knowledgeTitle').value='';$('knowledgeBody').value='';$('knowledgeList').replaceChildren();$('meetingArchive').replaceChildren();$('archiveView').replaceChildren();$('artifactList').replaceChildren();$('messages').replaceChildren();error()}
// Fixed chart geometry and text-only DOM construction. Never interpret model HTML or code.
function chartGeometry(data,type){
 const values=data.filter(d=>d.value!==null).map(d=>d.value);
 let lo=Math.min(0,...values),hi=Math.max(0,...values);if(lo===hi)hi=lo+1;
 const scatter=type==='scatter',xs=scatter?data.filter(d=>d.value!==null).map(d=>d.x):[];
 let xLo=scatter?Math.min(...xs):0,xHi=scatter?Math.max(...xs):data.length;
 if(xLo===xHi){const pad=Math.max(1,Math.abs(xLo)*.01);xLo-=pad;xHi+=pad}
 const x=(d,i)=>scatter?40+(d.x-xLo)/(xHi-xLo)*440:40+(i+.5)*440/data.length,y=v=>20+(hi-v)/(hi-lo)*150;
 const points=data.map((d,i)=>d.value===null?null:{x:x(d,i),y:y(d.value),value:d.value});
 return {lo,hi,xLo,xHi,zero:y(0),points,barWidth:Math.min(28,320/data.length),type};
}
function pieGeometry(data){
 const total=data.reduce((sum,d)=>sum+d.value,0);let offset=0;
 return {total,parts:data.map(d=>{const share=d.value/total*100,p={share,offset};offset+=share;return p})};
}
function stackedGeometry(data){
 const totals=data.map(d=>d.values.reduce((a,b)=>a+b,0)),hi=Math.max(1,...totals);
 return {lo:0,hi,totals,rows:data.map(d=>{let n=0;return d.values.map(v=>{const from=n;n+=v;return {from,to:n}})})};
}
function waterfallGeometry(data){
 let running=0;const rows=data.map((d,i)=>{const from=i===0?0:running;running=from+d.value;return {label:d.label,from,to:running,value:d.value,kind:i===0?'opening':'change'}});
 rows.push({label:'Closing total',from:0,to:running,value:running,kind:'closing'});
 return {lo:Math.min(0,...rows.flatMap(r=>[r.from,r.to])),hi:Math.max(0,...rows.flatMap(r=>[r.from,r.to])),rows};
}
const PIE_COLORS=['#4477aa','#ee6677','#228833','#ccbb44','#66ccee','#aa3377','#bbbbbb','#ee8866','#44aa99','#997700','#88ccee','#667733'];
function renderArtifact(a){
 const b=el('article',null,'artifact');b.dataset.artifactKey=JSON.stringify([a.organizationId,a.artifactId]);b.append(el('h3',a.title),el('small',(agent(a.officerId)?.name??a.officerId)+' · '+a.type+' · '+(a.status??'draft')+' · '+(a.organizationId?'saved':'session only')+' · '+a.evidenceStatus+' (not verified)'));
 if(a.sources.length)b.append(el('p','Source descriptions: '+a.sources.join('; ')));
 if(a.organizationId)b.append(el('small','Organization context revision: '+(a.contextRevision??'unknown')+' · retrieved records: '+(a.sourceRefs??[]).map(r=>r.sourceId+'@'+r.revision).join(', ')));
 if(a.approvalBlocked)b.append(el('p','Approval blocked: context or source revision is stale or unknown. Regenerate this recommendation.'));
 if(a.type!=='chart'){b.append(el('pre',a.body));if(a.editedBy==='principal')b.append(el('small','Principal-edited · original officer: '+(agent(a.officerId)?.name??a.officerId)+' · revision '+a.revision));if(a.supersededBy)b.append(el('small','Superseded by '+a.supersededBy));if(state.workspace&&a.organizationId===state.workspace.id&&['document','decision'].includes(a.type))documentControls(b,a);if(a.type==='decision')decisionAudit(b,a);if(state.workspace&&a.organizationId===state.workspace.id&&a.type==='decision'&&a.status==='principal-approved')supersessionControls(b,a);if(a.type==='decision'&&a.status==='draft'&&state.workspace&&a.organizationId===state.workspace.id){for(const [action,label] of [['principal-approved','Approve decision'],['rejected','Reject decision']]){if(action==='principal-approved'&&a.approvalBlocked)continue;const btn=el('button',label,'secondary decision-action');btn.type='button';btn.onclick=()=>decide(a,action);b.append(btn)}}return b}
 b.append(el('p','Unit: '+a.unit+(a.chartType==='scatter'?' · X: '+a.xUnit:'')));
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 500 200');svg.setAttribute('role','img');svg.setAttribute('aria-label',a.title+'; exact values in table below');
 const draw=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n};
 const pie=a.chartType==='pie',scatter=a.chartType==='scatter',stacked=a.chartType==='stacked',waterfall=a.chartType==='waterfall';let shares=null,composition=null;
 if(pie){
  shares=pieGeometry(a.data);for(let i=0;i<shares.parts.length;i++){const p=shares.parts[i];if(p.share===0)continue;draw('circle',{cx:250,cy:92,r:65,fill:'none',stroke:PIE_COLORS[i],'stroke-width':48,pathLength:100,'stroke-dasharray':p.share+' '+Math.max(0,100-p.share),'stroke-dashoffset':-p.offset,transform:'rotate(-90 250 92)'})}
  draw('text',{x:250,y:88,'text-anchor':'middle',fill:'currentColor','font-size':12}).textContent='Total';
  draw('text',{x:250,y:105,'text-anchor':'middle',fill:'currentColor','font-size':12}).textContent=String(shares.total);
 }else if(stacked||waterfall){
  composition=stacked?stackedGeometry(a.data):waterfallGeometry(a.data);
  const g=composition,count=stacked?a.data.length:g.rows.length,span=g.hi-g.lo||1,y=v=>20+(g.hi-v)/span*150,x=i=>40+(i+.5)*440/count,width=Math.min(32,330/count);
  draw('line',{x1:40,x2:480,y1:y(0),y2:y(0),stroke:'currentColor','stroke-opacity':.5});
  for(const [v,yy] of [[g.hi,20],[g.lo,170]])draw('text',{x:4,y:yy+4,fill:'currentColor','font-size':10}).textContent=String(v);
  for(let i=0;i<count;i++){
   const segments=stacked?g.rows[i]:[g.rows[i]];
   for(let j=0;j<segments.length;j++){const p=segments[j],height=Math.abs(y(p.from)-y(p.to));if(height>0)draw('rect',{x:x(i)-width/2,y:Math.min(y(p.from),y(p.to)),width,height,fill:stacked?PIE_COLORS[j]:p.kind==='change'?(p.value>=0?'#228833':'#ee6677'):'#4477aa'})}
   if(waterfall&&i<count-1)draw('line',{x1:x(i)+width/2,x2:x(i+1)-width/2,y1:y(g.rows[i].to),y2:y(g.rows[i].to),stroke:'currentColor','stroke-dasharray':'3 3'});
   if(count<=8)draw('text',{x:x(i),y:192,'text-anchor':'middle',fill:'currentColor','font-size':10}).textContent=(stacked?a.data[i].label:g.rows[i].label).slice(0,12);
  }
 }else{
  const g=chartGeometry(a.data,a.chartType);
  draw('line',{x1:40,x2:480,y1:g.zero,y2:g.zero,stroke:'currentColor','stroke-opacity':.5});
  for(const [v,y] of [[g.hi,20],[g.lo,170]])draw('text',{x:4,y:y+4,fill:'currentColor','font-size':10}).textContent=String(v);
  for(let i=0;i<g.points.length;i++){const p=g.points[i];if(!p)continue;
   if(a.chartType==='bar')draw('rect',{x:p.x-g.barWidth/2,y:Math.min(g.zero,p.y),width:g.barWidth,height:Math.abs(g.zero-p.y),fill:'#82b5cf'});
   else{const prev=g.points[i-1];if(!scatter&&prev)draw('line',{x1:prev.x,y1:prev.y,x2:p.x,y2:p.y,stroke:'#82b5cf','stroke-width':2});draw('circle',{cx:p.x,cy:p.y,r:3,fill:'#82b5cf'})}
   if(!scatter&&a.data.length<=8)draw('text',{x:p.x,y:192,'text-anchor':'middle',fill:'currentColor','font-size':10}).textContent=a.data[i].label.slice(0,12);
  }
  if(scatter)for(const [v,x,anchor] of [[g.xLo,40,'start'],[g.xHi,480,'end']])draw('text',{x,y:192,'text-anchor':anchor,fill:'currentColor','font-size':10}).textContent=String(v);
 }
 b.append(svg);const table=el('table'),head=el('tr');table.setAttribute('aria-label',a.title+' exact numerical data ('+a.unit+')');for(const s of ['Label',...(stacked?[...a.series.map(s=>s+' ('+a.unit+')'),'Total ('+a.unit+')']:waterfall?['Change / balance ('+a.unit+')','Running balance ('+a.unit+')']:[...(scatter?[a.xUnit]:[]),a.unit,...(pie?['Share (rounded)']:[])])]){const th=el('th',s);th.setAttribute('scope','col');head.append(th)}const thead=el('thead');thead.append(head);table.append(thead);const tbody=el('tbody');
 if(stacked){for(let i=0;i<a.data.length;i++){const d=a.data[i],tr=el('tr');tr.append(el('td',d.label),...d.values.map(v=>el('td',String(v))),el('td',String(composition.totals[i])));tbody.append(tr)}const legend=el('ul',null,'chart-legend');for(let i=0;i<a.series.length;i++){const item=el('li',a.series[i]),swatch=document.createElementNS('http://www.w3.org/2000/svg','svg');swatch.setAttribute('viewBox','0 0 12 12');swatch.setAttribute('class','chart-swatch');swatch.setAttribute('aria-hidden','true');const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');rect.setAttribute('width','12');rect.setAttribute('height','12');rect.setAttribute('fill',PIE_COLORS[i]);swatch.append(rect);item.append(swatch);legend.append(item)}b.append(el('small','Series order, bottom to top'),legend)}
 else if(waterfall){for(const d of composition.rows){const tr=el('tr');tr.append(el('td',d.label+(d.kind==='closing'?' (calculated)':'')),el('td',String(d.value)),el('td',String(d.to)));tbody.append(tr)}}
 else for(let i=0;i<a.data.length;i++){const d=a.data[i],tr=el('tr'),label=el('td',d.label);if(pie){const swatch=document.createElementNS('http://www.w3.org/2000/svg','svg');swatch.setAttribute('viewBox','0 0 12 12');swatch.setAttribute('width','12');swatch.setAttribute('height','12');swatch.setAttribute('class','chart-swatch');swatch.setAttribute('aria-hidden','true');const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');rect.setAttribute('width','12');rect.setAttribute('height','12');rect.setAttribute('fill',PIE_COLORS[i]);swatch.append(rect);label.append(swatch)}
  tr.append(label,...(scatter?[el('td',String(d.x))]:[]),el('td',d.value===null?'Missing':String(d.value)),...(pie?[el('td',shares.parts[i].share.toFixed(2)+'%')]:[]));tbody.append(tr)}
 table.append(tbody);b.append(table);return b;
}

function formatUsage(usage){
 if(!usage||typeof usage!=='object')return '';
 const parts=[];
 const inTok=usage.input_tokens??usage.prompt_tokens,outTok=usage.output_tokens??usage.completion_tokens;
 if(Number.isSafeInteger(inTok)&&inTok>=0&&Number.isSafeInteger(outTok)&&outTok>=0)parts.push('Tokens: '+inTok+' in / '+outTok+' out');
 if(typeof usage.cost==='number'&&Number.isFinite(usage.cost)&&usage.cost>=0)parts.push('Cost: '+(usage.cost===0?'free ($0)':'$'+usage.cost.toFixed(6).replace(/0+$/,'').replace(/\.$/,'')));
 return parts.join(' · ');
}
function append(kind,id,text,receipt,assignment){const b=el('article',null,'bubble '+kind);b.append(el('strong',kind==='user'?'You':agent(id)?.name??id));if(kind==='officer'&&assignment&&receipt?.phase==='response')b.append(el('small','Assignment: '+assignment));b.append(el('p',text));if(receipt)b.append(el('small',(receipt.provider??'openrouter')+' / '+(receipt.actualModel??'unknown')+' · '+receipt.phase+' · '+(receipt.finishReason??'unknown')));const budget=receipt?.context?.localBudget;if(budget)b.append(el('small','Local context · '+budget.wireBytes+' prompt bytes · '+budget.output+' output tokens reserved · '+budget.reserve+' safety margin · '+budget.limit+' limit · '+budget.omittedSectionIndexes.length+' reference sections omitted'));const usageLine=formatUsage(receipt?.usage);if(usageLine)b.append(el('small',usageLine));if(receipt?.skillSelection)b.append(el('small','Methods: '+receipt.skillSelection+' · '+(receipt.skills??[]).map(s=>s.id).join(', ')));if(receipt?.missingEvidence?.length)b.append(el('small','Missing evidence: '+receipt.missingEvidence.join('; ')));if(receipt?.sourceRefs?.length)b.append(el('small','Source revisions supplied: '+receipt.sourceRefs.map(r=>r.sourceId+'@'+r.revision).join(', ')));if(receipt?.evidenceExpansion)b.append(el('small','Additional local candidate evidence reviewed; prior requirements remain unconfirmed.'));if(receipt?.withheldDecisionDrafts)b.append(el('small','Decision drafts withheld: '+receipt.withheldDecisionDrafts+' · required evidence unresolved'));if(receipt?.context?.mode==='lossless-primer-v1')b.append(el('small','Context packet bytes: '+receipt.context.baselineBytes+' → '+receipt.context.encodedBytes+' (not measured tokens)'));$('messages').append(b);$('messages').scrollTop=$('messages').scrollHeight}
function editKey(a){return JSON.stringify([a.organizationId,a.artifactId,a.revision])}
function updateEditSummary(){
 const count=state.artifactEdits.size;
 $('unsavedArtifactEdits').textContent=count?count+' unsaved text revision(s) in this workspace. Export includes these separately; not yet saved or approved.':'';
 $('discardArtifactEdits').hidden=!count;$('discardArtifactEdits').disabled=state.busy;
}
$('discardArtifactEdits').onclick=()=>{if(state.busy||!state.artifactEdits.size||!confirm('Discard all unsaved artifact revisions in this workspace? Saved records are unchanged.'))return;state.artifactEdits.clear();renderArtifacts()};
function documentControls(b,a){
 const decision=a.type==='decision',editable=a.status==='draft'&&(!decision||!a.approvalBlocked);
 const details=el('details'),summary=el('summary',editable?'Edit or view versions':'View versions');details.append(summary);
 const current=()=>!state.busy&&state.workspace?.id===a.organizationId&&state.artifacts.some(x=>x.organizationId===a.organizationId&&x.artifactId===a.artifactId&&x.revision===a.revision);
 if(editable){
  const title=el('input'),body=el('textarea'),label=el('label','Edit title'),bodyLabel=el('label',decision?'Edit decision draft':'Edit document');
  const key=editKey(a),pending=state.artifactEdits.get(key);title.value=pending?.title??a.title;title.maxLength=160;body.value=pending?.body??a.body;body.maxLength=6000;body.rows=4;label.append(title);bodyLabel.append(body);
  if(pending)details.open=true;
  const track=()=>{if(!current())return;if(title.value===a.title&&body.value===a.body)state.artifactEdits.delete(key);else state.artifactEdits.set(key,{organizationId:a.organizationId,artifactId:a.artifactId,baseRevision:a.revision,type:a.type,title:title.value,body:body.value});updateEditSummary()};title.oninput=body.oninput=track;
  const save=el('button','Save principal revision','secondary decision-action');save.type='button';
  save.onclick=()=>{if(!current()||!confirm('Save a new principal-authored revision? Prior text is preserved. This does not approve the decision.'))return;return workspaceOperation(async()=>{const result=await workspaceCommand({action:decision?'editDecision':'editDocument',organizationId:a.organizationId,artifactId:a.artifactId,revision:a.revision,title:title.value.trim(),body:body.value.trim()});state.artifactEdits.delete(key);refreshRecords(result)})};
  details.append(label,bodyLabel,save);
 }
 const history=el('button','View version history','secondary decision-action'),versions=el('div');history.type='button';
 history.onclick=()=>{if(!current())return;return workspaceOperation(async()=>{const r=await workspaceCommand({action:decision?'decisionHistory':'documentHistory',organizationId:a.organizationId,artifactId:a.artifactId});versions.replaceChildren();for(const v of r.versions){const item=el('article',null,'artifact');item.append(el('small','Content revision '+v.revision+' · '+v.editor+' · '+(v.timestampKind==='disposition'?'Disposition recorded ': '')+v.at),el('h3',v.document.title),el('pre',v.document.body));versions.append(item)}})};
 details.append(history,versions);b.append(details)
}
function decisionAudit(b,a){
 if(!state.workspace||a.organizationId!==state.workspace.id)return;
 const details=el('details'),summary=el('summary','Decision audit trail'),list=el('ol');details.append(summary);
 const entries=[];
 for(const e of state.followUps.filter(x=>x.artifactId===a.artifactId))entries.push({at:e.at,text:'Principal follow-up · '+e.status+' · decision revision '+e.artifactRevision+' · due '+e.due+' · '+e.note});
 for(const e of state.decisionEvents.filter(x=>x.artifactId===a.artifactId))entries.push({at:e.at,text:(e.action==='principal-approved'?'Principal approval':e.action==='rejected'?'Principal rejection':'Unknown disposition')+' · decision revision '+e.revision});
 for(const e of state.supersessions){
  if(e.priorId===a.artifactId)entries.push({at:e.at,text:'Superseded by '+e.replacementId+' · prior revision '+e.priorRevision+' · replacement revision '+e.replacementRevision});
  if(e.replacementId===a.artifactId)entries.push({at:e.at,text:'Replaces '+e.priorId+' · prior revision '+e.priorRevision+' · replacement revision '+e.replacementRevision});
 }
 entries.sort((x,y)=>(x.at??'').localeCompare(y.at??''));
 for(const e of entries)list.append(el('li',e.text+' · '+(e.at??'Time not recorded')));
 if(entries.length)details.append(list);else details.append(el('p','No recorded principal disposition is available.'));
 details.append(el('small','Recorded local history only. Approval does not execute a decision. Content edits are shown separately in version history.'));b.append(details);
}
function supersessionControls(b,a){
 const choices=state.artifacts.filter(x=>x.organizationId===a.organizationId&&x.type==='decision'&&x.status==='principal-approved'&&x.artifactId!==a.artifactId);
 if(!choices.length)return;
 const label=el('label','Replace with approved decision'),select=el('select'),placeholder=el('option','Choose replacement');placeholder.value='';select.append(placeholder);
 for(const x of choices){const option=el('option',x.title+' · '+x.artifactId.slice(0,8));option.value=x.artifactId;select.append(option)}
 label.append(select);const btn=el('button','Supersede decision','secondary decision-action');btn.type='button';
 btn.onclick=()=>{const replacement=choices.find(x=>x.artifactId===select.value);if(!replacement||state.busy||state.workspace?.id!==a.organizationId||!confirm('Supersede this decision with the selected approved decision? History is preserved.'))return;return workspaceOperation(async()=>{const result=await workspaceCommand({action:'supersede',organizationId:a.organizationId,priorId:a.artifactId,priorRevision:a.revision,replacementId:replacement.artifactId,replacementRevision:replacement.revision});state.meetingId=null;state.turn=0;state.persistenceFailed=false;state.history=[];state.receipts=[];$('messages').replaceChildren();$('prompt').value='';refreshRecords(result)})};
 b.append(label,btn)
}
function renderArtifacts(){
 const list=$('artifactList'),f=state.artifactFilter,filtered=state.artifacts.filter(a=>(!f.type||a.type===f.type)&&(!f.status||a.status===f.status)&&(!f.search||(a.title+' '+(agent(a.officerId)?.name??a.officerId)).toLowerCase().includes(f.search)));
 list.replaceChildren();for(const a of filtered)list.append(renderArtifact(a));
 $('artifactCount').textContent=filtered.length+' of '+state.artifacts.length+' artifacts';
 if(!filtered.length)$('artifactCount').textContent+=state.artifacts.length?' · no matching records':' · no artifacts yet';
 controls();
}
function resetAfterSourceChange(){clearGuidedPin();disableVoice();clearRecovery();state.meetingId=null;state.turn=0;state.persistenceFailed=false;state.history=[];state.receipts=[];clearReassessment();$('messages').replaceChildren();$('prompt').value='';$('providerConsent').checked=false}
function renderKnowledge(){
 const list=$('knowledgeList');list.replaceChildren();const orgId=state.workspace?.id,contextRevision=state.workspace?.revision;
 for(const k of state.knowledge){
  const b=el('article',null,'artifact');b.append(el('h3',k.title),el('small','Principal-supplied · revision '+k.revision+' · '+(k.active?'active':'revoked')),el('pre',k.body));
  const current=()=>!state.busy&&!!orgId&&state.workspace?.id===orgId&&state.workspace?.revision===contextRevision;
  const details=el('details'),summary=el('summary','Source revision history'),versions=el('div'),view=el('button','Load source versions','secondary decision-action');view.type='button';
  view.onclick=()=>{if(!current())return;return workspaceOperation(async()=>{const r=await workspaceCommand({action:'knowledgeHistory',organizationId:orgId,sourceId:k.id});versions.replaceChildren();for(const v of r.versions){const item=el('article',null,'artifact');item.append(el('small','Revision '+v.revision+(v.revoked?' · revoked; retained content revision '+v.contentRevision:v.active?' · current':' · archived')+(v.archivedAt?' · archived '+v.archivedAt:'')),el('h3',v.title),el('pre',v.body));versions.append(item)}})};
  details.append(summary,view,versions);
  if(k.active){
   const title=el('input'),body=el('textarea'),tl=el('label','Revise source title'),bl=el('label','Revise source text'),save=el('button','Save source revision','secondary decision-action');title.maxLength=160;title.value=k.title;body.maxLength=6000;body.rows=4;body.value=k.body;tl.append(title);bl.append(body);save.type='button';
   save.onclick=()=>{if(!current()||!confirm('Save a new source revision and clear the current conversation? Export first if needed. Earlier source text is retained; dependent decisions and evidence may require review.'))return;return workspaceOperation(async()=>{const result=await workspaceCommand({action:'reviseKnowledge',organizationId:orgId,contextRevision,sourceId:k.id,revision:k.revision,title:title.value.trim(),body:body.value.trim()});resetAfterSourceChange();refreshRecords(result)})};
   details.append(tl,bl,save);
   const revoke=el('button','Revoke source','secondary decision-action');revoke.type='button';revoke.onclick=()=>{if(!current()||!confirm('Revoke this source from future retrieval and clear the current conversation? Export first if needed. Existing provenance is retained.'))return;return workspaceOperation(async()=>{const result=await workspaceCommand({action:'revokeKnowledge',organizationId:orgId,sourceId:k.id,revision:k.revision});resetAfterSourceChange();refreshRecords(result)})};b.append(revoke);
  }
  b.append(details);list.append(b);
 }
}
function clearReassessment(){state.reassessment=null;$('reassessmentLabel').textContent='';$('clearReassessment').hidden=true}
$('clearReassessment').onclick=()=>{clearReassessment();controls()};
function renderEvidence(){const list=$('evidenceList');list.replaceChildren();$('evidenceCount').textContent=state.evidenceRequirements.length+' recorded requirements · '+state.evidenceRequirements.filter(x=>['pending','review-required'].includes(x.status)).length+' awaiting review';for(const r of state.evidenceRequirements){const b=el('article',null,'artifact');b.append(el('h3',r.request.need),el('small',(agent(r.officerId)?.name??r.officerId)+' · '+r.request.priority+' · '+r.status+' · revision '+r.revision),el('p',r.request.reason),el('small','Meeting '+r.meetingId+' / turn '+r.turnOrdinal+' · '+(r.skillPin?r.skillPin.id+'@'+r.skillPin.version:'General executive requirement')+(r.originCurrent?'':' · historical context or sources changed')));for(const e of r.history)b.append(el('p','Disposition '+e.revision+' · '+e.action+' · '+e.note+' · '+e.sourceRefs.map(x=>x.sourceId+'@'+x.revision).join(', ')));const note=el('textarea');note.maxLength=1000;note.rows=2;const label=el('label','Principal rationale');label.append(note);b.append(label);const source=el('select'),none=el('option','Select supporting local document');none.value='';source.append(none);for(const k of state.knowledge.filter(k=>k.active)){const option=el('option',k.title+' · revision '+k.revision);option.value=k.id;source.append(option)}const sourceLabel=el('label','Supporting document');sourceLabel.append(source);const pending=['pending','review-required'].includes(r.status);if(pending)b.append(sourceLabel);const action=(name,disposition)=>{const button=el('button',name,'secondary decision-action');button.type='button';button.onclick=()=>{if(state.busy||state.workspace?.id!==r.organizationId)return;const text=note.value.trim();if(!text)return error('Enter a disposition rationale.');const k=state.knowledge.find(k=>k.id===source.value&&k.active);if(disposition==='accepted'&&!k)return error('Select an active supporting document.');if(!confirm('Record this principal disposition? It does not approve a decision or independently verify a fact.'))return;return workspaceOperation(async()=>refreshRecords(await workspaceCommand({action:'disposeEvidence',organizationId:r.organizationId,requirementId:r.id,revision:r.revision,contextRevision:state.workspace.revision,disposition,note:text,sourceRefs:disposition==='accepted'?[{kind:'document',sourceId:k.id,revision:k.revision}]:[]})))};b.append(button)};if(pending){action('Accept evidence for reassessment','accepted');action('Dismiss requirement','dismissed')}else action('Reopen requirement','reopened');const prepare=el('button','Prepare reassessment','secondary');prepare.type='button';prepare.onclick=()=>{if(state.busy||state.workspace?.id!==r.organizationId)return;if(($('prompt').value.trim()||state.guidedPin)&&!confirm('Replace the unsent question?'))return;clearGuidedPin();selectOfficer(r.officerId);$('mode').value='direct';updateMode();$('evidenceMode').checked=true;$('includeKnowledge').checked=true;state.reassessment={id:r.id,revision:r.revision};$('reassessmentLabel').textContent='Selected requirement: '+r.request.need+' · revision '+r.revision+' · supporting documents will be shared';$('clearReassessment').hidden=false;$('prompt').value='Reassess evidence requirement '+r.id+': '+r.request.need+'. Original reason: '+r.request.reason+'. Current register status: '+r.status+'. Assess current authorized evidence, disclose remaining gaps, and do not treat prior disposition as independent verification.';showView('consult');controls()};b.append(prepare);list.append(b)}}
$('refreshEvidence').onclick=()=>{if(!state.workspace)return;return workspaceOperation(async()=>{const r=await workspaceCommand({action:'evidenceRegister',organizationId:state.workspace.id});state.evidenceRequirements=r.evidenceRequirements;renderEvidence()})};
function refreshRecords(r){state.followUps=r.followUps??[];const unsaved=state.artifacts.filter(a=>!a.organizationId);state.artifacts=[...r.artifacts,...unsaved];state.decisionEvents=r.decisions;state.supersessions=r.supersessions??[];state.knowledge=r.knowledge??[];state.evidenceRequirements=r.evidenceRequirements??[];renderArtifacts();renderKnowledge();renderEvidence()}
const KNOWLEDGE_FILE_TYPES=/\.(txt|md|markdown|csv|json)$/i;
$('knowledgeFile').onchange=()=>{
 const input=$('knowledgeFile'),file=input.files?.[0],status=$('knowledgeFileStatus');
 if(!file||!state.workspace||state.busy){input.value='';return}
 if(!KNOWLEDGE_FILE_TYPES.test(file.name)){input.value='';status.textContent='Choose a text document (.txt, .md, .csv or .json).';return}
 if(file.size>64000){input.value='';status.textContent=file.name+' is too large; documents are limited to 6,000 characters.';return}
 const orgId=state.workspace.id,revision=state.workspace.revision;
 return workspaceOperation(async()=>{
  const body=(await file.text()).replace(/^﻿/,'').trim();input.value='';
  if(!body){status.textContent=file.name+' is empty.';return}
  if(body.length>6000){status.textContent=file.name+' has '+body.length.toLocaleString()+' characters; the limit is 6,000. Split it into smaller documents.';return}
  if(state.workspace?.id!==orgId||state.workspace.revision!==revision){status.textContent='Workspace changed; choose the document again.';return}
  const title=file.name.replace(/\.[^.]+$/,'').slice(0,160)||'Untitled document';
  refreshRecords(await workspaceCommand({action:'addKnowledge',organizationId:orgId,revision,title,body}));
  status.textContent='Added '+title+'. The executives can now read it when knowledge retrieval is on.';
 });
};
$('addKnowledge').onclick=()=>{if(!state.workspace||state.busy)return;const title=$('knowledgeTitle').value.trim(),body=$('knowledgeBody').value.trim();if(!title||!body)return error('Enter a knowledge title and content.');return workspaceOperation(async()=>{refreshRecords(await workspaceCommand({action:'addKnowledge',organizationId:state.workspace.id,revision:state.workspace.revision,title,body}));$('knowledgeTitle').value='';$('knowledgeBody').value=''})};
$('meetingArchive').onchange=controls;
$('listMeetings').onclick=()=>{if(!state.workspace)return;return workspaceOperation(async()=>{const r=await workspaceCommand({action:'listMeetings',organizationId:state.workspace.id});const list=$('meetingArchive');list.replaceChildren();$('archiveView').replaceChildren();const none=el('option','Select archived meeting');none.value='';list.append(none);for(const x of r.meetings){const option=el('option',x.updatedAt+' · '+x.turns+' turns · '+x.id.slice(0,8));option.value=x.id;list.append(option)}list.value=''})};
$('openMeetingArchive').onclick=()=>{if(!state.workspace||!$('meetingArchive').value)return;return workspaceOperation(async()=>{const r=await workspaceCommand({action:'meetingHistory',organizationId:state.workspace.id,meetingId:$('meetingArchive').value});const view=$('archiveView');view.replaceChildren();view.append(el('p','Historical record only. Not added to active inference context.'));for(const t of r.turns){const article=el('article',null,'artifact');article.append(el('h3','Turn '+t.ordinal),el('small',t.at+' · context revision '+t.contextRevision),el('pre',t.message));for(const x of t.results)article.append(el('strong',agent(x.id)?.name??x.id),el('pre',x.text));for(const e of t.errors??[])article.append(el('p','Error: '+e.message));view.append(article)}})};
function workspaceCommand(command){return api('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(command)})}
function workspaceFocus(){
 const view=state.view,active=document.activeElement,key=active?.closest?.('#artifactList > article')?.dataset.artifactKey;
 return ()=>{
  // Do not steal focus if the principal navigated elsewhere during the request.
  if(!active||(document.activeElement!==active&&document.activeElement!==document.body))return;
  if(view!==state.view&&$('view-'+view).contains?.(active)){focusViewHeading(state.view);return}
  let target=active.isConnected?active:null;
  if(!target&&key)target=[...$('artifactList').children].find(x=>x.dataset.artifactKey===key)?.querySelector('summary');
  if(!target&&key){target=$('artifactCount');target.tabIndex=-1;}
  if(target&&!target.disabled&&target.getClientRects().length)target.focus();
 };
}
async function workspaceOperation(fn){if(state.busy)return;const restoreFocus=workspaceFocus();state.busy=true;error();controls();try{await fn()}catch(e){error(e.message)}finally{state.busy=false;controls();restoreFocus()}}
function enterWorkspace(result){clear();state.followUps=result.followUps??[];state.preferences={};state.skillChoice={};const o=result.organization;state.workspace={id:o.id,revision:o.revision};state.org={name:o.name,context:o.context};$('org').value=o.name;$('context').value=o.context;$('roomName').textContent=o.name+' workspace';$('workspaceStatus').textContent='Saved workspace · meeting turns and artifacts are stored locally';state.artifacts=result.artifacts;state.decisionEvents=result.decisions;state.supersessions=result.supersessions??[];state.knowledge=result.knowledge??[];state.evidenceRequirements=result.evidenceRequirements??[];renderArtifacts();renderKnowledge();renderEvidence();updateMode();showView('consult')}
function canSwitch(){return !state.history.length&&!state.artifacts.length&&!$('prompt').value.trim()&&!$('knowledgeTitle').value.trim()&&!$('knowledgeBody').value.trim()&&!state.guidedPin||confirm('Clear the current conversation, unsent question, unfinished source, unsaved artifact revisions and session drafts? Export or copy anything needed first.')}
async function listWorkspaces(){const r=await workspaceCommand({action:'list'}),s=$('savedWorkspaces');s.replaceChildren();const empty=el('option','Select saved workspace');empty.value='';s.append(empty);for(const o of r.organizations){const opt=el('option',o.name+' · '+o.id.slice(0,8));opt.value=o.id;s.append(opt)}s.value=state.workspace?.id??''}
$('previewDeletion').onclick=()=>{if(!state.workspace)return;return workspaceOperation(async()=>{state.deletionPreview=null;$('deletionConfirmation').value='';const r=await workspaceCommand({action:'deletionPreview',organizationId:state.workspace.id});state.deletionPreview=r;const view=$('deletionPreview');view.replaceChildren();view.append(el('strong',r.organization.name+' · '+r.organization.id),el('p',Object.entries(r.counts).map(([k,v])=>k.replaceAll('_',' ')+': '+v).join('; ')));view.append(el('p','Type the exact organization ID to confirm. This removes saved data from the active database, not existing backups or exports.'))})};
$('deletionConfirmation').onchange=controls;$('deletionConfirmation').oninput=controls;
$('deleteWorkspace').onclick=()=>{const p=state.deletionPreview;if(!p||!state.workspace||state.workspace.id!==p.organization.id||$('deletionConfirmation').value!==p.organization.id||!confirm('Remove this saved workspace and all its recorded data from the active database? Back up first; export any unsaved conversation or drafts. Backups and exports are not removed.'))return;return workspaceOperation(async()=>{const r=await workspaceCommand({action:'deleteWorkspace',organizationId:p.organization.id,revision:p.organization.revision,confirmation:$('deletionConfirmation').value,digest:p.digest});if(r.deleted!==true||r.organizationId!==p.organization.id)throw Error('Deletion not confirmed');clear();state.workspace=null;state.org=null;state.preferences={};state.skillChoice={};$('org').value='';$('context').value='';$('roomName').textContent='Your boardroom';$('workspaceStatus').textContent='Workspace removed from active database';await listWorkspaces();updateMode();showView('organization')})};
$('listWorkspaces').onclick=()=>workspaceOperation(listWorkspaces);$('savedWorkspaces').onchange=controls;
$('createWorkspace').onclick=()=>{const name=$('org').value.trim();if(!name)return error('Enter an organization name.');if(!canSwitch())return;return workspaceOperation(async()=>{enterWorkspace(await workspaceCommand({action:'create',name,context:$('context').value.trim()}));await listWorkspaces()})};
$('openWorkspace').onclick=()=>{const organizationId=$('savedWorkspaces').value;if(!organizationId||!canSwitch())return;return workspaceOperation(async()=>enterWorkspace(await workspaceCommand({action:'open',organizationId})))};
$('updateWorkspace').onclick=()=>{if(!state.workspace||!canSwitch())return;const name=$('org').value.trim();if(!name)return error('Enter an organization name.');return workspaceOperation(async()=>{enterWorkspace(await workspaceCommand({action:'update',organizationId:state.workspace.id,revision:state.workspace.revision,name,context:$('context').value.trim()}));await listWorkspaces()})};
function decide(a,action){if(state.artifactEdits.has(editKey(a)))return error('Save or discard unsaved decision text before recording a disposition.');if(state.busy||!state.workspace||a.organizationId!==state.workspace.id||!state.artifacts.some(x=>x.organizationId===a.organizationId&&x.artifactId===a.artifactId&&x.revision===a.revision&&x.status==='draft'&&(action!=='principal-approved'||!x.approvalBlocked))||!confirm((action==='principal-approved'?'Approve':'Reject')+' this decision as principal? This records your decision locally; it does not execute it.'))return;return workspaceOperation(async()=>{const r=await workspaceCommand({action:'decide',organizationId:state.workspace.id,artifactId:a.artifactId,revision:a.revision,decision:action});refreshRecords(r)})}
$('apply').onclick=()=>{const name=$('org').value.trim();if(!name)return error('Enter an organization name.');if(!canSwitch())return;clear();state.workspace=null;$('workspaceStatus').textContent='Session only · not saved';state.preferences={};state.skillChoice={};state.org={name,context:$('context').value.trim()};$('roomName').textContent=name+' boardroom';updateMode();showView('consult');controls()};
$('reset').onclick=()=>{if(!canSwitch())return;if(state.workspace)return workspaceOperation(async()=>enterWorkspace(await workspaceCommand({action:'open',organizationId:state.workspace.id})));clear();state.preferences={};state.skillChoice={};updateMode();controls()};
$('mode').onchange=()=>{clearReassessment();$('providerConsent').checked=false;updateMode();controls()};$('paid').onchange=()=>{$('providerConsent').checked=false;renderModels()};$('refresh').onclick=refresh;

function exportTranscript(){return JSON.stringify({followUps:state.followUps,unsavedArtifactEdits:[...state.artifactEdits.values()],organization:state.org,history:state.history,receipts:state.receipts,artifacts:state.artifacts,workspace:state.workspace,meetingId:state.meetingId,turn:state.turn,decisionEvents:state.decisionEvents,supersessions:state.supersessions,knowledge:state.knowledge,evidenceRequirements:state.evidenceRequirements},null,2)}
$('export').onclick=()=>{const data=exportTranscript(),url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=el('a');a.href=url;a.download='boardroom-transcript.json';a.click();URL.revokeObjectURL(url)};
$('form').onsubmit=async e=>{e.preventDefault();if(state.busy||!state.org||state.persistenceFailed)return;error();const text=$('prompt').value.trim();if(!text)return;const mode=$('mode').value,participants=[...document.querySelectorAll('#inviteList input:checked')].map(x=>x.value);if(mode==='council'&&!participants.length)return error('Invite at least one specialist.');if(state.history.length>16)return error('Meeting context limit reached. Export and start a new meeting.');if(state.org.name!==$('org').value.trim()||state.org.context!==$('context').value.trim())return error(state.workspace?'Save edited organization context before submitting.':'Apply the edited organization context before submitting.');if(state.guidedPin&&(!guidedPinCurrent()||!$('includeKnowledge').checked||$('brokerMode').checked||state.reassessment))return error('Review selected source before sending.');if(!routeReadiness()||needsConsent()&&!$('providerConsent').checked)return error('Configure eligible officer routes and confirm provider sharing');if(state.reassessment&&(!state.workspace||mode!=='direct'||!$('includeKnowledge').checked||!$('evidenceMode').checked))return error('Reassessment requires saved direct consultation and evidence/knowledge sharing, or clear the selection');const request={...(state.guidedPin?{selectedKnowledge:state.guidedPin.ref}:{}),...(state.reassessment?{reassessment:state.reassessment}:{}),...(state.globalProvider!=='openrouter'?{defaultProvider:state.globalProvider}:{}),officerInference:Object.fromEntries(Object.entries(state.officerInference).map(([id,{provider,model}])=>[id,{provider,model}])),...mode==='council'&&$('localChoices').childElementCount?{localCouncilSkills:Object.fromEntries([...$('localChoices').querySelectorAll('select')].filter(s=>s.value).map(s=>[s.dataset.officer,[s.value]]))}:{},allowProviderSharing:$('providerConsent').checked,mode,agentId:state.selected,model:$('model').value,paid:$('paid').checked,organization:state.org,message:text,history:state.workspace?[]:state.history,participants:mode==='council'?participants:[],preferences:state.preferences,artifactMode:$('artifactMode').checked,evidenceMode:$('evidenceMode').checked,primerMode:$('primerMode').checked,brokerMode:!!state.workspace&&$('includeKnowledge').checked&&$('evidenceMode').checked&&$('brokerMode').checked,includeKnowledge:!!state.workspace&&$('includeKnowledge').checked,...(state.workspace?{organizationId:state.workspace.id,organizationRevision:state.workspace.revision,meetingId:state.meetingId,expectedTurn:state.turn}:{}),...(mode==='direct'&&state.skillChoice[state.selected]?state.skillChoice[state.selected]==='@adaptive'?{skillMode:'adaptive'}:state.skillChoice[state.selected]==='@indexed'?{skillMode:'indexed'}:{skillIds:[state.skillChoice[state.selected]]}:{})};
 pendingSpeech=[];voiceQueue?.stop();clearRecovery();const submission=state.workspace&&state.meetingEvents&&typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function'?crypto.randomUUID():null;
 activeAbort=typeof AbortController==='function'?new AbortController():null;activeTurnId=null;stopRequested=false;meetingInFlight=true;state.busy=true;controls();$('status').textContent='Meeting in progress';
 try{for(const s of $('localChoices').querySelectorAll('select'))s.value='';const r=await meetingRequest(request,submission);if(state.workspace){if(r.persistence?.status==='saved'){state.meetingId=r.persistence.meetingId;state.turn=r.persistence.turn;if(Array.isArray(r.evidenceRequirements)){state.evidenceRequirements=r.evidenceRequirements;renderEvidence()}}else state.persistenceFailed=true}state.history.push({kind:'user',text});append('user',null,text);for(const x of r.results){state.history.push({kind:'officer',agentId:x.id,text:x.text});append('officer',x.id,x.text,x.receipt,x.assignment);for(const a of x.artifacts??[]){state.artifacts.push(a)}}renderArtifacts();speakCompleted(r);state.receipts.push({reassessment:r.reassessment,officerInference:r.officerInference,inferenceDestinations:r.inferenceDestinations,persistence:r.persistence,calls:r.calls,plan:r.plan,routing:r.routing,knowledge:r.knowledge,assignments:r.results.map(x=>({id:x.id,assignment:x.assignment,phase:x.receipt?.phase})),errors:r.errors,receipts:r.receipts});$('prompt').value='';clearReassessment();clearGuidedPin();$('providerConsent').checked=false;if(r.errors.length||r.persistence?.status==='failed')error([...r.errors.map(x=>(agent(x.id)?.name??x.id)+': '+x.message),...(r.persistence?.status==='failed'?[r.persistence.error]:[])].join('\n'));$('status').textContent=r.calls+' inference calls attempted'+(r.knowledge?.algorithm==='pinned-v1'?' · exact selected source included; other sources not searched':r.knowledge?.algorithm==='lexical-v1'?' · '+r.knowledge.refs.length+' source revisions in turn lineage; '+r.knowledge.omitted+' initial matches omitted'+(r.knowledge.broker?' · '+r.knowledge.broker.lookups+' broker lookups':''):'');}catch(e){if(state.workspace&&!e.meetingCancelled&&(state.meetingEvents||stopRequested)){state.persistenceFailed=true;if(submission)state.recovery={organizationId:request.organizationId,organizationRevision:request.organizationRevision,submissionId:submission,turnId:activeTurnId};}$('providerConsent').checked=false;error(e.meetingCancelled?e.message:stopRequested?'Connection stopped; saved result may exist. Check archive before retrying. Provider charges may still occur.':e.message);$('status').textContent=e.meetingCancelled?'Meeting cancelled':stopRequested?'Connection stopped; outcome uncertain':'Request failed'}finally{meetingInFlight=false;activeTurnId=null;activeAbort=null;stopRequested=false;$('meetingProgress').textContent=$('status').textContent;activeSpeaker=null;for(const b of document.querySelectorAll('.officer'))b.setAttribute('data-active-speaker','false');syncBoardroom3d();state.busy=false;controls()}
};
showView('organization');renderArtifacts();
try{const c=await api('/api/config');Object.assign(state,c);if(!state.providers.length)state.providers=[{id:'openrouter',label:'OpenRouter',hasKey:c.hasKey,paidOnly:false}];initProviderState();renderInAppCredentials();await refreshDesktopKeyring();buildBoard();routeSelectors();await restoreInferenceProfile();await restoreVoiceProfile();$('status').textContent=state.providers.some(p=>p.hasKey)?'Local runtime ready':'Local workspace ready · inference not configured';if(globalProviderHasKey())await loadGlobalModels();else{const ph=el('option',(state.providers.find(p=>p.id===state.globalProvider)?.label??state.globalProvider)+' key not configured');ph.value='';$('model').replaceChildren(ph)}controls()}catch(e){error(e.message);$('status').textContent='Runtime unavailable';controls()}
