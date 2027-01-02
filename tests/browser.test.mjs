import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('workspace focus recovery stays with the exact artifact without stealing subsequent navigation',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={body:{},activeElement:null,getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 const fetch=async()=>({ok:true,json:async()=>({agents:[],hasKey:false})});
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {workspaceFocus}=await new AF('document','fetch','confirm',source+'\nreturn {workspaceFocus};')(document,fetch,()=>true);
 let focused=null;
 const target=name=>({disabled:false,getClientRects:()=>[{}],focus(){focused=name;}});
 const key=JSON.stringify(['org-A','shared-id']),summary=target('new summary');
 const original={...target('original'),isConnected:false,closest:()=>({dataset:{artifactKey:key}})};
 document.activeElement=original;const restore=workspaceFocus();document.activeElement=document.body;
 $('artifactList').children=[{dataset:{artifactKey:JSON.stringify(['org-B','shared-id'])},querySelector:()=>target('wrong organization')},{dataset:{artifactKey:key},querySelector:()=>summary}];
 restore();assert.equal(focused,'new summary');
 focused=null;document.activeElement=target('principal navigation');restore();assert.equal(focused,null);
 document.activeElement=document.body;$('artifactList').children=[];Object.assign($('artifactCount'),target('filtered count'));restore();assert.equal(focused,'filtered count');assert.equal($('artifactCount').tabIndex,-1);
 original.isConnected=true;restore();assert.equal(focused,'original');
 focused=null;original.getClientRects=()=>[];restore();assert.equal(focused,null);
 original.getClientRects=()=>[{}];original.disabled=true;restore();assert.equal(focused,null);
});

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.textContent='';this.attributes={}}
 append(...items){const first=this.children.length===0;this.children.push(...items);if(this.tag==='select'&&first&&items.length)this.value=items[0]?.value??''}
 replaceChildren(...items){this.children=items;this.value=''}
 querySelectorAll(selector){
  assert.match(selector,/^[a-z][a-z0-9-]*$/i,'DOM fixture supports tag selectors only');
  const matches=[];
  const visit=node=>{
   for(const child of node.children??[]){
    if(child.tag===selector.toLowerCase())matches.push(child);
    visit(child);
   }
  };
  visit(this);
  return matches;
 }
 get childElementCount(){return this.children.filter(c=>c instanceof Element).length}
 get options(){return this.children}
 setAttribute(key,value){this.attributes[key]=value}
 addEventListener(){}
}

test('conference presentation preserves shared DOM, busy meeting state and exact portrait identities without inference',async()=>{
 const {createHash}=await import('node:crypto');
 const integrity=JSON.parse(await readFile(new URL('../agents/integrity.json',import.meta.url),'utf8'));
 const agents=[];
 for(const [id,pin] of Object.entries(integrity.agents)){
  const data=await readFile(new URL('../public/portraits/'+id+'.png',import.meta.url));
  assert.equal(createHash('sha1').update(Buffer.concat([Buffer.from('blob '+data.length+'\0'),data])).digest('hex'),pin.portraitGitBlobSha1);
  const meta=JSON.parse(await readFile(new URL('../agents/'+id+'/manifest.json',import.meta.url),'utf8'));agents.push({...meta,skills:[],crossoverSkills:[]});
 }
 assert.equal(agents.length,9);
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:q=>q==='.officer'?$('board').children:[]};let requests=0;
 const fetch=async()=>{requests++;return {ok:true,json:async()=>({agents,hasKey:false})}};
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,setPresentation,showProgress,showView}=await new AF('document','fetch','confirm',source+'\nreturn {state,setPresentation,showProgress,showView};')(document,fetch,()=>true);
 const roster=[...$('board').children];assert.equal(roster.length,9);
 state.workspace={id:'fixture-org',revision:1};state.meetingId='fixture-meeting';state.turn=2;state.busy=true;state.history=[{kind:'user',text:'Existing turn'}];state.artifacts=[{artifactId:'existing',status:'principal-approved'}];state.preferences={alex:[{preference:'fixture'}]};state.artifactEdits.set('fixture',{body:'Unsaved draft'});$('prompt').value='Unsent question';
 const protectedState=()=>JSON.stringify({...state,presentation:undefined,artifactEdits:[...state.artifactEdits]});const before=protectedState();
 showProgress({type:'officer.started',payload:{officerId:'daniel',phase:'response',call:1}});
 setPresentation('conference');assert.equal(protectedState(),before);assert.equal($('view-consult').attributes['data-presentation'],'conference');assert.equal($('presentationConference').attributes['aria-pressed'],'true');assert.equal($('prompt').value,'Unsent question');
 assert.equal($('board').children.find(x=>x.dataset.id==='daniel').attributes['data-active-speaker'],'true');
 setPresentation('workspace');setPresentation('conference');setPresentation('invalid');assert.equal(state.presentation,'conference');assert.equal(protectedState(),before);assert.equal(requests,1);
 assert.ok(roster.every((x,i)=>$('board').children[i]===x));assert.ok(roster.every(x=>x.children[0].children[0].src==='/portraits/'+x.dataset.id+'.png'));
 showView('artifacts');assert.equal(state.presentation,'conference');assert.equal(state.artifacts[0].status,'principal-approved');showView('consult');assert.equal($('view-consult').attributes['data-presentation'],'conference');
});

test('decision audit renders native stored dispositions and supersession without changing authority or leaking organizations',async()=>{
 const {WorkspaceStore}=await import('../src/workspace-store.mjs');
 const store=new WorkspaceStore(':memory:');
 try{
  const a=store.create('Same name','A').organization,b=store.create('Same name','B').organization;
  const keys=Array.from({length:4},(_,i)=>'10000000-0000-4000-8000-00000000000'+(i+1));
  const draft=(artifactId,title)=>({schemaVersion:1,type:'decision',artifactId,officerId:'daniel',revision:1,status:'draft',evidenceStatus:'unverified',sources:[],title,body:'Fictional decision'});
  store.save(a.id,1,keys.map((key,i)=>draft(key,'Decision '+i)),new Set(['daniel']));
  store.save(b.id,1,[draft(keys[0],'Private B decision')],new Set(['daniel']));
  store.decide(a.id,keys[0],1,'principal-approved');store.decide(a.id,keys[1],1,'principal-approved');store.decide(a.id,keys[2],1,'rejected');store.supersede(a.id,keys[0],2,keys[1],2);
  const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
  const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};let calls=0;
  const fetch=async()=>{calls++;return {ok:true,json:async()=>({agents:[],hasKey:false})}};
  const AF=Object.getPrototypeOf(async function(){}).constructor;
  const {enterWorkspace,renderArtifact,exportTranscript}=await new AF('document','fetch','confirm',source+'\nreturn {enterWorkspace,renderArtifact,exportTranscript};')(document,fetch,()=>{throw Error('Audit must never request approval')});
  const all=e=>[e,...e.children.filter(x=>typeof x==='object').flatMap(all)],text=e=>all(e).map(x=>x.textContent).join('\n');
  const records=store.open(a.id);enterWorkspace(records);const before=exportTranscript();
  const cards=records.artifacts.map(renderArtifact),prior=cards.find(x=>text(x).includes('Superseded by')),replacement=cards.find(x=>text(x).includes('Replaces '));
  assert.match(text(prior),/Principal approval · decision revision 2/);assert.match(text(prior),new RegExp('Superseded by '+keys[1]));
  assert.match(text(replacement),new RegExp('Replaces '+keys[0]));assert.match(text(cards[2]),/Principal rejection/);
  assert.ok(cards.some(x=>text(x).includes('No recorded principal disposition is available.')));
  const audit=prior.children.find(x=>x.tag==='details'&&x.children[0].textContent==='Decision audit trail');
  assert.equal(audit.children[1].tag,'ol');assert.equal(audit.children[1].children.length,2);
  assert.ok(audit.children[1].children.every(x=>/\d{4}-\d\d-\d\dT/.test(x.textContent)));assert.equal(exportTranscript(),before);assert.equal(calls,1);
  assert.ok(!text(prior).includes('Private B decision'));
  enterWorkspace(store.open(b.id));assert.deepEqual(store.open(b.id).decisions,[]);assert.ok(!text($('artifactList')).includes('Principal approval'));assert.ok(!text($('artifactList')).includes('Superseded by'));
  const foreign=renderArtifact(records.artifacts[0]);assert.ok(!all(foreign).some(x=>x.tag==='summary'&&x.textContent==='Decision audit trail'));
 }finally{store.close()}
});

