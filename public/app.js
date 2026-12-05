const $=id=>document.getElementById(id);
const state={agents:[],models:[],selected:'alex',org:null,history:[],receipts:[],preferences:{},busy:false,allowPaid:false,hasKey:false};
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const agent=id=>state.agents.find(a=>a.id===id);
function error(msg=''){$('error').textContent=msg;$('error').hidden=!msg}
async function api(path,options){const r=await fetch(path,options);const d=await r.json();if(!r.ok)throw Error(d.error??'Request failed');return d}
function controls(){
 const enabled=!!state.org&&!state.busy&&!!$('model').value&&state.hasKey;
 $('send').disabled=!enabled;
 for(const id of ['apply','reset','refresh','mode','org','context','prompt'])$(id).disabled=state.busy;
 $('paid').disabled=state.busy||!state.allowPaid;
 $('model').disabled=state.busy||!state.models.length;
 document.querySelectorAll('.officer,#inviteList input,#preferences select').forEach(e=>e.disabled=state.busy);
}
function selectOfficer(id){state.selected=id;document.querySelectorAll('.officer').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===id)));updateMode()}
function updateMode(){
 const mode=$('mode').value,a=agent(mode==='direct'?state.selected:'alex');
 if(!a)return;
 $('chatTitle').textContent=mode==='direct'?a.name:mode==='chair'?'Alex · CEO-led consultation':'Selected council';
 $('modeHelp').textContent=mode==='direct'?'Speak to the selected officer.':mode==='chair'?'Alex selects up to four specialists, then synthesizes their actual replies.':'Choose specialists for separate first passes, then Alex synthesizes.';
 $('hint').textContent=mode==='direct'?'One inference call':mode==='chair'?'At most six inference calls':'At most five inference calls';
 $('invites').hidden=mode!=='council';
 $('skillInfo').textContent=a.name+' · '+a.version+' · '+(a.skills.map(s=>s.id+'@'+s.version).join(', ')||'Embedded professional methods');
 const panel=$('preferences');panel.replaceChildren();
 for(const skill of a.skills){for(const [key,choices] of Object.entries(skill.preferenceOptions??{})){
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
  if(a.id!=='alex'){const l=el('label',null,'check'),c=el('input');c.type='checkbox';c.value=a.id;c.addEventListener('change',()=>{if(document.querySelectorAll('#inviteList input:checked').length>4){c.checked=false;error('Select at most four specialists.')}});l.append(c,document.createTextNode(a.name));$('inviteList').append(l)}
 }
 selectOfficer('alex');
}
function renderModels(){const old=$('model').value;$('model').replaceChildren();const filtered=state.models.filter(m=>$('paid').checked||m.free);for(const m of filtered){const o=el('option',m.id+' · '+Math.round(m.context_length/1000)+'k context'+(m.free?' · free':' · );o.value=m.id;$('model').append(o)}if(filtered.some(m=>m.id===old))$('model').value=old;controls()}
async function refresh(){try{const d=await api('/api/models');state.models=d.models;renderModels();if(!state.models.length)error('No eligible models returned.')}catch(e){error(e.message);state.models=[];renderModels()}}
function clear(){state.history=[];state.receipts=[];$('messages').replaceChildren();error()}
function append(kind,id,text,receipt){const b=el('article',null,'bubble '+kind);b.append(el('strong',kind==='user'?'You':agent(id)?.name??id),el('p',text));if(receipt)b.append(el('small',(receipt.actualModel??'unknown')+' · '+receipt.phase+' · '+(receipt.finishReason??'unknown')));$('messages').append(b);$('messages').scrollTop=$('messages').scrollHeight}
$('apply').onclick=()=>{const name=$('org').value.trim();if(!name)return error('Enter an organization name.');if(state.history.length&&!confirm('Start a new organization session? Current conversation and preferences will be cleared. Export it first if needed.'))return;clear();state.preferences={};state.org={name,context:$('context').value.trim()};$('roomName').textContent=name+' boardroom';updateMode();controls()};
$('reset').onclick=()=>{if(!state.history.length||confirm('Clear the current meeting and session preferences?')){clear();state.preferences={};updateMode()}controls()};
$('mode').onchange=updateMode;$('paid').onchange=renderModels;$('refresh').onclick=refresh;

$('export').onclick=()=>{const data=JSON.stringify({organization:state.org,history:state.history,receipts:state.receipts},null,2),url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=el('a');a.href=url;a.download='boardroom-transcript.json';a.click();URL.revokeObjectURL(url)};
$('form').onsubmit=async e=>{e.preventDefault();if(state.busy||!state.org)return;error();const text=$('prompt').value.trim();if(!text)return;const mode=$('mode').value,participants=[...document.querySelectorAll('#inviteList input:checked')].map(x=>x.value);if(mode==='council'&&!participants.length)return error('Invite at least one specialist.');if(state.history.length>16)return error('Meeting context limit reached. Export and start a new meeting.');if(state.org.name!==$('org').value.trim()||state.org.context!==$('context').value.trim())return error('Apply the edited organization context before submitting.');const request={mode,agentId:state.selected,model:$('model').value,paid:$('paid').checked,organization:state.org,message:text,history:state.history,participants:mode==='council'?participants:[],preferences:state.preferences};
 state.busy=true;controls();$('status').textContent='Meeting in progress';
 try{const r=await api('/api/meeting',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(request)});state.history.push({kind:'user',text});append('user',null,text);for(const x of r.results){state.history.push({kind:'officer',agentId:x.id,text:x.text});append('officer',x.id,x.text,x.receipt)}state.receipts.push({calls:r.calls,plan:r.plan,errors:r.errors,receipts:r.receipts});$('prompt').value='';if(r.errors.length)error(r.errors.map(x=>(agent(x.id)?.name??x.id)+': '+x.message).join('\n'));$('status').textContent=r.calls+' inference calls attempted';}catch(e){error(e.message);$('status').textContent='Request failed'}finally{state.busy=false;controls()}
};
try{const c=await api('/api/config');Object.assign(state,c);buildBoard();$('status').textContent=c.hasKey?'Local runtime ready':'API key not configured';if(c.hasKey)await refresh();else error('Copy .env.example to .env and set your OpenRouter API key. Restart the server.');controls()}catch(e){error(e.message);$('status').textContent='Runtime unavailable'}
+(Number(m.pricing?.prompt)*1e6).toFixed(2)+' / );o.value=m.id;$('model').append(o)}if(filtered.some(m=>m.id===old))$('model').value=old;controls()}
async function refresh(){try{const d=await api('/api/models');state.models=d.models;renderModels();if(!state.models.length)error('No eligible models returned.')}catch(e){error(e.message);state.models=[];renderModels()}}
function clear(){state.history=[];state.receipts=[];$('messages').replaceChildren();error()}
function append(kind,id,text,receipt){const b=el('article',null,'bubble '+kind);b.append(el('strong',kind==='user'?'You':agent(id)?.name??id),el('p',text));if(receipt)b.append(el('small',(receipt.actualModel??'unknown')+' · '+receipt.phase+' · '+(receipt.finishReason??'unknown')));$('messages').append(b);$('messages').scrollTop=$('messages').scrollHeight}
$('apply').onclick=()=>{const name=$('org').value.trim();if(!name)return error('Enter an organization name.');if(state.history.length&&!confirm('Start a new organization session? Current conversation will be cleared. Export it first if needed.'))return;clear();state.preferences={};state.org={name,context:$('context').value.trim()};$('roomName').textContent=name+' boardroom';updateMode();controls()};
$('reset').onclick=()=>{if(!state.history.length||confirm('Clear the current meeting?'))clear();controls()};
$('mode').onchange=updateMode;$('paid').onchange=renderModels;$('refresh').onclick=refresh;

$('export').onclick=()=>{const data=JSON.stringify({organization:state.org,history:state.history,receipts:state.receipts},null,2),url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=el('a');a.href=url;a.download='boardroom-transcript.json';a.click();URL.revokeObjectURL(url)};
$('form').onsubmit=async e=>{e.preventDefault();if(state.busy||!state.org)return;error();const text=$('prompt').value.trim();if(!text)return;const mode=$('mode').value,participants=[...document.querySelectorAll('#inviteList input:checked')].map(x=>x.value);if(mode==='council'&&!participants.length)return error('Invite at least one specialist.');if(state.history.length>16)return error('Meeting context limit reached. Export and start a new meeting.');if(state.org.name!==$('org').value.trim()||state.org.context!==$('context').value.trim())return error('Apply the edited organization context before submitting.');const request={mode,agentId:state.selected,model:$('model').value,paid:$('paid').checked,organization:state.org,message:text,history:state.history,participants:mode==='council'?participants:[],preferences:state.preferences};
 state.busy=true;controls();$('status').textContent='Meeting in progress';
 try{const r=await api('/api/meeting',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(request)});state.history.push({kind:'user',text});append('user',null,text);for(const x of r.results){state.history.push({kind:'officer',agentId:x.id,text:x.text});append('officer',x.id,x.text,x.receipt)}state.receipts.push({calls:r.calls,plan:r.plan,errors:r.errors,receipts:r.receipts});$('prompt').value='';if(r.errors.length)error(r.errors.map(x=>(agent(x.id)?.name??x.id)+': '+x.message).join('\n'));$('status').textContent=r.calls+' inference calls attempted';}catch(e){error(e.message);$('status').textContent='Request failed'}finally{state.busy=false;controls()}
};
try{const c=await api('/api/config');Object.assign(state,c);buildBoard();$('status').textContent=c.hasKey?'Local runtime ready':'API key not configured';if(c.hasKey)await refresh();else error('Copy .env.example to .env and set your OpenRouter API key. Restart the server.');controls()}catch(e){error(e.message);$('status').textContent='Runtime unavailable'}
+(Number(m.pricing?.completion)*1e6).toFixed(2)+' per M tokens'));o.value=m.id;$('model').append(o)}if(filtered.some(m=>m.id===old))$('model').value=old;controls()}
async function refresh(){try{const d=await api('/api/models');state.models=d.models;renderModels();if(!state.models.length)error('No eligible models returned.')}catch(e){error(e.message);state.models=[];renderModels()}}
function clear(){state.history=[];state.receipts=[];$('messages').replaceChildren();error()}
function append(kind,id,text,receipt){const b=el('article',null,'bubble '+kind);b.append(el('strong',kind==='user'?'You':agent(id)?.name??id),el('p',text));if(receipt)b.append(el('small',(receipt.actualModel??'unknown')+' · '+receipt.phase+' · '+(receipt.finishReason??'unknown')));$('messages').append(b);$('messages').scrollTop=$('messages').scrollHeight}
$('apply').onclick=()=>{const name=$('org').value.trim();if(!name)return error('Enter an organization name.');if(state.history.length&&!confirm('Start a new organization session? Current conversation will be cleared. Export it first if needed.'))return;clear();state.preferences={};state.org={name,context:$('context').value.trim()};$('roomName').textContent=name+' boardroom';updateMode();controls()};
$('reset').onclick=()=>{if(!state.history.length||confirm('Clear the current meeting?'))clear();controls()};
$('mode').onchange=updateMode;$('paid').onchange=renderModels;$('refresh').onclick=refresh;

