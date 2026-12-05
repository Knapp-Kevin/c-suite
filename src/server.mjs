import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {loadLibrary} from './library.mjs';
import {BoardError,isFree,knownPrice,textModel,runMeeting} from './meeting.mjs';
import {openRouter} from './openrouter.mjs';
import {strictJson} from './strict-json.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),port=Number(process.env.PORT??4173);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port');
const host='127.0.0.1:'+port,origin='http://'+host,allowPaid=process.env.ALLOW_PAID_MODELS==='1';
const library=await loadLibrary(root),router=()=>openRouter(process.env.OPENROUTER_API_KEY);
const assets=new Map([['/',['public/index.html','text/html']],['/app.js',['public/app.js','text/javascript']],['/style.css',['public/style.css','text/css']]]);
for(const id of library.agents.keys())assets.set('/portraits/'+id+'.png',['public/portraits/'+id+'.png','image/png']);
const json=(r,s,b)=>{r.writeHead(s,{'Content-Type':'application/json; charset=utf-8'});r.end(JSON.stringify(b))};
let busy=false;
async function body(req){let size=0,chunks=[];for await(const c of req){size+=c.length;if(size>400000)throw new BoardError('Request too large',413);chunks.push(c)}try{return strictJson(Buffer.concat(chunks).toString())}catch{throw new BoardError('Invalid JSON')}}
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 if(req.headers.host!==host)return json(res,403,{error:'Local host only'});
 const path=(req.url??'').split('?')[0];
 try{
  if(req.method==='GET'&&assets.has(path)){const [p,m]=assets.get(path);let b;try{b=await readFile(resolve(root,p))}catch{return json(res,404,{error:'Not found'})}res.writeHead(200,{'Content-Type':m});return res.end(b)}
  if(req.method==='GET'&&path==='/api/config')return json(res,200,{allowPaid,hasKey:!!process.env.OPENROUTER_API_KEY,agents:[...library.agents.values()].map(a=>({id:a.id,name:a.name,role:a.role,tagline:a.tagline,version:a.version,skills:a.skills.map(s=>({id:s.id,version:s.version,sourceTree:s.sourceTree,preferenceOptions:s.preferenceOptions})),crossoverSkills:a.crossoverSkills.map(s=>({id:s.id,version:s.version,sourceTree:s.sourceTree,preferenceOptions:s.preferenceOptions,reason:s.crossoverReason,capabilities:s.capabilities}))}))});
  if(req.method==='GET'&&path==='/api/models'){const models=await router().models();return json(res,200,{models:models.filter(m=>textModel(m)&&knownPrice(m)&&(allowPaid||isFree(m))).map(m=>({id:m.id,context_length:m.context_length,pricing:m.pricing,free:isFree(m)}))})}
  if(req.method==='POST'&&path==='/api/meeting'){
   if(req.headers.origin!==origin||req.headers['x-boardroom-request']!=='1'||!(req.headers['content-type']??'').startsWith('application/json'))return json(res,403,{error:'Same-origin JSON required'});
   if(busy)return json(res,409,{error:'Meeting already in progress'});
   busy=true;try{const input=await body(req),provider=router();return json(res,200,await runMeeting(input,{library,models:await provider.models(),complete:provider.complete,allowPaid}))}finally{busy=false}
  }
  return json(res,404,{error:'Not found'});
 }catch(e){return json(res,e instanceof BoardError?e.status:500,{error:e instanceof BoardError?e.message:'Local server error'})}
});
server.requestTimeout=30000;server.headersTimeout=15000;
server.listen(port,'127.0.0.1',()=>console.log('C-Suite boardroom: '+origin));