test('browser bootstrap, price display, submission and reset regression (DOM fixture)',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element(id==='model'||id==='mode'?'select':'div'));return ids.get(id)};
 $('mode').value='direct';
 const document={getElementById:$,createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),createTextNode:t=>t,querySelectorAll:q=>q==='.officer'?$('board').children:[]};
 const free={id:'fixture/free:free',context_length:100000,pricing:{prompt:'0',completion:'0'},free:true};
 const paid={id:'fixture/paid',context_length:100000,pricing:{prompt:'0.000001',completion:'0.000002'},free:false};
 const calls=[];
 const fetch=async(path,options)=>{
  calls.push({path,options});
  return {ok:true,json:async()=>path==='/api/config'?{agents:[{id:'alex',name:'Alex Mercer',role:'CEO',version:'1',skills:[{id:'decision-record',version:'1',preferenceOptions:{}},{id:'tradeoff',version:'1',preferenceOptions:{}}],crossoverSkills:[{id:'market',version:'1',preferenceOptions:{}}]},{id:'elena',name:'Elena Brooks',role:'CMO',version:'1',skills:[]}],allowPaid:true,hasKey:true}:path==='/api/models'?{models:[free,paid]}:{results:[{id:'alex',text:'fixture reply',assignment:'Fixture question',receipt:{phase:'response',actualModel:free.id},artifacts:[{artifactId:'fixture',officerId:'alex',revision:1,status:'draft',type:'chart',title:'Example',evidenceStatus:'hypothetical',sources:[],chartType:'line',unit:'USD',data:[{label:'Jan',value:0},{label:'Feb',value:null},{label:'Mar',value:10}]}]}],receipts:[],errors:[],calls:1}};
 };
 // Execute trusted checked-in browser source with isolated DOM/network fixtures.
 // The separate node --check gate validates actual module grammar.
 const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 const {state}=await new AsyncFunction('document','fetch','confirm',source+'\nreturn {state};')(document,fetch,()=>true);
 assert.equal($('board').children.length,2);
 assert.deepEqual($('model').children.map(x=>x.value),['',free.id]);
 assert.equal($('model').value,'');
 $('model').value=free.id;$('model').onchange();
 $('paid').checked=true;$('paid').onchange();
 assert.deepEqual($('model').children.map(x=>x.value),[free.id,paid.id]);
 assert.match($('model').children[1].textContent,/USD 1\.00 \/ 2\.00 per M input\/output tokens/);
 $('org').value='Fixture Co';$('apply').onclick();
 assert.equal(state.org.name,'Fixture Co');assert.equal($('send').disabled,false);
 assert.ok($('skillChoice').children.some(x=>x.value==='market'&&x.textContent.startsWith('Crossover')));
 $('skillChoice').value='@adaptive';$('skillChoice').onchange();assert.match($('hint').textContent,/three inference calls/);
 $('skillChoice').value='@indexed';$('skillChoice').onchange();assert.match($('hint').textContent,/two inference calls/);
 $('skillChoice').value='decision-record';$('skillChoice').onchange();
 $('artifactMode').checked=true;$('prompt').value='Fixture question';await $('form').onsubmit({preventDefault(){}});
 assert.equal(calls.filter(x=>x.path==='/api/meeting').length,1);
 assert.equal(state.history.length,2);assert.equal(state.artifacts.length,1);assert.equal($('artifactList').children.length,1);assert.ok($('artifactList').children[0].children.some(x=>x.tag==='svg'));assert.equal(JSON.parse(calls.find(x=>x.path==='/api/meeting').options.body).artifactMode,true);
 assert.deepEqual(JSON.parse(calls.find(x=>x.path==='/api/meeting').options.body).skillIds,['decision-record']);
 assert.ok($('messages').children[1].children.some(x=>x.textContent==='Assignment: Fixture question'));
 assert.deepEqual(state.receipts[0].assignments,[{id:'alex',assignment:'Fixture question',phase:'response'}]);
 $('skillChoice').value='@adaptive';$('skillChoice').onchange();$('prompt').value='Adaptive question';await $('form').onsubmit({preventDefault(){}});
 assert.equal(JSON.parse(calls.filter(x=>x.path==='/api/meeting')[1].options.body).skillMode,'adaptive');
 state.preferences={alex:[{fixture:true}]};$('reset').onclick();
 assert.equal(state.history.length,0);assert.deepEqual(state.preferences,{});assert.deepEqual(state.skillChoice,{});assert.deepEqual(state.artifacts,[]);assert.equal(state.workspace,null);assert.equal($('artifactList').children.length,0);
});

