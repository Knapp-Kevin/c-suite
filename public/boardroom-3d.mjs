// Lazy-loaded browser-native WebGL2 glTF 2.0 (.glb) boardroom renderer (#14, #15).
// Presentation-only: zero inference calls, zero business authority, zero external network requests.

const VS_SRC = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUv;
uniform mat4 uMvp;
uniform mat4 uModel;
out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vLocalNorm;
out vec2 vUv;
void main(){
 vec4 wp=uModel*vec4(aPos,1.0);
 vWorldPos=wp.xyz;
 vWorldNorm=normalize(mat3(uModel)*aNorm);
 vLocalNorm=normalize(aNorm);
 vUv=aUv;
 gl_Position=uMvp*vec4(aPos,1.0);
}`;

const FS_SRC = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vLocalNorm;
in vec2 vUv;
uniform vec3 uCamPos;
uniform vec4 uBaseColor;
uniform float uMetallic;
uniform float uRoughness;
uniform vec3 uEmissive;
uniform vec3 uHighlight;
uniform float uUseFaceTex;
uniform sampler2D uFaceTex;
out vec4 outColor;
void main(){
 vec3 N=normalize(vWorldNorm);
 vec3 V=normalize(uCamPos-vWorldPos);
 vec3 albedo=uBaseColor.rgb;
 float hlMask=1.0;
 float specScale=1.0;
 float fill=0.10;
 float key=1.0;
 float wrap=0.0;
 float amb=1.0;
 if(uUseFaceTex>2.5){
  // Portrait busts carry the photo's own studio lighting: light them softly (wrapped
  // diffuse, more ambient) so the room's lamps do not carve a second set of shadows.
  albedo=texture(uFaceTex,vUv).rgb*1.10;
  key=0.40;
  hlMask=0.45;
  specScale=0.10;
  fill=0.30;
  wrap=0.55;
  amb=1.75;
 }else if(uUseFaceTex>1.5){
  vec3 scr=texture(uFaceTex,vec2(vUv.x,1.0-vUv.y)).rgb;
  outColor=vec4(scr,1.0);
  return;
 }else if(uUseFaceTex>0.5){
  vec3 tex=texture(uFaceTex,vUv).rgb;
  float front=smoothstep(0.18,0.68,vLocalNorm.z);
  albedo=mix(albedo,tex,front*0.92);
  hlMask=1.0-front*0.92;
 }
 vec3 L1=normalize(vec3(1.8,4.6,2.8)-vWorldPos);
 vec3 L2=normalize(vec3(-3.6,2.4,2.2)-vWorldPos);
 vec3 L3=normalize(vec3(0.0,2.8,-4.5)-vWorldPos);
 float d1=max((dot(N,L1)+wrap)/(1.0+wrap),0.0);
 float d2=max((dot(N,L2)+wrap)/(1.0+wrap),0.0);
 float d3=max((dot(N,L3)+wrap)/(1.0+wrap),0.0);
 vec3 H1=normalize(L1+V);
 float specPow=mix(64.0,8.0,clamp(uRoughness,0.05,1.0));
 float spec=pow(max(dot(N,H1),0.0),specPow)*mix(0.22,0.85,uMetallic)*(1.0-uRoughness*0.6)*specScale;
 float sky=0.5+0.5*N.y;
 float fresnel=pow(1.0-max(dot(N,V),0.0),3.0);
 vec3 lit=albedo*(amb*mix(vec3(0.16,0.15,0.15),vec3(0.30,0.32,0.36),sky)+fill*max(dot(N,V),0.0)*vec3(1.0,0.96,0.90)+key*d1*vec3(0.84,0.80,0.75)+d2*vec3(0.28,0.34,0.42)+d3*vec3(0.18,0.22,0.30));
 lit+=spec*mix(vec3(1.0,0.97,0.92),albedo,uMetallic);
 lit+=uEmissive+uHighlight*(0.12+0.88*fresnel)*hlMask;
 outColor=vec4(pow(clamp(lit,0.0,1.0),vec3(0.94)),uBaseColor.a);
}`;

