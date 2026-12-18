import {createHash} from 'node:crypto';
import {cpSync,existsSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const idx=process.argv.indexOf('--out');
const outDir=resolve(root,idx>=0&&process.argv[idx+1]?process.argv[idx+1]:'local/tauri-stage');

const conf=JSON.parse(readFileSync(join(root,'src-tauri/tauri.conf.json'),'utf8'));
const resources=conf.bundle?.resources??[];
if(!resources.length)throw Error('src-tauri/tauri.conf.json bundle.resources is empty');

const sha256=buf=>createHash('sha256').update(buf).digest('hex');

mkdirSync(outDir,{recursive:true});
const stagedResources=[];
for(const rel of resources){
 const clean=rel.replace(/^\.\.\//,'');
 const srcPath=resolve(root,clean);
 if(!existsSync(srcPath))throw Error('Missing pinned bundle resource: '+clean);
 const dstPath=resolve(outDir,clean);
 mkdirSync(dirname(dstPath),{recursive:true});
 cpSync(srcPath,dstPath,{recursive:true});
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

const manifest={
 schemaVersion:1,
 nodeVersion:process.version,
 platform:process.platform,
 arch:process.arch,
 sidecar:{
  path:'runtime/'+sidecarName,
  bytes:sidecarBytes.length,
  sha256:sha256(sidecarBytes)
 },
 pinnedFiles:{
  'src/server.mjs':{bytes:serverBytes.length,sha256:sha256(serverBytes)},
  'src/anthropic-models.json':{bytes:modelsBytes.length,sha256:sha256(modelsBytes)}
 },
 resources:stagedResources
};
writeFileSync(join(outDir,'runtime-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));