test('saved workspace UI keeps same-name organization records separate and requires principal confirmation',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element(['model','mode','savedWorkspaces'].includes(id)?'select':'div'));return ids.get(id)};
 $('mode').value='direct';
 const document={getElementById:$,createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),createTextNode:t=>t,querySelectorAll:q=>q==='.officer'?$('board').children:[]};
 const organizations=[{id:'organization-a',name:'Same Name',context:'A private facts',revision:1},{id:'organization-b',name:'Same Name',context:'B private facts',revision:1}];
 const records=organizations.map(o=>({organization:o,artifacts:[{artifactId:'same-id',organizationId:o.id,officerId:'alex',type:'decision',title:'Proposal',body:o.context,evidenceStatus:'unverified',sources:[],revision:1,status:'draft'}],decisions:[]}));
 const calls=[];let allowConfirm=true;
 const free={id:'fixture/free:free',context_length:100000,pricing:{prompt:'0',completion:'0'},free:true};
 const fetch=async(path,options)=>{
  if(path==='/api/config')return {ok:true,json:async()=>({agents:[{id:'alex',name:'Alex Mercer',role:'CEO',version:'1',skills:[]}],allowPaid:false,hasKey:true})};
  if(path==='/api/models')return {ok:true,json:async()=>({models:[free]})};
  const q=JSON.parse(options.body);calls.push({path,q});
  if(path==='/api/meeting')return {ok:true,json:async()=>({results:[{id:'alex',text:'Not saved',artifacts:[{artifactId:'unsaved',officerId:'alex',type:'decision',title:'Unsaved draft',body:'Unsaved body',evidenceStatus:'unverified',sources:[],status:'draft',revision:1}]}],receipts:[],errors:[],calls:1,persistence:{status:'failed',error:'Drafts not saved'}})};
  if(q.action==='list')return {ok:true,json:async()=>({organizations:organizations.map(({context,...o})=>o)})};
  if(q.action==='listMeetings')return {ok:true,json:async()=>({meetings:[{id:'archive-'+q.organizationId,updatedAt:'2026-12-05',turns:1}]})};
  if(q.action==='meetingHistory')return {ok:true,json:async()=>({meetingId:q.meetingId,turns:[{ordinal:1,at:'2026-12-05',contextRevision:1,message:'Archived '+q.organizationId,results:[{id:'alex',text:'Historical answer'}],errors:[]}]})};
  const record=records.find(r=>r.organization.id===q.organizationId);
  if(q.action==='decide'){record.artifacts[0]={...record.artifacts[0],status:q.decision,revision:2};record.decisions.push({artifactId:q.artifactId,action:q.decision,revision:2})}
  return {ok:true,json:async()=>JSON.parse(JSON.stringify(record))};
 };
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state}=await new AF('document','fetch','confirm',source+'\nreturn {state};')(document,fetch,()=>allowConfirm);
 await $('listWorkspaces').onclick();
 assert.equal($('savedWorkspaces').children.length,3);
 $('savedWorkspaces').value=organizations[0].id;await $('openWorkspace').onclick();
 assert.equal(state.workspace.id,organizations[0].id);assert.equal(state.org.context,'A private facts');assert.equal(state.artifacts[0].body,'A private facts');
 await $('listMeetings').onclick();assert.equal($('meetingArchive').children.length,2);$('meetingArchive').value='archive-organization-a';await $('openMeetingArchive').onclick();assert.equal($('archiveView').children.length,2);assert.ok($('archiveView').children[1].children.some(x=>x.textContent==='Archived organization-a'));assert.deepEqual(state.history,[]);assert.equal(state.meetingId,null);
 const approve=$('artifactList').children[0].children.find(x=>x.textContent==='Approve decision');assert.ok(approve);
 allowConfirm=false;await approve.onclick();assert.equal(calls.filter(x=>x.q.action==='decide').length,0);
 allowConfirm=true;await approve.onclick();assert.equal(state.artifacts[0].status,'principal-approved');assert.equal(state.decisionEvents.length,1);
 assert.equal($('artifactList').children[0].children.some(x=>x.textContent==='Approve decision'),false);
 state.history.push({kind:'user',text:'A history'});state.preferences={alex:[{fixture:true}]};state.skillChoice={alex:'@indexed'};
 $('prompt').value='A unsent confidential question';$('includeKnowledge').checked=true;$('savedWorkspaces').value=organizations[1].id;await $('openWorkspace').onclick();assert.equal($('prompt').value,'');assert.equal($('includeKnowledge').checked,false);assert.equal($('archiveView').children.length,0);assert.equal($('meetingArchive').children.length,0);
 assert.equal(state.workspace.id,organizations[1].id);assert.equal(state.org.context,'B private facts');assert.equal(state.artifacts.length,1);assert.equal(state.artifacts[0].body,'B private facts');assert.equal(state.artifacts[0].status,'draft');assert.deepEqual(state.decisionEvents,[]);assert.deepEqual(state.history,[]);assert.deepEqual(state.preferences,{});assert.deepEqual(state.skillChoice,{});
 $('model').value=free.id;$('model').onchange();
 $('artifactMode').checked=true;$('includeKnowledge').checked=true;$('prompt').value='Draft question';await $('form').onsubmit({preventDefault(){}});
 const request=calls.find(x=>x.path==='/api/meeting').q;assert.equal(request.organizationId,organizations[1].id);assert.equal(request.organizationRevision,1);assert.equal(request.includeKnowledge,true);assert.equal(request.meetingId,null);assert.equal(request.expectedTurn,0);assert.equal(request.organization.context,'B private facts');assert.deepEqual(request.history,[]);
 assert.equal(state.artifacts.length,2);assert.equal(state.persistenceFailed,true);assert.equal($('send').disabled,true);assert.match($('error').textContent,/Drafts not saved/);assert.equal($('artifactList').children[1].children.some(x=>x.textContent==='Approve decision'),false);
 await $('reset').onclick();assert.equal(state.persistenceFailed,false);assert.equal(state.artifacts.length,1);assert.deepEqual(state.history,[]);
 $('apply').onclick();assert.equal(state.workspace,null);assert.deepEqual(state.artifacts,[]);
});

test('deterministic scatter and pie geometry with exact data tables',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>[]};
 const fetch=async()=>({ok:true,json:async()=>({agents:[],allowPaid:false,hasKey:false})});
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {chartGeometry,pieGeometry,renderArtifact}=await new AF('document','fetch','confirm',source+'\nreturn {chartGeometry,pieGeometry,renderArtifact};')(document,fetch,()=>true);
 const scatter=[{label:'A',x:-2,value:0},{label:'B',x:5,value:12},{label:'C',x:9,value:null}];
 const g=chartGeometry(scatter,'scatter');assert.equal(g.xLo,-2);assert.equal(g.xHi,5);assert.equal(g.points[0].x,40);assert.equal(g.points[1].x,480);assert.equal(g.points[2],null);
 assert.ok(Number.isFinite(chartGeometry([{label:'One',x:5,value:0}],'scatter').points[0].x));
 const pie=[{label:'A',value:2},{label:'B',value:0},{label:'C',value:6}];assert.deepEqual(pieGeometry(pie),{total:8,parts:[{share:25,offset:0},{share:0,offset:25},{share:75,offset:25}]});
 const base={type:'chart',title:'Fixture',officerId:'alex',status:'draft',sources:[],evidenceStatus:'hypothetical',unit:'USD'};
 const sb=renderArtifact({...base,chartType:'scatter',xUnit:'Hours',data:scatter}),pb=renderArtifact({...base,chartType:'pie',data:pie});
 const ss=sb.children.find(x=>x.tag==='svg'),ps=pb.children.find(x=>x.tag==='svg');assert.equal(ss.children.filter(x=>x.tag==='circle').length,2);assert.equal(ss.children.filter(x=>x.tag==='line').length,1);assert.equal(ps.children.filter(x=>x.tag==='circle').length,2);
 const table=pb.children.find(x=>x.tag==='table'),rows=table.children[1].children;assert.equal(rows[0].children[2].textContent,'25.00%');assert.equal(rows[1].children[2].textContent,'0.00%');assert.equal(rows[2].children[1].textContent,'6');
 assert.equal(sb.children.find(x=>x.tag==='table').children[1].children[2].children[2].textContent,'Missing');
});

test('stacked and waterfall derive totals and preserve input values',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),createTextNode:t=>t,querySelectorAll:()=>[]};
 const fetch=async()=>({ok:true,json:async()=>({agents:[],allowPaid:false,hasKey:false})}),AF=Object.getPrototypeOf(async function(){}).constructor;
 const {stackedGeometry,waterfallGeometry,renderArtifact}=await new AF('document','fetch','confirm',source+'\nreturn {stackedGeometry,waterfallGeometry,renderArtifact};')(document,fetch,()=>true);
 const s=[{label:'Q1',values:[1,2]},{label:'Q2',values:[0,4]}],w=[{label:'Opening',value:100},{label:'Cost',value:-130},{label:'Revenue',value:50}];
 assert.deepEqual(stackedGeometry(s).totals,[3,4]);assert.deepEqual(stackedGeometry(s).rows[0],[{from:0,to:1},{from:1,to:3}]);
 const g=waterfallGeometry(w);assert.equal(g.lo,-30);assert.equal(g.hi,100);assert.equal(g.rows[3].value,20);assert.equal(g.rows[1].from,100);assert.equal(g.rows[1].to,-30);
 const b={type:'chart',title:'Fixture',officerId:'alex',status:'draft',sources:[],evidenceStatus:'hypothetical',unit:'cents'};
 const sb=renderArtifact({...b,chartType:'stacked',series:['Sales','Other'],data:s}),wb=renderArtifact({...b,chartType:'waterfall',data:w});
 const sr=sb.children.find(x=>x.tag==='table').children[1].children,wr=wb.children.find(x=>x.tag==='table').children[1].children;
 assert.equal(sr[0].children[3].textContent,'3');assert.equal(wr[1].children[1].textContent,'-130');assert.equal(wr[3].children[1].textContent,'20');assert.equal(wr.length,4);
 assert.equal(sb.children.find(x=>x.tag==='svg').children.filter(x=>x.tag==='rect').length,3);
 assert.equal(wb.children.find(x=>x.tag==='svg').children.filter(x=>x.tag==='rect').length,4);
});

