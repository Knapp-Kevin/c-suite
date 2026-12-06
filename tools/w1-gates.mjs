import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function offlineEnv(source,node=process.execPath){
 const env={};for(const [key,value] of Object.entries(source))if(['PATH','HOME','USERPROFILE','SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','TEMP','TMP','TMPDIR','APPDATA','LOCALAPPDATA','LANG','LC_ALL','C_SUITE_TSC_JS','C_SUITE_PYTHON','C_SUITE_CHROMIUM'].includes(key.toUpperCase()))env[key]=value;
 return {...env,OPENROUTER_API_KEY:'',OPENAI_API_KEY:'',ANTHROPIC_API_KEY:'',ALLOW_PAID_MODELS:'0',C_SUITE_NODE:node};
}
// The pinned README Architect profile CLI always exits 1 for a completed audit.
// Only its explicit, internally consistent HOLD receipt maps to BLOCKED.
function profileHold(result){
 if(result.status!==1)return false;
 try{
  const r=JSON.parse(result.stdout.toString('utf8'));
  return r?.profile==='gold'&&r.failed===0&&r.quality_status==='HOLD'&&r.completion_permitted===false&&r.editorial_acceptance_status==='HOLD'&&r.technical_delivery_status==='NOT_RUN'&&Array.isArray(r.checks)&&r.checks.length>0&&r.checks.every(c=>c&&typeof c.key==='string'&&c.key.trim()&&['PASS','HOLD'].includes(c.status)&&typeof c.note==='string')&&r.checks.some(c=>c.status==='HOLD');
 }catch{return false}
}
export function classify(result,{optional=false,blockedExit=false,readmeProfile=false}={}){
 if(result.error)return optional&&result.error.code==='ENOENT'?'BLOCKED':'FAIL';
 if(result.signal||result.status===null)return 'FAIL';
 if(readmeProfile)return profileHold(result)?'BLOCKED':'FAIL';
 return result.status===0?'PASS':blockedExit&&result.status===77?'BLOCKED':'FAIL';
}
export function executeGate(command,args,options={}){
 const {cwd,env,timeout=180000,...policy}=options,started=Date.now();
 const result=spawnSync(command,args,{cwd,env,timeout,maxBuffer:16*1024*1024,windowsHide:true});
 const stdout=result.stdout??Buffer.alloc(0),stderr=result.stderr??Buffer.alloc(0);
 return {stdout,stderr,receipt:{status:classify(result,policy),exitCode:result.status,signal:result.signal??null,errorCode:result.error?.code??null,elapsedMs:Date.now()-started,stdoutSha256:digest(stdout),stderrSha256:digest(stderr)}};
}
export function disposition(gates){return gates.some(g=>g.status==='FAIL')?'FAIL':gates.some(g=>g.status!=='PASS')?'BLOCKED':'PASS'}
