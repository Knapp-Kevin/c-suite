// Isolated original synthetic fixture. The candidate is never served by C-Suite.
import {createRendererScheduler} from '/renderer-scheduler.mjs';
import {createGlRenderer,mat4Perspective,mat4LookAt,mat4Mul} from '/candidate.mjs';
const canvas=document.querySelector('canvas'),status=document.querySelector('#status'),list=document.querySelector('#seats');
const manifest=await (await fetch('/manifest.json')).json();
const ids=manifest.seats.map(s=>s.officerId), identities=new Map(manifest.seats.map(s=>[s.officerId,s]));
let selected=ids[0],speaker=null,renderer=null,lost=false,gl=null;
const eye=[9,9,13],target=[0,0,0],up=[0,1,0];
function geometry(){
 const pos=[],norm=[],col=[],idx=[];
 function box(cx,cy,cz,sx,sy,sz,color){
  const faces=[
   [[1,0,0],[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],
   [[-1,0,0],[[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]]],
   [[0,1,0],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]],
   [[0,-1,0],[[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]]],
   [[0,0,1],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],
   [[0,0,-1],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]]
  ];
  for(const [n,vertices] of faces){const offset=pos.length/3;for(const [x,y,z] of vertices){pos.push(cx+x*sx/2,cy+y*sy/2,cz+z*sz/2);norm.push(...n);col.push(...color)}idx.push(offset,offset+1,offset+2,offset,offset+2,offset+3)}
 }
 box(0,-.3,0,11,.3,8,[.12,.16,.20]);box(0,.4,0,5,.6,2.5,[.25,.22,.17]);
 for(const [i,id] of ids.entries()){
  const a=i*Math.PI*2/ids.length-Math.PI/2,x=Math.cos(a)*4,z=Math.sin(a)*3;
  const c=id===speaker?[.12,.84,.76]:id===selected?[.92,.65,.2]:[.26,.39,.57];
  box(x,.35,z,.8,.7,.8,c);box(x,.95,z,.62,.5,.62,c);
 }
 return {pos:new Float32Array(pos),norm:new Float32Array(norm),col:new Float32Array(col),idx:new Uint32Array(idx)};
}
function draw(rebuild=false,sync=false){
 if(!renderer||lost)return;
 if(rebuild){const data=geometry();renderer.uploadPackedBuffers(data.pos,data.norm,data.col,data.idx)}
 renderer.render(mat4Mul(mat4Perspective(Math.PI/3,canvas.width/canvas.height,.1,100),mat4LookAt(eye,target,up)),eye,{rank:0,sky:[.10,.15,.22],fog:[.10,.15,.22]},0,target,Math.PI/3,sync);
 if(sync)gl.finish();
}
const scheduler=createRendererScheduler({requestFrame:requestAnimationFrame,cancelFrame:cancelAnimationFrame,draw:rebuild=>draw(rebuild,true),onFailure:()=>fallback()});
function fallback(){lost=true;canvas.hidden=true;scheduler.stop();update(false)}
function update(rebuild=true){
 for(const b of list.children){b.setAttribute('aria-pressed',String(b.dataset.id===selected));b.dataset.active=String(b.dataset.id===speaker)}
 status.textContent=(lost?'Still-portrait fallback':renderer?'Verdant renderer probe':'Text fallback')+' · selected '+selected+(speaker?' · active '+speaker:'');
 if(renderer&&!lost)scheduler.invalidate(rebuild);
}
for(const id of ids){
 const b=document.createElement('button'),portrait=document.createElement('img'),label=document.createElement('span'),identity=identities.get(id);
 b.type='button';b.dataset.id=id;b.setAttribute('aria-label',identity.displayName);
 portrait.src=identity.portraitUrl;portrait.alt='';label.textContent=identity.displayName;
 b.append(portrait,label);b.onclick=()=>{if(selected!==id){selected=id;update()}};list.append(b);
}
function resize(){const width=Math.max(300,Math.min(innerWidth-32,960)),height=Math.round(width*.62);if(canvas.width===width&&canvas.height===height)return;canvas.width=width;canvas.height=height;if(renderer&&!lost)scheduler.invalidate() }
resize();window.addEventListener('resize',resize);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
const started=performance.now();
try{renderer=await createGlRenderer(canvas);if(renderer)gl=canvas.getContext('webgl2')}catch(e){status.textContent=String(e)}
if(!renderer){canvas.hidden=true;lost=true}
update();scheduler.flush();
const startMs=performance.now()-started;
function signature(){
 if(!gl||lost)return null;
 const pixels=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 let sum=2166136261,colors=new Set();for(let i=0;i<pixels.length;i+=16){sum=Math.imul(sum^pixels[i],16777619);sum=Math.imul(sum^pixels[i+1],16777619);sum=Math.imul(sum^pixels[i+2],16777619);colors.add([pixels[i],pixels[i+1],pixels[i+2]].join(','))}
 return {hash:sum>>>0,colors:colors.size,error:gl.getError()};
}
window.probe={
 ready:true,
 info:()=>({backend:renderer?.backend??null,isSoftware:renderer?.isSoftware??null,startMs,ids,canvas:[canvas.width,canvas.height],selected,speaker,lost,signature:signature(),scheduler:scheduler.status(),renderer:gl?.getParameter(gl.RENDERER)??null}),
 setSpeaker(id){if(!ids.includes(id))throw Error('Unknown seat');if(speaker!==id){speaker=id;update()}},
 flush:()=>scheduler.flush(),
 async observeIdle(n=10){const before=scheduler.status();for(let i=0;i<n;i++)await new Promise(requestAnimationFrame);return {before,after:scheduler.status()}},
 async measure(n=30,scale=1000,still=false){
  if(!renderer||lost)return null;
  renderer.setRenderScale(scale);
  const intervals=[],drawMs=[];let previous;
  for(let i=0;i<n;i++){
   const now=await new Promise(requestAnimationFrame);
   if(previous!==undefined)intervals.push(now-previous);previous=now;
   const t=performance.now();if(!still)draw(false,true);drawMs.push(performance.now()-t);
  }
  const stats=x=>{const a=x.slice().sort((a,b)=>a-b);return{n:a.length,p50:a[Math.ceil(.5*a.length)-1],p95:a[Math.ceil(.95*a.length)-1]}};
  return {scale,still,frameIntervalMs:stats(intervals),drawMs:stats(drawMs),memory:performance.memory?{usedJSHeapSize:performance.memory.usedJSHeapSize}:null,signature:signature()};
 },
 lose(){const ext=gl?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true}
};