test('meeting event reader rejects duplicates, incomplete and wrong-turn records',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 const fetch=async()=>({ok:true,json:async()=>({agents:[],hasKey:false})}),AF=Object.getPrototypeOf(async function(){}).constructor;
 const {eventReader}=await new AF('document','fetch','confirm',source+'\nreturn {eventReader};')(document,fetch,()=>true);
 const e=(sequence,type,payload={},turnId='turn')=>({schemaVersion:1,meetingId:'meeting',turnId,sequence,eventId:turnId+':'+sequence,type,payload});
 const result={results:[],errors:[],receipts:[],calls:0},seen=[],reader=eventReader(x=>seen.push(x.type));reader.accept(e(1,'turn.started'));reader.accept(e(2,'officer.started',{officerId:'alex'}));reader.accept(e(3,'turn.completed',{result}));assert.deepEqual(reader.finish(),result);assert.deepEqual(seen,['turn.started','officer.started']);
 assert.throws(()=>reader.accept(e(4,'turn.completed',{result})),/sequence/);
 const dup=eventReader(()=>{});dup.accept(e(1,'turn.started'));assert.throws(()=>dup.accept(e(1,'turn.started')),/sequence/);assert.throws(()=>dup.finish(),/ended before/);
 const wrong=eventReader(()=>{});wrong.accept(e(1,'turn.started'));assert.throws(()=>wrong.accept(e(2,'officer.started',{},'wrong')),/identity/);
 const missing=eventReader(()=>{});assert.throws(()=>missing.accept(e(1,'officer.started')),/Missing/);
 const failure=eventReader(()=>{});failure.accept(e(1,'turn.started'));assert.throws(()=>failure.accept(e(2,'turn.failed',{error:'Provider unavailable'})),/Provider unavailable/);
});

test('observed officer phases drive the active indicator without changing selection',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:q=>q==='.officer'?$('board').children:[]};
 const fetch=async()=>({ok:true,json:async()=>({agents:[{id:'alex',name:'Alex Mercer',role:'CEO',version:'1',skills:[]},{id:'elena',name:'Elena Brooks',role:'CMO',version:'1',skills:[]}],hasKey:false})}),AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,showProgress}=await new AF('document','fetch','confirm',source+'\nreturn {state,showProgress};')(document,fetch,()=>true);
 showProgress({type:'officer.started',payload:{officerId:'elena',phase:'response',call:2}});
 assert.equal($('board').children[1].attributes['data-active-speaker'],'true');assert.equal($('board').children[0].attributes['data-active-speaker'],'false');assert.equal(state.selected,'alex');assert.match($('meetingProgress').textContent,/Elena Brooks.*call 2 in progress/);
 showProgress({type:'officer.returned',payload:{officerId:'elena'}});assert.equal($('board').children[1].attributes['data-active-speaker'],'false');assert.match($('meetingProgress').textContent,/validating/);
});

test('workspace deletion requires exact preview identity and confirmation',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]},organization={id:'organization-a',name:'A',context:'A only',revision:1},calls=[];let allow=true;
 const fetch=async(path,options)=>{if(path==='/api/config')return {ok:true,json:async()=>({agents:[],hasKey:false})};const q=JSON.parse(options.body);calls.push(q);return {ok:true,json:async()=>q.action==='open'?{organization,artifacts:[],decisions:[]}:q.action==='deletionPreview'?{organization,counts:{organizations:1},digest:'fixture'}:q.action==='deleteWorkspace'?{deleted:true,organizationId:organization.id}:{organizations:[]}}};
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state}=await new AF('document','fetch','confirm',source+'\nreturn {state};')(document,fetch,()=>allow);
 $('savedWorkspaces').value=organization.id;await $('openWorkspace').onclick();await $('previewDeletion').onclick();
 assert.equal($('deleteWorkspace').disabled,true);$('deletionConfirmation').value='wrong';$('deletionConfirmation').oninput();await $('deleteWorkspace').onclick();assert.equal(calls.filter(x=>x.action==='deleteWorkspace').length,0);
 $('deletionConfirmation').value=organization.id;$('deletionConfirmation').oninput();assert.equal($('deleteWorkspace').disabled,false);allow=false;await $('deleteWorkspace').onclick();assert.equal(calls.filter(x=>x.action==='deleteWorkspace').length,0);
 allow=true;await $('deleteWorkspace').onclick();assert.equal(calls.find(x=>x.action==='deleteWorkspace').digest,'fixture');assert.equal(state.workspace,null);assert.equal(state.org,null);assert.equal($('context').value,'');
});

test('workspace navigation and artifact discovery preserve state without inference',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),querySelectorAll:()=>[]};
 const calls=[],fetch=async(path)=>{calls.push(path);return {ok:true,json:async()=>({agents:[],hasKey:false})}},AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,renderArtifacts}=await new AF('document','fetch','confirm',source+'\nreturn {state,renderArtifacts};')(document,fetch,()=>true);
 assert.equal(state.view,'organization');assert.equal($('view-organization').hidden,false);assert.equal($('view-consult').hidden,true);
 assert.equal($('model').children[0].textContent,'OpenRouter key not configured');assert.equal($('model').disabled,true);assert.equal($('send').disabled,true);assert.deepEqual(calls,['/api/config']);assert.equal($('status').textContent,'Local workspace ready · inference not configured');assert.equal($('error').textContent,'');
 const common={officerId:'alex',evidenceStatus:'unverified',sources:[],revision:1};
 state.artifacts=[{...common,type:'document',title:'Market strategy',body:'Text',status:'draft'},{...common,type:'decision',title:'Budget approval',body:'Decision',status:'principal-approved'},{...common,type:'decision',title:'Market choice',body:'Draft',status:'draft'}];state.history=[{kind:'user',text:'Previous question'}];
 renderArtifacts();$('nav-artifacts').onclick();assert.equal($('view-artifacts').hidden,false);assert.equal($('nav-artifacts').attributes['aria-pressed'],'true');assert.equal($('artifactList').children.length,3);assert.equal($('countDocuments').textContent,'1');assert.equal($('countApproved').textContent,'1');assert.equal($('countDrafts').textContent,'1');
 $('artifactType').value='decision';$('artifactType').onchange();assert.equal($('artifactList').children.length,2);
 $('artifactStatus').value='draft';$('artifactStatus').onchange();assert.equal($('artifactList').children.length,1);
 $('artifactSearch').value='budget';$('artifactSearch').oninput();assert.equal($('artifactList').children.length,0);assert.match($('artifactCount').textContent,/no matching/);
 $('clearArtifactFilters').onclick();assert.equal($('artifactList').children.length,3);
 $('nav-consult').onclick();assert.equal(state.history.length,1);assert.equal(state.artifacts.length,3);assert.equal($('view-artifacts').hidden,true);assert.deepEqual(calls,['/api/config']);
 $('org').value='New company';$('apply').onclick();assert.equal(state.view,'consult');assert.equal(state.artifacts.length,0);assert.equal($('artifactSearch').value,'');assert.equal($('countDrafts').textContent,'0');assert.equal($('activeOrganization').textContent,'New company');
});

test('consultation readiness surfaces prerequisites and does not submit edited context',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element(id==='model'?'select':'div'));return ids.get(id)};
 $('mode').value='direct';
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 const calls=[],free={id:'fixture/free:free',free:true,context_length:100000,pricing:{prompt:'0',completion:'0'}},fetch=async(path)=>{calls.push(path);return {ok:true,json:async()=>path==='/api/config'?{agents:[{id:'alex',name:'Alex Mercer',role:'CEO',version:'1',skills:[]}],hasKey:true}:{models:[free]}}},AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state}=await new AF('document','fetch','confirm',source+'\nreturn {state};')(document,fetch,()=>true);
 $('nav-consult').onclick();assert.match($('consultReadiness').textContent,/Select or create/);assert.equal($('send').disabled,true);
 $('consultSetup').onclick();assert.equal(state.view,'organization');$('org').value='Company';$('apply').onclick();
 assert.equal($('send').disabled,true);$('model').value=free.id;$('model').onchange();
 assert.match($('consultReadiness').textContent,/Ready.*free-only/);assert.equal($('send').disabled,false);
 $('context').value='Unsaved edits';$('context').oninput();assert.equal($('send').disabled,true);assert.match($('consultReadiness').textContent,/Apply or save/);assert.equal($('consultSetup').hidden,false);
 $('context').value='';$('context').oninput();$('model').value='not-an-eligible-model';$('model').onchange();assert.equal($('send').disabled,true);assert.match($('consultReadiness').textContent,/Choose an eligible/);
 $('model').value=free.id;$('model').onchange();assert.equal($('send').disabled,false);
 $('consultArtifacts').onclick();assert.equal(state.view,'artifacts');assert.deepEqual(calls,['/api/config','/api/models']);
});