function mat4Identity(){
 return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
}
function mat4Mul(a,b){
 const o=new Float32Array(16);
 for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];
 return o;
}
function mat4Perspective(fov,aspect,near,far){
 const f=1/Math.tan(fov/2),nf=1/(near-far);
 return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
}
function mat4LookAt(eye,target,up){
 let zx=eye[0]-target[0],zy=eye[1]-target[1],zz=eye[2]-target[2];
 let zl=Math.hypot(zx,zy,zz)||1;zx/=zl;zy/=zl;zz/=zl;
 let xx=up[1]*zz-up[2]*zy,xy=up[2]*zx-up[0]*zz,xz=up[0]*zy-up[1]*zx;
 let xl=Math.hypot(xx,xy,xz)||1;xx/=xl;xy/=xl;xz/=xl;
 const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
 return new Float32Array([
  xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
  -(xx*eye[0]+xy*eye[1]+xz*eye[2]),-(yx*eye[0]+yy*eye[1]+yz*eye[2]),-(zx*eye[0]+zy*eye[1]+zz*eye[2]),1
 ]);
}
function mat4TranslateRotateY(pos,rotY){
 const c=Math.cos(rotY),s=Math.sin(rotY);
 return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, pos[0],pos[1],pos[2],1]);
}
function projectPoint(mvp,p,w,h){
 const x=mvp[0]*p[0]+mvp[4]*p[1]+mvp[8]*p[2]+mvp[12];
 const y=mvp[1]*p[0]+mvp[5]*p[1]+mvp[9]*p[2]+mvp[13];
 const cw=mvp[3]*p[0]+mvp[7]*p[1]+mvp[11]*p[2]+mvp[15];
 if(cw<=0.01)return null;
 return {x:(x/cw*0.5+0.5)*w,y:(1-(y/cw*0.5+0.5))*h};
}

function parseGlb(buffer){
 const view=new DataView(buffer);
 if(view.byteLength<28||view.getUint32(0,true)!==0x46546C67||view.getUint32(4,true)!==2){
  throw Error('Invalid GLB v2 header');
 }
 const jsonLen=view.getUint32(12,true);
 if(view.getUint32(16,true)!==0x4E4F534A)throw Error('Missing GLB JSON chunk');
 const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLen)));
 const binOff=20+jsonLen;
 const binLen=view.getUint32(binOff,true);
 if(view.getUint32(binOff+4,true)!==0x004E4942)throw Error('Missing GLB BIN chunk');
 const bin=new Uint8Array(buffer,binOff+8,binLen);

 const readAccessor=idx=>{
  const acc=gltf.accessors[idx];
  const bv=gltf.bufferViews[acc.bufferView];
  const start=(bv.byteOffset??0)+(acc.byteOffset??0);
  const compCount=acc.type==='VEC3'?3:acc.type==='VEC2'?2:1;
  if(acc.componentType===5126)return new Float32Array(buffer,binOff+8+start,acc.count*compCount);
  if(acc.componentType===5125)return new Uint32Array(buffer,binOff+8+start,acc.count*compCount);
  if(acc.componentType===5123)return new Uint16Array(buffer,binOff+8+start,acc.count*compCount);
  throw Error('Unsupported accessor componentType '+acc.componentType);
 };

 const parts=[];
 for(const node of gltf.nodes??[]){
  if(node.mesh===undefined)continue;
  const mesh=gltf.meshes[node.mesh];
  for(const prim of mesh.primitives){
   const mat=gltf.materials[prim.material]??{};
   const pbr=mat.pbrMetallicRoughness??{};
   let image=null;
   const texInfo=pbr.baseColorTexture;
   if(texInfo!==undefined){
    const img=gltf.images?.[gltf.textures?.[texInfo.index]?.source];
    const bv=img&&gltf.bufferViews[img.bufferView];
    if(bv&&/^image\/(png|jpeg)$/.test(img.mimeType??''))image={bytes:new Uint8Array(buffer,binOff+8+(bv.byteOffset??0),bv.byteLength),mimeType:img.mimeType};
   }
   parts.push({
    nodeName:node.name??'',
    meshName:mesh.name??'',
    pos:readAccessor(prim.attributes.POSITION),
    norm:readAccessor(prim.attributes.NORMAL),
    uv:prim.attributes.TEXCOORD_0!==undefined?readAccessor(prim.attributes.TEXCOORD_0):null,
    idx:readAccessor(prim.indices),
    baseColor:pbr.baseColorFactor??[0.7,0.7,0.7,1],
    metallic:pbr.metallicFactor??0.05,
    roughness:pbr.roughnessFactor??0.65,
    emissive:mat.emissiveFactor??[0,0,0],
    image
   });
  }
 }
 return {parts,binBytes:bin.byteLength};
}