$('export').onclick=()=>{const data=JSON.stringify({organization:state.org,history:state.history,receipts:state.receipts},null,2),url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=el('a');a.href=url;a.download='boardroom-transcript.json';a.click();URL.revokeObjectURL(url)};
$('form').onsubmit=async e=>{e.preventDefault();if(state.busy||!state.org)return;error();const text=$('prompt').value.trim();if(!text)return;const mode=$('mode').value,participants=[...document.querySelectorAll('#inviteList input:checked')].map(x=>x.value);if(mode==='council'&&!participants.length)return error('Invite at least one specialist.');if(state.history.length>16)return error('Meeting context limit reached. Export and start a new meeting.');if(state.org.name!==$('org').value.trim()||state.org.context!==$('context').value.trim())return error('Apply the edited organization context before submitting.');const request={mode,agentId:state.selected,model:$('model').value,paid:$('paid').checked,organization:state.org,message:text,history:state.history,participants:mode==='council'?participants:[],preferences:state.preferences};
 state.busy=true;controls();$('status').textContent='Meeting in progress';
 try{const r=await api('/api/meeting',{method:'POST',headers:{'Content-Type':'application/json','X-Boardroom-Request':'1'},body:JSON.stringify(request)});state.history.push({kind:'user',text});append('user',null,text);for(const x of r.results){state.history.push({kind:'officer',agentId:x.id,text:x.text});append('officer',x.id,x.text,x.receipt)}state.receipts.push({calls:r.calls,plan:r.plan,errors:r.errors,receipts:r.receipts});$('prompt').value='';if(r.errors.length)error(r.errors.map(x=>(agent(x.id)?.name??x.id)+': '+x.message).join('\n'));$('status').textContent=r.calls+' inference calls attempted';}catch(e){error(e.message);$('status').textContent='Request failed'}finally{state.busy=false;controls()}
};
try{const c=await api('/api/config');Object.assign(state,c);buildBoard();$('status').textContent=c.hasKey?'Local runtime ready':'API key not configured';if(c.hasKey)await refresh();else error('Copy .env.example to .env and set your OpenRouter API key. Restart the server.');controls()}catch(e){error(e.message);$('status').textContent='Runtime unavailable'}