test('officer model assignments require explicit sharing consent and are included in requests',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element(['model','routeOfficer','routeProvider','routeModel'].includes(id)?'select':'div'));return ids.get(id)};
 $('mode').value='direct';
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[],createTextNode:t=>t};
 const calls=[],free={id:'fixture:free',free:true,context_length:100000,pricing:{prompt:'0',completion:'0'}},paid={id:'claude-fixture',free:false,context_length:100000,pricing:{prompt:'0.000001',completion:'0.000002'}};
 const fetch=async(path,options)=>{calls.push({path,options});return {ok:true,json:async()=>path==='/api/config'?{agents:[{id:'alex',name:'Alex',skills:[],version:'1'}],providers:[{id:'openrouter',label:'OpenRouter',hasKey:true},{id:'anthropic',label:'Claude',hasKey:true,paidOnly:true}],hasKey:true,allowPaid:true}:path==='/api/models'?{models:[free]}:path==='/api/models?provider=anthropic'?{provider:'anthropic',models:[{...paid,id:'claude-opus-5-5'},paid]}:{results:[],errors:[],receipts:[],calls:1,inferenceDestinations:['anthropic']}}};
 const AF=Object.getPrototypeOf(async function(){}).constructor;const {state}=await new AF('document','fetch','confirm',source+'\nreturn {state};')(document,fetch,()=>true);
 $('org').value='Example';$('apply').onclick();$('routeOfficer').value='alex';$('routeProvider').value='anthropic';await $('loadRouteModels').onclick();
 $('routeSearch').value='OPUS';$('routeSearch').oninput();assert.equal($('routeModel').value,'claude-opus-5-5');
 $('routeSearch').value='missing';$('routeSearch').oninput();assert.equal($('routeModel').children.length,0);
 $('routeSearch').value='fixture';$('routeSearch').oninput();assert.equal($('routeModel').value,paid.id);$('saveRoute').onclick();
 assert.equal(state.officerInference.alex.model,paid.id);assert.equal($('send').disabled,true);$('paid').checked=true;$('paid').onchange();assert.equal($('send').disabled,true);$('providerConsent').checked=true;$('providerConsent').onchange();assert.equal($('send').disabled,false);
 $('prompt').value='Assess strategy';$('evidenceMode').checked=true;$('primerMode').checked=true;await $('form').onsubmit({preventDefault(){}});
 const request=JSON.parse(calls.find(c=>c.path==='/api/meeting').options.body);assert.deepEqual(request.officerInference,{alex:{provider:'anthropic',model:paid.id}});assert.equal(request.allowProviderSharing,true);assert.equal(request.evidenceMode,true);assert.equal(request.primerMode,true);assert.equal($('providerConsent').checked,false);
});

test('evidence register prepares a visible exact reassessment without inference',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const organization={id:'org-a',name:'A',context:'Facts',revision:1},r={id:'requirement-a',organizationId:'org-a',officerId:'daniel',meetingId:'meeting-a',turnOrdinal:1,revision:2,status:'principal-accepted',originCurrent:true,skillPin:null,request:{need:'Cash balance',reason:'Allocation',priority:'required',source:'workspace'},history:[{revision:2,action:'accepted',note:'Review',sourceRefs:[]}]},calls=[];
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 const fetch=async(path,options)=>{calls.push(path);return {ok:true,json:async()=>path==='/api/config'?{agents:[{id:'daniel',name:'Daniel',skills:[],version:'1'}],hasKey:false}:{organization,artifacts:[],decisions:[],knowledge:[],evidenceRequirements:[r]}}};
 const AF=Object.getPrototypeOf(async function(){}).constructor;const {state}=await new AF('document','fetch','confirm',source+'\nreturn {state};')(document,fetch,()=>true);
 $('savedWorkspaces').value=organization.id;await $('openWorkspace').onclick();assert.equal(state.evidenceRequirements.length,1);assert.match($('evidenceCount').textContent,/1 recorded/);
 const prepare=$('evidenceList').children[0].children.find(x=>x.textContent==='Prepare reassessment');await prepare.onclick();
 assert.deepEqual(state.reassessment,{id:r.id,revision:2});assert.equal(state.selected,'daniel');assert.equal($('mode').value,'direct');assert.equal($('includeKnowledge').checked,true);assert.equal($('evidenceMode').checked,true);assert.match($('reassessmentLabel').textContent,/Cash balance/);assert.equal(state.view,'consult');assert.deepEqual(calls,['/api/config','/api/workspace']);
 $('clearReassessment').onclick();assert.equal(state.reassessment,null);assert.equal($('clearReassessment').hidden,true);
});

test('saved browser inference profile restores exact routes without authority and fails closed',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element(['model','routeOfficer','routeProvider','routeModel'].includes(id)?'select':'div'));return ids.get(id)};
 $('mode').value='direct';$('paid').checked=true;$('providerConsent').checked=true;
 const key='c-suite.inference-profile.v1',values=new Map([[key,JSON.stringify({schemaVersion:1,assignments:{alex:{provider:'anthropic',model:'claude-fixture'}}})]]),localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 const free={id:'fixture:free',free:true,context_length:100000,pricing:{prompt:'0',completion:'0'}},paid={id:'claude-fixture',free:false};let available=true;
 const fetch=async path=>({ok:true,json:async()=>path==='/api/config'?{agents:[{id:'alex',name:'Alex',skills:[],version:'1'}],providers:[{id:'openrouter',label:'OpenRouter',hasKey:true},{id:'anthropic',label:'Claude',hasKey:true,paidOnly:true}],hasKey:true,allowPaid:true}:path==='/api/models'?{models:[free]}:{provider:'anthropic',models:available?[paid]:[]}});
 const AF=Object.getPrototypeOf(async function(){}).constructor;const {state,restoreInferenceProfile}=await new AF('document','fetch','confirm','localStorage',source+'\nreturn {state,restoreInferenceProfile};')(document,fetch,()=>true,localStorage);
 assert.equal(state.officerInference.alex.model,paid.id);assert.equal(state.officerInference.alex.verified,false);assert.equal($('paid').checked,false);assert.equal($('providerConsent').checked,false);
 $('org').value='Company';$('apply').onclick();assert.equal($('send').disabled,true);
 await $('validateInferenceProfile').onclick();assert.equal(state.officerInference.alex.verified,true);assert.equal($('send').disabled,true);
 $('paid').checked=true;$('paid').onchange();$('providerConsent').checked=true;$('providerConsent').onchange();assert.equal($('send').disabled,false);
 $('saveInferenceProfile').onclick();assert.deepEqual(JSON.parse(values.get(key)),{schemaVersion:2,globalDefault:{provider:'openrouter',model:'openrouter/free'},assignments:{alex:{provider:'anthropic',model:paid.id}}});assert.equal($('providerConsent').checked,false);
 available=false;await $('validateInferenceProfile').onclick();assert.equal(state.officerInference.alex.verified,false);assert.equal($('send').disabled,true);
 values.set(key,'{"schemaVersion":1,"assignments":{"alex":{"provider":"invalid","model":"x"}}}');restoreInferenceProfile();assert.equal(state.profileBlocked,true);assert.equal($('send').disabled,true);
 $('forgetInferenceProfile').onclick();assert.equal(values.has(key),false);assert.equal(state.profileBlocked,false);assert.equal(Object.keys(state.officerInference).length,0);assert.equal($('paid').checked,false);
});

