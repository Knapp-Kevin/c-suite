import {createServer,request} from 'node:http';
import {spawn} from 'node:child_process';
const child=spawn(process.execPath,['src/server.mjs'],{stdio:'inherit',env:{...process.env,PORT:'4173',OPENROUTER_API_KEY:'',OPENAI_API_KEY:'',ANTHROPIC_API_KEY:'',ALLOW_PAID_MODELS:'0',C_SUITE_DB_PATH:'local/preview-fixture.sqlite'}});
const proxy=createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:4173'){res.writeHead(403);res.end('Preview host rejected');return;}
 if(req.url==='/portraits/alex.png'){res.writeHead(404,{'Content-Type':'text/plain'});res.end('Synthetic missing portrait');return;}
 const upstream=request({host:'127.0.0.1',port:4173,method:req.method,path:req.url,headers:req.headers},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});
 upstream.on('error',()=>{res.writeHead(503);res.end('Preview upstream unavailable');});req.pipe(upstream);res.on('close',()=>upstream.destroy());
});
proxy.listen(3000,'127.0.0.1',()=>console.log('Disposable preview forwarder ready at 3000; unchanged Host/Origin'));
function stop(){proxy.close();child.kill('SIGTERM');setTimeout(()=>process.exit(),250).unref();}
process.on('SIGTERM',stop);process.on('SIGINT',stop);child.on('exit',()=>{proxy.close();process.exit();});