function compileShader(gl,type,src){
 const s=gl.createShader(type);
 gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s)||'Shader compile failed');
 return s;
}

export async function mountBoardroom3d({container,canvas,statusEl,displayEl,onSelectOfficer,onFallback}){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'default'});
 if(!gl){onFallback?.('WebGL2 unavailable');return null}

 const started=performance.now();
 let disposed=false,lost=false,raf=0,drawCount=0,lastFrameMs=0;
 let state={selected:'alex',speaker:null,orgName:'No organization selected',artifactSummary:'No active artifacts',officers:[]};
 let cameraMode='boardroom',cameraTargetId=null;
 const reducedMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

 const prog=gl.createProgram();
 gl.attachShader(prog,compileShader(gl,gl.VERTEX_SHADER,VS_SRC));
 gl.attachShader(prog,compileShader(gl,gl.FRAGMENT_SHADER,FS_SRC));
 gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog)||'Program link failed');

 const loc={
  uMvp:gl.getUniformLocation(prog,'uMvp'),
  uModel:gl.getUniformLocation(prog,'uModel'),
  uCamPos:gl.getUniformLocation(prog,'uCamPos'),
  uBaseColor:gl.getUniformLocation(prog,'uBaseColor'),
  uMetallic:gl.getUniformLocation(prog,'uMetallic'),
  uRoughness:gl.getUniformLocation(prog,'uRoughness'),
  uEmissive:gl.getUniformLocation(prog,'uEmissive'),
  uHighlight:gl.getUniformLocation(prog,'uHighlight'),
  uUseFaceTex:gl.getUniformLocation(prog,'uUseFaceTex'),
  uFaceTex:gl.getUniformLocation(prog,'uFaceTex')
 };

 function uploadPart(part){
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const posBuf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,posBuf);
  gl.bufferData(gl.ARRAY_BUFFER,part.pos,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);

  const normBuf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,normBuf);
  gl.bufferData(gl.ARRAY_BUFFER,part.norm,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);

  const uvData=part.uv??new Float32Array((part.pos.length/3)*2);
  const uvBuf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER,uvData,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2,2,gl.FLOAT,false,0,0);

  const idxBuf=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,part.idx,gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {
   ...part,vao,posBuf,normBuf,uvBuf,idxBuf,
   count:part.idx.length,
   indexType:part.idx instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT
  };
 }

 function loadTexture(url){
  return new Promise((resolve,reject)=>{
   const img=new Image();
   img.onload=()=>{
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    resolve(tex);
   };
   img.onerror=()=>reject(Error('Failed to load texture '+url));
   img.src=url;
  });
 }

 async function textureFromBytes(image){
  const bitmap=await createImageBitmap(new Blob([image.bytes],{type:image.mimeType}),{imageOrientation:'none'});
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
  gl.generateMipmap(gl.TEXTURE_2D);
  bitmap.close?.();
  return tex;
 }

 const manifest=await fetch('/presentation/models/manifest.json').then(r=>{if(!r.ok)throw Error('Missing 3D manifest');return r.json()});
 const envGlb=await fetch('/'+manifest.environment.path).then(r=>{if(!r.ok)throw Error('Missing environment GLB');return r.arrayBuffer()});
 const envParts=parseGlb(envGlb).parts.map(uploadPart);

 const seatModels=await Promise.all(manifest.seats.map(async seat=>{
  const [buf,faceTex]=await Promise.all([
   fetch('/'+seat.path).then(r=>{if(!r.ok)throw Error('Missing '+seat.path);return r.arrayBuffer()}),
   loadTexture('/portraits/'+seat.officerId+'.png')
  ]);
  const parsed=parseGlb(buf);
  return {
   ...seat,
   faceTex,
   modelMat:mat4TranslateRotateY(seat.seatTransform.position,seat.seatTransform.rotationY),
   parts:await Promise.all(parsed.parts.map(async part=>{const up=uploadPart(part);if(part.image)up.tex=await textureFromBytes(part.image);return up}))
  };
 }));
 const loadedAssets=1+seatModels.length;

 const screenCanvas=document.createElement('canvas');
 screenCanvas.width=512;screenCanvas.height=256;
 const screenCtx=screenCanvas.getContext('2d');
 const screenTex=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,screenTex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 function updateScreenTexture(){
  if(!screenCtx)return;
  const g=screenCtx.createLinearGradient(0,0,512,256);
  g.addColorStop(0,'#0d192b');g.addColorStop(1,'#142842');
  screenCtx.fillStyle=g;screenCtx.fillRect(0,0,512,256);
  screenCtx.strokeStyle='#c99b49';screenCtx.lineWidth=3;screenCtx.strokeRect(10,10,492,236);
  screenCtx.fillStyle='#c99b49';screenCtx.font='bold 16px system-ui,sans-serif';
  screenCtx.fillText('C-SUITE EXECUTIVE BRIEFING',28,44);
  screenCtx.fillStyle='#f4f7fb';screenCtx.font='bold 26px system-ui,sans-serif';
  screenCtx.fillText(String(state.orgName||'No organization selected').slice(0,32),28,88);
  const selObj=state.officers.find(o=>o.id===state.selected);
  const spkObj=state.officers.find(o=>o.id===state.speaker);
  screenCtx.fillStyle='#9cc2e6';screenCtx.font='18px system-ui,sans-serif';
  screenCtx.fillText('Selected: '+(selObj?selObj.name+' · '+selObj.role:state.selected).slice(0,42),28,134);
  screenCtx.fillStyle=spkObj?'#3be0ce':'#7a90ab';
  screenCtx.fillText(spkObj?'Active speaker: '+spkObj.name:'Standby · Principal chairs the board',28,170);
  screenCtx.fillStyle='#d2deee';screenCtx.font='16px system-ui,sans-serif';
  screenCtx.fillText('Shared artifact: '+String(state.artifactSummary||'0 artifact(s)').slice(0,44),28,214);
  gl.bindTexture(gl.TEXTURE_2D,screenTex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,screenCanvas);
 }
 updateScreenTexture();

 function isSoftwareRenderer(){
  const dbg=gl.getExtension('WEBGL_debug_renderer_info');
  const name=String(dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)||'');
  return /swiftshader|swangle|llvmpipe|basic render|software/i.test(name);
 }
 const softwareRenderer=isSoftwareRenderer();

 function resize(){
  const rect=container.getBoundingClientRect();
  const cssW=Math.max(300,Math.round(rect.width||920));
  const dpr=softwareRenderer?1:Math.min(window.devicePixelRatio||1,1.5);
  const maxW=softwareRenderer?960:1600;
  const w=Math.max(300,Math.min(Math.round(cssW*dpr),maxW));
  const h=Math.round(w*(cssW<500?0.68:0.52));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;scheduleDraw()}
 }

 function activeCamera(){
  if(cameraMode==='head'){
   return {eye:[0,1.92,2.20],target:[0,1.52,-2.55],fov:Math.PI/3.3};
  }
  if(cameraMode==='focus'||cameraMode==='closeup'){
   const targetId=cameraMode==='closeup'?(cameraTargetId||state.selected):state.selected;
   const seat=seatModels.find(s=>s.officerId===targetId);
   if(seat){
    const [px,py,pz]=seat.seatTransform.position;
    const ry=seat.seatTransform.rotationY;
    const fx=Math.sin(ry),fz=Math.cos(ry);
    if(cameraMode==='closeup'){
     return {eye:[px+fx*0.95,py+1.24,pz+fz*0.95],target:[px,py+1.13,pz],fov:Math.PI/4.6};
    }
    return {eye:[px+fx*1.75+0.25,py+1.65,pz+fz*1.75+0.25],target:[px,py+1.02,pz],fov:Math.PI/3.5};
   }
  }
  return {eye:[0,3.15,6.35],target:[0,0.96,-0.45],fov:Math.PI/3.1};
 }

 let lastMvp=mat4Identity();
 function drawFrame(){
  if(disposed||lost)return;
  const t0=performance.now();
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0.06,0.09,0.14,1.0);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(prog);

  const {eye,target,fov}=activeCamera();
  const vp=mat4Mul(mat4Perspective(fov,canvas.width/canvas.height,0.1,40),mat4LookAt(eye,target,[0,1,0]));
  lastMvp=vp;
  gl.uniform3fv(loc.uCamPos,eye);

  const envModel=mat4Identity();
  gl.uniformMatrix4fv(loc.uModel,false,envModel);
  gl.uniformMatrix4fv(loc.uMvp,false,vp);
  gl.uniform1f(loc.uUseFaceTex,0.0);
  gl.uniform3fv(loc.uHighlight,[0,0,0]);
  for(const part of envParts){
   gl.uniform4fv(loc.uBaseColor,part.baseColor);
   gl.uniform1f(loc.uMetallic,part.metallic);
   gl.uniform1f(loc.uRoughness,part.roughness);
   gl.uniform3fv(loc.uEmissive,part.emissive);
   if(part.meshName==='PresentationScreenMesh'){
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,screenTex);
    gl.uniform1i(loc.uFaceTex,0);
    gl.uniform1f(loc.uUseFaceTex,2.0);
   }else{
    gl.uniform1f(loc.uUseFaceTex,0.0);
   }
   gl.bindVertexArray(part.vao);
   gl.drawElements(gl.TRIANGLES,part.count,part.indexType,0);
  }

  for(const seat of seatModels){
   const isSel=seat.officerId===state.selected;
   const isSpk=seat.officerId===state.speaker;
   const mvp=mat4Mul(vp,seat.modelMat);
   gl.uniformMatrix4fv(loc.uModel,false,seat.modelMat);
   gl.uniformMatrix4fv(loc.uMvp,false,mvp);
   for(const part of seat.parts){
    const isHead=part.meshName.startsWith('HeadMesh_');
    const isBeacon=part.meshName.startsWith('SpeakerBeaconMesh_');
    gl.uniform4fv(loc.uBaseColor,part.baseColor);
    gl.uniform1f(loc.uMetallic,part.metallic);
    gl.uniform1f(loc.uRoughness,part.roughness);
    gl.uniform3fv(loc.uEmissive,isBeacon&&isSpk?[0.10,0.85,0.75]:isBeacon&&isSel?[0.85,0.62,0.20]:part.emissive);
    gl.uniform3fv(loc.uHighlight,isSpk?[0.10,0.70,0.64]:isSel?[0.72,0.52,0.18]:[0,0,0]);
    if(part.tex){
     gl.activeTexture(gl.TEXTURE0);
     gl.bindTexture(gl.TEXTURE_2D,part.tex);
     gl.uniform1i(loc.uFaceTex,0);
     gl.uniform1f(loc.uUseFaceTex,3.0);
    }else if(isHead&&seat.faceTex){
     gl.activeTexture(gl.TEXTURE0);
     gl.bindTexture(gl.TEXTURE_2D,seat.faceTex);
     gl.uniform1i(loc.uFaceTex,0);
     gl.uniform1f(loc.uUseFaceTex,1.0);
    }else{
     gl.uniform1f(loc.uUseFaceTex,0.0);
    }
    gl.bindVertexArray(part.vao);
    gl.drawElements(gl.TRIANGLES,part.count,part.indexType,0);
   }
  }
  gl.bindVertexArray(null);
  drawCount+=1;
  lastFrameMs=performance.now()-t0;
 }

 function scheduleDraw(){
  if(disposed||lost||raf)return;
  raf=requestAnimationFrame(()=>{raf=0;drawFrame()});
 }

 const onClick=ev=>{
  if(disposed||lost)return;
  const rect=canvas.getBoundingClientRect();
  const cx=(ev.clientX-rect.left)*(canvas.width/Math.max(rect.width,1));
  const cy=(ev.clientY-rect.top)*(canvas.height/Math.max(rect.height,1));
  let best=null,bestDist=56;
  for(const seat of seatModels){
   const [px,py,pz]=seat.seatTransform.position;
   const pt=projectPoint(lastMvp,[px,py+1.05,pz],canvas.width,canvas.height);
   if(!pt)continue;
   const d=Math.hypot(pt.x-cx,pt.y-cy);
   if(d<bestDist){bestDist=d;best=seat.officerId}
  }
  if(best)onSelectOfficer?.(best);
 };
 canvas.addEventListener('click',onClick);

 const onContextLost=e=>{
  e.preventDefault();
  lost=true;
  if(raf){cancelAnimationFrame(raf);raf=0}
  onFallback?.('WebGL context lost');
 };
 canvas.addEventListener('webglcontextlost',onContextLost);
 window.addEventListener('resize',resize);

 resize();
 drawFrame();
 const startMs=performance.now()-started;

 function updateLabels(){
  const selObj=state.officers.find(o=>o.id===state.selected);
  const spkObj=state.officers.find(o=>o.id===state.speaker);
  if(displayEl){
   displayEl.textContent='Shared boardroom display · '+state.orgName+' · '+state.artifactSummary;
  }
  if(statusEl){
   statusEl.textContent='3D Boardroom (WebGL2 glTF) · Selected: '+(selObj?.name??state.selected)+(spkObj?' · Speaking: '+spkObj.name:'');
  }
 }
 updateLabels();

 return {
  setState(next){
   Object.assign(state,next);
   updateScreenTexture();
   updateLabels();
   scheduleDraw();
  },
  focusCamera(mode='boardroom',officerId=null){
   cameraMode=mode;
   cameraTargetId=officerId;
   drawFrame();
  },
  async measure(n=30){
   if(disposed||lost)return null;
   for(let i=0;i<2;i++){
    await new Promise(requestAnimationFrame);
    drawFrame();
    gl.finish();
   }
   const intervals=[],drawMs=[];
   let prev;
   for(let i=0;i<n;i++){
    const now=await new Promise(requestAnimationFrame);
    if(prev!==undefined)intervals.push(now-prev);
    prev=now;
    const t=performance.now();
    drawFrame();
    gl.finish();
    drawMs.push(performance.now()-t);
   }
   const stats=xs=>{const s=xs.slice().sort((a,b)=>a-b);return{n:s.length,p50:s[Math.ceil(.5*s.length)-1],p95:s[Math.ceil(.95*s.length)-1]}};
   return {frameIntervalMs:stats(intervals),drawMs:stats(drawMs)};
  },
  async observeIdle(frames=10){
   const before=drawCount;
   for(let i=0;i<frames;i++)await new Promise(requestAnimationFrame);
   return {before,after:drawCount};
  },
  loseContext(){
   const ext=gl.getExtension('WEBGL_lose_context');
   if(!ext)return false;
   ext.loseContext();
   return true;
  },
  getDiagnostics(){
   return {
    backend:'browser-native-webgl2-gltf',
    renderer:gl.getParameter(gl.RENDERER),
    loadedAssets,
    drawCount,
    startMs,
    lastFrameMs,
    lost,
    reducedMotion,
    glError:gl.getError()
   };
  },
  resize,
  dispose(){
   disposed=true;
   if(raf){cancelAnimationFrame(raf);raf=0}
   canvas.removeEventListener('click',onClick);
   canvas.removeEventListener('webglcontextlost',onContextLost);
   window.removeEventListener('resize',resize);
   if(!lost){
    gl.deleteTexture(screenTex);
    for(const part of envParts){
     gl.deleteVertexArray(part.vao);
     gl.deleteBuffer(part.posBuf);
     gl.deleteBuffer(part.normBuf);
     gl.deleteBuffer(part.uvBuf);
     gl.deleteBuffer(part.idxBuf);
    }
    for(const seat of seatModels){
     if(seat.faceTex)gl.deleteTexture(seat.faceTex);
     for(const part of seat.parts){
      if(part.tex)gl.deleteTexture(part.tex);
      gl.deleteVertexArray(part.vao);
      gl.deleteBuffer(part.posBuf);
      gl.deleteBuffer(part.normBuf);
      gl.deleteBuffer(part.uvBuf);
      gl.deleteBuffer(part.idxBuf);
     }
    }
    gl.deleteProgram(prog);
   }
  }
 };
}