test('all six chart templates preserve exact export data and inert text, including zero and missing values',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),querySelectorAll:()=>[]};
 const AF=Object.getPrototypeOf(async function(){}).constructor,fetch=async()=>({ok:true,json:async()=>({agents:[],hasKey:false})});
 const {state,renderArtifact,exportTranscript}=await new AF('document','fetch','confirm',source+'\nreturn {state,renderArtifact,exportTranscript};')(document,fetch,()=>true);
 const label='<img src="https://example.invalid/leak" onerror="alert(1)">',base={schemaVersion:1,type:'chart',title:label,officerId:'alex',status:'draft',sources:[label],evidenceStatus:'hypothetical',unit:'units'};
 const rows=[{label,value:0},{label:'Missing row',value:null},{label:'Negative',value:-4}];
 const charts=[{...base,chartType:'line',data:rows},{...base,chartType:'bar',data:rows},{...base,chartType:'scatter',xUnit:'hours',data:rows.map((d,i)=>({...d,x:i}))},{...base,chartType:'pie',data:[{label,value:0},{label:'Other',value:1}]},{...base,chartType:'stacked',series:['One','Two'],data:[{label,values:[0,0]}]},{...base,chartType:'waterfall',data:[{label,value:0},{label:'No change',value:0}]}];
 const descendants=e=>[e,...e.children.flatMap(descendants)];
 for(const a of charts){
  const node=renderArtifact(a),svg=node.children.find(x=>x.tag==='svg'),table=node.children.find(x=>x.tag==='table'),all=descendants(node);
  assert.equal(node.children[0].textContent,label);
  assert.ok(node.children.some(x=>x.textContent.includes('hypothetical (not verified)')));
  assert.ok(node.children.some(x=>x.textContent==='Source descriptions: '+label));
  assert.equal(svg.attributes.role,'img');assert.match(svg.attributes['aria-label'],/exact values in table below/);
  assert.match(table.attributes['aria-label'],/exact numerical data/);assert.ok(table.children[0].children[0].children.every(x=>x.attributes.scope==='col'));
  assert.ok(all.every(x=>!['img','script','a','foreignObject','iframe'].includes(x.tag)&&!Object.keys(x.attributes).some(k=>/^on|href|src/i.test(k))));
  assert.ok(all.some(x=>x.tag==='td'&&x.textContent==='0'));
  assert.ok(all.filter(x=>x.tag==='td').some(x=>x.textContent===label));
  if(['line','bar','scatter'].includes(a.chartType))assert.ok(all.some(x=>x.tag==='td'&&x.textContent==='Missing'));
  if(a.chartType==='line')assert.equal(svg.children.filter(x=>x.tag==='line').length,1);
  for(const x of all)for(const [key,value] of Object.entries(x.attributes))if(['x','y','x1','x2','y1','y2','cx','cy','width','height','r'].includes(key))assert.ok(Number.isFinite(Number(value)));
 }
 state.artifacts=charts;assert.deepEqual(JSON.parse(exportTranscript()).artifacts,charts);
});

test('terminal cancellation cannot be replayed as completion',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 const AF=Object.getPrototypeOf(async function(){}).constructor;const {eventReader}=await new AF('document','fetch','confirm',source+'\nreturn {eventReader};')(document,async()=>({ok:true,json:async()=>({agents:[],hasKey:false})}),()=>true);
 const reader=eventReader(()=>{}),event=(sequence,type,payload={})=>({schemaVersion:1,meetingId:'meeting',turnId:'turn',sequence,eventId:'turn:'+sequence,type,payload});
 reader.accept(event(1,'turn.started'));assert.throws(()=>reader.accept(event(2,'turn.cancelled',{error:'Meeting cancelled before local commit'})),/cancelled/);assert.throws(()=>reader.accept(event(3,'turn.completed',{result:{results:[],errors:[],receipts:[]}})),/sequence/);assert.throws(()=>reader.finish(),/before final result/);
});

test('late stop acknowledgement cannot alter another consultation',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 let settle,request;
 const fetch=async(path,options)=>{if(path==='/api/meeting/cancel'){request=JSON.parse(options.body);return new Promise(resolve=>{settle=resolve})}return {ok:true,json:async()=>({agents:[],hasKey:false})}};
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {start,stopped}=await new AF('document','fetch','confirm',source+'\nreturn {start:id=>{meetingInFlight=true;activeTurnId=id;stopRequested=false;controls()},stopped:()=>stopRequested};')(document,fetch,()=>true);
 for(const success of [true,false]){
  start('old-turn');const pending=$('stopMeeting').onclick();assert.deepEqual(request,{turnId:'old-turn'});assert.equal(stopped(),true);
  start('new-turn');$('meetingProgress').textContent='New turn progress';$('error').textContent='';
  settle({ok:success,json:async()=>success?{requested:true,turnId:'old-turn'}:{error:'Old turn no longer active'}});await pending;
  assert.equal($('meetingProgress').textContent,'New turn progress');assert.equal($('error').textContent,'');assert.equal(stopped(),false);
 }
});

test('source revision history and exports remain in the active organization',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 const records=['A','B'].map(name=>({organization:{id:'org-'+name,name:'Same',context:name+' facts',revision:1},artifacts:[],decisions:[],knowledge:[{id:'same-source',title:'Revenue',body:name+' confidential source',revision:1,active:true}]}));
 const calls=[];let allowed=true;
 const fetch=async(path,options)=>{
  if(path==='/api/config')return {ok:true,json:async()=>({agents:[],hasKey:false})};
  const command=JSON.parse(options.body);calls.push(command);const record=records.find(r=>r.organization.id===command.organizationId);
  if(command.action==='knowledgeHistory')return {ok:true,json:async()=>({versions:[{...record.knowledge[0],body:record.organization.id+' archived content',active:false,archivedAt:'2026-12-05'}]})};
  if(command.action==='reviseKnowledge'){record.knowledge[0]={...record.knowledge[0],title:command.title,body:command.body,revision:2}}
  return {ok:true,json:async()=>JSON.parse(JSON.stringify(record))};
 };
 const AF=Object.getPrototypeOf(async function(){}).constructor,{state,exportTranscript}=await new AF('document','fetch','confirm',source+'\nreturn {state,exportTranscript};')(document,fetch,()=>allowed);
 const descendants=e=>[e,...e.children.flatMap(descendants)],open=async id=>{$('savedWorkspaces').value=id;await $('openWorkspace').onclick()};
 await open('org-A');assert.equal(state.knowledge[0].body,'A confidential source');
 const card=$('knowledgeList').children[0],nodes=descendants(card),load=nodes.find(x=>x.textContent==='Load source versions'),save=nodes.find(x=>x.textContent==='Save source revision');
 await load.onclick();assert.ok(descendants(card).some(x=>x.textContent==='org-A archived content'));
 assert.ok(exportTranscript().includes('A confidential source'));assert.ok(!exportTranscript().includes('B confidential source'));
 const editor=nodes.find(x=>x.tag==='textarea');editor.value='A revised source';allowed=false;await save.onclick();assert.equal(calls.filter(x=>x.action==='reviseKnowledge').length,0);
 allowed=true;state.history=[{kind:'user',text:'A earlier conversation'}];state.meetingId='meeting-A';state.turn=1;$('providerConsent').checked=true;await save.onclick();
 assert.deepEqual(calls.at(-1),{action:'reviseKnowledge',organizationId:'org-A',contextRevision:1,sourceId:'same-source',revision:1,title:'Revenue',body:'A revised source'});
 assert.equal(state.knowledge[0].revision,2);assert.deepEqual(state.history,[]);assert.equal(state.meetingId,null);assert.equal($('providerConsent').checked,false);
 await open('org-B');assert.equal(state.knowledge[0].body,'B confidential source');assert.equal(state.knowledge[0].revision,1);
 const before=calls.length;await load.onclick();await save.onclick();assert.equal(calls.length,before);
 assert.ok(!descendants($('knowledgeList')).some(x=>x.textContent.includes('org-A archived content')));
 const exported=exportTranscript();assert.ok(exported.includes('B confidential source'));assert.ok(!exported.includes('A revised source'));assert.ok(!exported.includes('A confidential source'));assert.ok(!exported.includes('A earlier conversation'));
});

