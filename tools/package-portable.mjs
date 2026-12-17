// Build a source ZIP from an explicit committed Git object, never working files.
// Windows requires a separately installed supported Node runtime. No installer.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,linkSync,mkdtempSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const sha=/^[a-f0-9]{40}$/;
const git=(cwd,args)=>execFileSync('git',args,{cwd,maxBuffer:32*1024*1024});
export function buildPortable({cwd,commit,out}){
 if(!sha.test(commit??''))throw Error('Provide a full 40-character Git commit SHA');
 const resolved=git(cwd,['rev-parse','--verify',commit+'^{commit}']).toString().trim();
 if(resolved!==commit)throw Error('Expected exact commit object');
 const tree=git(cwd,['rev-parse',commit+'^{tree}']).toString().trim();
 const entries=git(cwd,['ls-tree','-rz',commit]).toString().split('\0').filter(Boolean);
 for(const entry of entries){
  const tab=entry.indexOf('\t'),mode=entry.slice(0,6),path=entry.slice(tab+1);
  if(!['100644','100755'].includes(mode)||/(^|\/)(local|node_modules|\.git)(\/|$)/i.test(path)||
     /(^|\/)\.env(?:\.|$)/i.test(path)&&path!=='.env.example'||/\.(?:sqlite(?:-[a-z]+)?|db(?:-[a-z]+)?|pem|key|p12|pfx)$/i.test(path))throw Error('Refusing potentially private or unsupported tracked entry: '+path);
 }
 const dir=resolve(out);if(!statSync(dir).isDirectory())throw Error('Output must be an existing directory');
 const base='C-Suite-'+commit.slice(0,12),archive=join(dir,base+'.zip'),receipt=join(dir,base+'.json');
 if(existsSync(archive)||existsSync(receipt))throw Error('Package output already exists');
 const temp=mkdtempSync(join(dir,'.csuite-package-'));let linked=false;
 try{
  const tmpZip=join(temp,'source.zip'),tmpReceipt=join(temp,'receipt.json');
  git(cwd,['archive','--format=zip','--prefix=C-Suite/','--output='+tmpZip,commit]);
  const bytes=readFileSync(tmpZip),result={schemaVersion:1,disposition:'portable-source-candidate',commit,tree,archive:base+'.zip',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),runtime:'Node.js >=22.13 installed separately'};
  writeFileSync(tmpReceipt,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  linkSync(tmpZip,archive);linked=true;linkSync(tmpReceipt,receipt);
  return result;
 }catch(e){if(linked)rmSync(archive);throw e}finally{rmSync(temp,{recursive:true,force:true})}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==4)throw Error('Usage: node tools/package-portable.mjs FULL_COMMIT_SHA EXISTING_OUTPUT_DIRECTORY');
 console.log(JSON.stringify(buildPortable({cwd:fileURLToPath(new URL('../',import.meta.url)),commit:process.argv[2],out:process.argv[3]}),null,2));
}
