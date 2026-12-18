import {execFileSync} from 'node:child_process';
import {mkdirSync,lstatSync,writeFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {platform,release,arch} from 'node:os';
import {executeGate,offlineEnv,disposition} from './w1-gates.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),require=createRequire(import.meta.url),env=offlineEnv(process.env);
const git=args=>execFileSync('git',args,{cwd:root,env,encoding:'utf8'}).trim();
try{
 if(process.argv.length!==2)throw Error('Usage: npm run qualify:w1 (offline only)');
 const sha=git(['rev-parse','HEAD']),clean=()=>!git(['status','--porcelain','--untracked-files=all']);if(!clean())throw Error('Qualification requires a clean committed checkout');
 const local=join(root,'local');mkdirSync(local,{recursive:true,mode:0o700});if(lstatSync(local).isSymbolicLink()||!lstatSync(local).isDirectory())throw Error('local/ must be a real directory');
 const dir=join(local,'w1-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+sha.slice(0,12));mkdirSync(dir,{mode:0o700});
 const gates=[];const blocked=(id,reason)=>gates.push({id,status:'BLOCKED',reason});
 const run=(id,command,args,policy={})=>{const r=executeGate(command,args,{cwd:root,env,...policy});writeFileSync(join(dir,id+'.stdout.log'),r.stdout,{flag:'wx',mode:0o600});writeFileSync(join(dir,id+'.stderr.log'),r.stderr,{flag:'wx',mode:0o600});gates.push({id,...r.receipt});console.log(id+': '+r.receipt.status);return r.receipt.status};
 let compiler=env.C_SUITE_TSC_JS;try{compiler??=require.resolve('typescript/bin/tsc')}catch{}
 if(compiler&&existsSync(compiler))run('types',process.execPath,['tools/check-types.mjs']);else blocked('types','Install pinned TypeScript 5.8.3 or set C_SUITE_TSC_JS');
 const syntax=run('syntax',process.execPath,['--check','public/app.js']);
 const native=syntax==='PASS'?run('native',process.execPath,['--test','tests/**/*.test.mjs']):(blocked('native','Syntax gate failed'),'BLOCKED');
 const python=env.C_SUITE_PYTHON??(platform()==='win32'?'python':'python3'),readmeSkill='skills/maintenance/repository-readme-architect/1.0.0/scripts/';
 run('readme-local',python,['-B',readmeSkill+'check_readme.py','--root','.','--readme','README.md'],{optional:true});
 run('readme-profile',python,['-B',readmeSkill+'profile_acceptance.py','--root','.','--readme','README.md','--contract','docs/readme-profile.json','--profile','gold'],{optional:true,readmeProfile:true});
 if(native==='PASS')run('browser',python,['tools/qualify-browser.py'],{optional:true,blockedExit:true,timeout:120000});else blocked('browser','Native suite did not pass');
 if(gates.find(g=>g.id==='browser')?.status==='PASS')run('synthetic-browser',python,['-B','tools/qualify-synthetic.py'],{timeout:120000});
 else blocked('synthetic-browser','Offline browser prerequisite did not pass');
 if(gates.find(g=>g.id==='browser')?.status==='PASS')run('first-use',python,['-B','tools/qualify-first-use.py','--out',join(dir,'first-use')],{timeout:120000});
 else blocked('first-use','Offline browser prerequisite did not pass');
 blocked('readme-reader','Actual render, independent reader first success and Gold acceptance required');
 blocked('live-provider','Separate explicitly authorized free-only smoke and account evidence required');
 blocked('decision-quality','Independent live executive work-product review required');
 blocked('privacy-release','Review actual deployment, provider terms and local data handling');
 blocked('principal-release','Explicit principal release disposition required');
 if(!clean()||git(['rev-parse','HEAD'])!==sha)gates.push({id:'source-integrity',status:'FAIL',reason:'Checkout changed during run'});
 else gates.push({id:'source-integrity',status:'PASS'});
 const result={schemaVersion:1,sourceCommit:sha,node:process.version,os:{platform:platform(),release:release(),arch:arch()},recordedAt:new Date().toISOString(),scope:'offline W1 qualification; no live calls or release authorization',gates,disposition:disposition(gates)};
 writeFileSync(join(dir,'receipt.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});console.log(JSON.stringify({directory:dir,disposition:result.disposition,gates:gates.map(({id,status})=>({id,status}))},null,2));process.exitCode=result.disposition==='FAIL'?1:result.disposition==='BLOCKED'?2:0;
}catch(e){console.error(e.message);process.exitCode=1}