test('recovery verifies terminal identity and never resends or appends recovered results',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]},calls=[];
 const target={organizationId:'org-A',organizationRevision:1,submissionId:'submission-A',turnId:'turn-A'};
 const event=(sequence,type,payload={})=>({schemaVersion:1,meetingId:'meeting-A',turnId:'turn-A',sequence,eventId:'turn-A:'+sequence,type,payload});
 const result={submissionId:target.submissionId,results:[{id:'alex',text:'Recovered answer'}],errors:[],receipts:[],persistence:{status:'saved',organizationId:'org-A',meetingId:'meeting-A',turn:1}},events=[event(1,'turn.started'),event(2,'turn.completed',{result})];let response={status:'replay',events};
 const fetch=async(path,options)=>{calls.push({path,options});return {ok:true,json:async()=>path==='/api/config'?{agents:[],hasKey:false}:response}};
 const AF=Object.getPrototypeOf(async function(){}).constructor,{state,inspectReplay,clearRecovery,controls}=await new AF('document','fetch','confirm',source+'\nreturn {state,inspectReplay,clearRecovery,controls};')(document,fetch,()=>true);
 state.workspace={id:'org-A',revision:1};state.recovery=target;state.persistenceFailed=true;controls();assert.equal($('recoverMeeting').hidden,false);
 await $('recoverMeeting').onclick();assert.equal(calls.at(-1).path,'/api/meeting/replay');assert.deepEqual(JSON.parse(calls.at(-1).options.body),{organizationId:'org-A',organizationRevision:1,submissionId:'submission-A'});
 assert.match($('recoveryView').children[0].textContent,/Recovered answer/);assert.deepEqual(state.history,[]);assert.deepEqual(state.artifacts,[]);assert.equal(state.turn,0);assert.equal(state.persistenceFailed,true);
 await $('recoverMeeting').onclick();assert.deepEqual(state.history,[]);assert.equal(calls.filter(x=>x.path==='/api/meeting').length,0);
 assert.throws(()=>inspectReplay(events,{...target,submissionId:'other'}),/submission identity/);assert.throws(()=>inspectReplay(events,{...target,turnId:'other'}),/turn identity/);assert.throws(()=>inspectReplay([events[0]],target),/before final result/);assert.throws(()=>inspectReplay([...events,events[1]],target),/sequence/);
 assert.equal(inspectReplay([events[0],event(2,'turn.cancelled',{error:'Cancelled'})],target).status,'cancelled');assert.equal(inspectReplay([events[0],event(2,'turn.failed',{error:'Failed'})],target).status,'failed');
 response={status:'committed',meetingId:'meeting-A',turn:1};await $('recoverMeeting').onclick();assert.match($('recoveryView').children[0].textContent,/Original submission committed/);
 state.workspace={id:'org-B',revision:1};const before=calls.length;await $('recoverMeeting').onclick();assert.equal(calls.length,before);clearRecovery();assert.equal($('recoverMeeting').hidden,true);assert.equal($('recoveryView').children.length,0);
});

test('decision draft revision requires principal confirmation and cannot approve stale or detached versions',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 const artifact={schemaVersion:1,type:'decision',title:'Officer draft',body:'Original text',sources:[],evidenceStatus:'unverified',organizationId:'org-A',artifactId:'same',officerId:'alex',revision:1,status:'draft'};
 const records={organization:{id:'org-A',name:'Example',context:'',revision:1},artifacts:[artifact],decisions:[],knowledge:[]};let allowed=true;const calls=[];
 const fetch=async(path,options)=>{if(path==='/api/config')return {ok:true,json:async()=>({agents:[],hasKey:false})};const q=JSON.parse(options.body);calls.push(q);if(q.action==='decisionHistory')return {ok:true,json:async()=>({versions:[{revision:1,editor:'officer',at:'fixture',document:artifact}]})};if(q.action==='editDecision')records.artifacts=[{...artifact,title:q.title,body:q.body,revision:2,editedBy:'principal'}];if(q.action==='decide')records.artifacts=[{...records.artifacts[0],revision:3,status:'principal-approved'}];return {ok:true,json:async()=>JSON.parse(JSON.stringify(records))}};
 const AF=Object.getPrototypeOf(async function(){}).constructor,{state,renderArtifacts}=await new AF('document','fetch','confirm',source+'\nreturn {state,renderArtifacts};')(document,fetch,()=>allowed);
 state.workspace=records.organization;state.artifacts=[artifact];renderArtifacts();
 const all=e=>[e,...e.children.flatMap(all)],find=(e,t)=>all(e).find(x=>x.textContent===t);
 const card=$('artifactList').children[0],save=find(card,'Save principal revision'),approve=find(card,'Approve decision'),history=find(card,'View version history');
 await history.onclick();assert.equal(calls.at(-1).action,'decisionHistory');assert.ok(all(card).some(x=>x.textContent==='Original text'));
 all(card).find(x=>x.tag==='textarea').value='<script>literal</script>';allowed=false;await save.onclick();assert.equal(calls.length,1);
 allowed=true;await save.onclick();assert.equal(calls.at(-1).action,'editDecision');assert.equal(calls.at(-1).revision,1);assert.equal(state.artifacts[0].revision,2);assert.equal(state.artifacts[0].status,'draft');assert.equal(state.artifacts[0].body,'<script>literal</script>');
 const count=calls.length;await approve.onclick();await save.onclick();assert.equal(calls.length,count);
 const fresh=$('artifactList').children[0];assert.ok(all(fresh).some(x=>x.tag==='pre'&&x.textContent==='<script>literal</script>'));assert.ok(!all(fresh).some(x=>x.tag==='script'));await find(fresh,'Approve decision').onclick();assert.equal(calls.at(-1).revision,2);assert.equal(state.artifacts[0].status,'principal-approved');
 const closed=$('artifactList').children[0];assert.equal(find(closed,'Save principal revision'),undefined);assert.ok(find(closed,'View version history'));assert.equal(find(closed,'Approve decision'),undefined);
 state.artifacts=[{...artifact,approvalBlocked:true}];renderArtifacts();const stale=$('artifactList').children[0];assert.equal(find(stale,'Save principal revision'),undefined);assert.equal(find(stale,'Approve decision'),undefined);assert.ok(find(stale,'Reject decision'));
});

