import {createHash} from 'node:crypto';
import {cpSync,existsSync,lstatSync,mkdirSync,readdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const argVal=flag=>{const i=process.argv.indexOf(flag);return i>=0&&process.argv[i+1]?process.argv[i+1]:null};
const outDir=resolve(root,argVal('--out')??'local/tauri-stage');
const exeArg=argVal('--exe');
const exeSrc=exeArg?resolve(root,exeArg):null;
if(process.argv.includes('--exe')){
 if(!exeSrc||exeArg.startsWith('--')||!existsSync(exeSrc))throw Error('Missing --exe application file');
 assertNoSymlink(exeSrc);
 const entry=statSync(exeSrc);
 if(!entry.isFile()||!entry.size)throw Error('Expected a nonempty --exe application file');
}
if(existsSync(outDir)){
 assertNoSymlink(outDir);
 if(readdirSync(outDir).length)throw Error('Stage output must be empty. Choose a new --out directory.');
}

const conf=JSON.parse(readFileSync(join(root,'src-tauri/tauri.conf.json'),'utf8'));
const resources=conf.bundle?.resources??[];
if(!resources.length)throw Error('src-tauri/tauri.conf.json bundle.resources is empty');

const sha256=buf=>createHash('sha256').update(buf).digest('hex');

function assertNoSymlink(path){
 if(lstatSync(path).isSymbolicLink())throw Error('Refusing symbolic link/reparse point: '+path);
}

function walkFiles(baseDir,dir,acc){
 assertNoSymlink(dir);
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  const full=join(dir,entry.name);
  assertNoSymlink(full);
  if(entry.isDirectory())walkFiles(baseDir,full,acc);
  else if(entry.isFile()){
   const bytes=readFileSync(full);
   acc.push({
    path:relative(baseDir,full).replaceAll('\\','/'),
    bytes:bytes.length,
    sha256:sha256(bytes)
   });
  }
 }
}

mkdirSync(outDir,{recursive:true});
const stagedResources=[];
for(const rel of resources){
 const clean=rel.replace(/^\.\.\//,'');
 const srcPath=resolve(root,clean);
 if(!existsSync(srcPath))throw Error('Missing pinned bundle resource: '+clean);
 assertNoSymlink(srcPath);
 const dstPath=resolve(outDir,clean);
 mkdirSync(dirname(dstPath),{recursive:true});
 cpSync(srcPath,dstPath,{recursive:true,dereference:false});
 stagedResources.push({path:clean,isDirectory:statSync(srcPath).isDirectory()});
}

const sidecarName=process.platform==='win32'?'node.exe':'node';
const runtimeDir=join(outDir,'runtime');
mkdirSync(runtimeDir,{recursive:true});
const sidecarDst=join(runtimeDir,sidecarName);
cpSync(process.execPath,sidecarDst);
const sidecarBytes=readFileSync(sidecarDst);
const serverBytes=readFileSync(join(outDir,'src/server.mjs'));
const modelsBytes=readFileSync(join(outDir,'src/anthropic-models.json'));

let executable=null;
if(exeSrc){
 const exeName=process.platform==='win32'?'c-suite.exe':'c-suite';
 const exeDst=join(outDir,exeName);
 cpSync(exeSrc,exeDst);
 const exeBytes=readFileSync(exeDst);
 executable={path:exeName,bytes:exeBytes.length,sha256:sha256(exeBytes)};
}

const files=[];
for(const item of [...stagedResources.map(r=>r.path),'runtime',...(executable?[executable.path]:[])]){
 const full=join(outDir,item);
 assertNoSymlink(full);
 if(statSync(full).isDirectory())walkFiles(outDir,full,files);
 else{
  const bytes=readFileSync(full);
  files.push({path:item.replaceAll('\\','/'),bytes:bytes.length,sha256:sha256(bytes)});
 }
}
files.sort((a,b)=>a.path.localeCompare(b.path));

const manifest={
 schemaVersion:2,
 productId:'com.csuite.boardroom',
 nodeVersion:process.version,
 platform:process.platform,
 arch:process.arch,
 executable,
 sidecar:{
  path:'runtime/'+sidecarName,
  bytes:sidecarBytes.length,
  sha256:sha256(sidecarBytes)
 },
 pinnedFiles:{
  'src/server.mjs':{bytes:serverBytes.length,sha256:sha256(serverBytes)},
  'src/anthropic-models.json':{bytes:modelsBytes.length,sha256:sha256(modelsBytes)}
 },
 resources:stagedResources,
 files
};
writeFileSync(join(outDir,'runtime-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({schemaVersion:manifest.schemaVersion,productId:manifest.productId,fileCount:files.length,executable,sidecar:manifest.sidecar},null,2));