test('unsaved text edits survive artifact filtering and export but cannot be approved or cross workspace boundaries',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),querySelectorAll:()=>[]};
 const artifact={schemaVersion:1,type:'decision',title:'Decision',body:'Original A',sources:[],evidenceStatus:'unverified',organizationId:'org-A',artifactId:'same',officerId:'alex',revision:1,status:'draft'};
 const records={organization:{id:'org-A',name:'Example',context:'',revision:1},artifacts:[artifact],decisions:[],knowledge:[]};let allowed=true,failSave=true;const calls=[];
 const fetch=async(path,options)=>{if(path==='/api/config')return {ok:true,json:async()=>({agents:[],hasKey:false})};const q=JSON.parse(options.body);calls.push(q);if(q.action==='editDecision'&&failSave)return {ok:false,json:async()=>({error:'Rejected revision'})};if(q.action==='editDecision')records.artifacts=[{...artifact,title:q.title,body:q.body,revision:2,editedBy:'principal'}];return {ok:true,json:async()=>JSON.parse(JSON.stringify(records))}};
 const AF=Object.getPrototypeOf(async function(){}).constructor,{state,renderArtifacts,exportTranscript,enterWorkspace}=await new AF('document','fetch','confirm',source+'\nreturn {state,renderArtifacts,exportTranscript,enterWorkspace};')(document,fetch,()=>allowed);
 enterWorkspace(records);const all=e=>[e,...e.children.flatMap(all)],find=(e,t)=>all(e).find(x=>x.textContent===t),card=()=>$('artifactList').children[0],editor=()=>all(card()).find(x=>x.tag==='textarea');
 editor().value='Unsaved A edit';editor().oninput();assert.equal(state.artifactEdits.size,1);assert.match($('unsavedArtifactEdits').textContent,/1 unsaved/);
 $('artifactSearch').value='not present';$('artifactSearch').oninput();assert.equal($('artifactList').children.length,0);$('clearArtifactFilters').onclick();assert.equal(editor().value,'Unsaved A edit');assert.equal(state.artifacts[0].body,'Original A');
 const exported=JSON.parse(exportTranscript());assert.equal(exported.unsavedArtifactEdits[0].body,'Unsaved A edit');assert.equal(exported.artifacts[0].body,'Original A');
 await find(card(),'Approve decision').onclick();assert.equal(calls.length,0);assert.match($('error').textContent,/Save or discard/);
 await find(card(),'Save principal revision').onclick();assert.equal(state.artifactEdits.size,1);assert.equal(editor().value,'Unsaved A edit');failSave=false;await find(card(),'Save principal revision').onclick();assert.equal(state.artifactEdits.size,0);assert.equal(state.artifacts[0].body,'Unsaved A edit');
 editor().value='Second unsaved A';editor().oninput();allowed=false;$('discardArtifactEdits').onclick();assert.equal(state.artifactEdits.size,1);allowed=true;$('discardArtifactEdits').onclick();assert.equal(state.artifactEdits.size,0);assert.equal(editor().value,'Unsaved A edit');
 editor().value='Do not leak A';editor().oninput();enterWorkspace({...records,organization:{...records.organization,id:'org-B'},artifacts:[{...artifact,organizationId:'org-B',body:'B record'}]});assert.equal(state.artifactEdits.size,0);assert.equal(editor().value,'B record');assert.ok(!exportTranscript().includes('Do not leak A'));
});

test('executive briefing reports consultation records without data entry',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)};
 const document={getElementById:$,createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t),querySelectorAll:()=>[]};
 const fetch=async()=>({ok:true,json:async()=>({agents:[{id:'alex',name:'Alex',role:'CEO',skills:[],crossoverSkills:[]},{id:'morgan',name:'Morgan',role:'CPO',skills:[],crossoverSkills:[]}],hasKey:false})}),AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,renderBriefing,controls}=await new AF('document','fetch','confirm',source+'\nreturn {state,renderBriefing,controls};')(document,fetch,()=>true);
 renderBriefing();assert.match($('briefingSummary').textContent,/Select or create/);assert.equal($('briefingReport').children.length,0);
 state.org={name:'Fictional Co',context:''};
 const common={evidenceStatus:'hypothetical',sources:[],revision:1};
 state.artifacts=[{...common,officerId:'alex',type:'decision',title:'Enter market B',status:'draft'},{...common,officerId:'morgan',type:'document',title:'Hiring plan',status:'draft'},{...common,officerId:'alex',type:'decision',title:'Freeze budget',status:'principal-approved'}];
 state.evidenceRequirements=[{id:'r1',revision:1,officerId:'morgan',status:'pending',request:{need:'Current headcount',priority:'required'}}];
 state.knowledge=[{id:'k1',title:'Board memo',revision:1,active:1},{id:'k2',title:'Old memo',revision:2,active:0}];
 controls();
 assert.match($('briefingSummary').textContent,/^1 decision awaiting you · 1 open evidence request · 0 overdue follow-ups · 1 work product/);
 const sections=$('briefingReport').children,titles=sections.map(s=>s.children[0].textContent);
 assert.deepEqual(titles,['Decisions awaiting you (1)','Evidence the team still needs (1)','Latest work products (1)','Executive contributions (2)','Scheduled follow-ups (0)','Approved decisions (1)','Documents on file (1)']);
 assert.equal(sections[0].children[1].children[0].textContent,'Enter market B');assert.match(sections[0].children[1].children[1].textContent,/^Alex · draft/);
 assert.match(sections[1].children[1].children[1].textContent,/^Morgan · required · pending/);
 const review=sections[0].children[2];review.onclick();assert.equal(state.view,'artifacts');assert.deepEqual(state.artifactFilter,{type:'decision',status:'draft',search:''});assert.equal($('artifactList').children.length,1);
 const before=$('briefingReport').children;controls();assert.equal($('briefingReport').children,before,'unchanged records do not re-render the report');
});

test('local council methods stay officer-scoped, invalidate consent, and clear after submission (DOM fixture)',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8'),ids=new Map(),$=id=>{if(!ids.has(id))ids.set(id,new Element(id==='model'||id==='mode'?'select':'div'));return ids.get(id)};
 $('mode').value='council';
 const officers=['alex','daniel','elena'].map(id=>({id,name:id,role:'fixture',version:'1',skills:[{id:id+'-core',version:'1',preferenceOptions:{}}],crossoverSkills:[{id:id+'-cross',version:'1',preferenceOptions:{}}]}));
 const invited=[{value:'daniel'},{value:'elena'}],calls=[];
 const document={getElementById:$,createElement:t=>new Element(t),createTextNode:t=>t,querySelectorAll:q=>q==='#inviteList input:checked'?invited:q==='.officer'?$('board').children:[]};
 const fetch=async(path,options)=>{
  calls.push({path,options});
  return {ok:true,json:async()=>path==='/api/config'?{agents:officers,hasKey:false}:path==='/api/models'?{models:[]}:{results:[],receipts:[],errors:[],calls:0}};
 };
 const AF=Object.getPrototypeOf(async function(){}).constructor;
 const {state,controls}=await new AF('document','fetch','confirm',source+'\nreturn {state,controls};')(document,fetch,()=>true);
 state.globalProvider='ggcore';state.providers=[{id:'ggcore',hasKey:true},{id:'openrouter',hasKey:true}];
 state.models=[{id:'fixture-local',free:true}];$('model').value='fixture-local';
 state.officerInference.elena={provider:'openrouter',model:'fixture-remote',verified:true,paid:false};
 $('org').value='Fixture';$('apply').onclick();controls();
 const selectors=()=>$('localChoices').querySelectorAll('select');
 assert.deepEqual(selectors().map(s=>s.dataset.officer),['alex','daniel']);
 assert.deepEqual(selectors()[1].children.map(s=>s.value),['','daniel-core','daniel-cross']);
 $('providerConsent').checked=true;selectors()[1].value='daniel-cross';selectors()[1].onchange();
 assert.equal($('providerConsent').checked,false);assert.equal(selectors()[1].value,'daniel-cross');
 state.busy=true;controls();assert.ok(selectors().every(s=>s.disabled));state.busy=false;controls();
 assert.ok(selectors().every(s=>!s.disabled));assert.equal(selectors()[1].value,'daniel-cross');
 // Remove the remote invite so this submission is explicitly local-only.
 invited.pop();controls();assert.equal(selectors()[1].value,'daniel-cross');delete state.officerInference.elena;
 $('prompt').value='Fixture council question';await $('form').onsubmit({preventDefault(){}});
 assert.equal(calls.filter(c=>c.path==='/api/meeting').length,0);
 $('providerConsent').checked=true;await $('form').onsubmit({preventDefault(){}});
 const requests=calls.filter(c=>c.path==='/api/meeting');assert.equal(requests.length,1);
 const request=JSON.parse(requests[0].options.body);
 assert.equal(request.defaultProvider,'ggcore');assert.equal(request.paid,false);assert.deepEqual(request.participants,['daniel']);
 assert.deepEqual(request.localCouncilSkills,{daniel:['daniel-cross']});assert.deepEqual(request.officerInference,{});
 assert.ok(selectors().every(s=>s.value===''));assert.equal($('providerConsent').checked,false);
 invited.length=0;controls();assert.deepEqual(selectors().map(s=>s.dataset.officer),['alex']);
 assert.equal(selectors()[0].value,'');
});
