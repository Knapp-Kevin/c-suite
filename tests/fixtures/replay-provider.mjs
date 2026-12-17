// Test subprocess preloader: no external network; only synthetic OpenRouter replies.
import {appendFileSync} from 'node:fs';
const log=process.env.C_SUITE_FIXTURE_LOG;
if(!log)throw Error('Missing isolated fixture log');
globalThis.fetch=async(url,init={})=>{
 if(url==='https://openrouter.ai/api/v1/models')return Response.json({data:[{id:'fixture:free',context_length:1000000,pricing:{prompt:'0',completion:'0',request:'0',image:'0'},architecture:{input_modalities:['text'],output_modalities:['text']}}]});
 if(url!=='https://openrouter.ai/api/v1/chat/completions')throw Error('External network denied by fixture');
 const request=JSON.parse(init.body);if(request.model!=='fixture:free'||request.provider?.max_price?.prompt!==0||request.provider?.allow_fallbacks!==false)throw Error('Fixture requires exact free route');
 appendFileSync(log,'call\n');
 if(JSON.stringify(request.messages).includes('PINNED_REVIEW_FIXTURE')){
  const context=JSON.parse(request.messages[1].content),records=context.retrievedKnowledge;
  if(records?.length!==1||records[0].title!=='Selected fictional source'||records[0].body!=='Fictional selected evidence'||
     records[0].revision!==1||context.knowledgeCoverage?.selection!=='explicit single document; other sources not searched')
   throw Error('Fixture did not receive exact selected source');
 }

 if(JSON.stringify(request.messages).includes('HOLD_FOR_CANCEL')){
  await new Promise((resolve,reject)=>{const abort=()=>{appendFileSync(log,'abort\n');reject(Error('Fixture aborted'))};if(init.signal.aborted)abort();else init.signal.addEventListener('abort',abort,{once:true})});
 }
 const content=request.messages[0].content.includes('"artifacts":[],"evidenceRequests":[]')
  ? JSON.stringify({answer:'Synthetic executive answer',evidenceRequests:[],artifacts:[{schemaVersion:1,type:'document',title:'Fictional operating brief',body:'Review the harbor forecast.',evidenceStatus:'hypothetical',sources:['Fictional harbor forecast']}]})
  : request.messages[0].content.includes('Active method input cards:') ? JSON.stringify({answer:'Synthetic executive answer',evidenceRequests:[]}) : 'Synthetic executive answer';
 return Response.json({model:'fixture:free',choices:[{message:{content},finish_reason:'stop'}],usage:{cost:0,prompt_tokens:100,completion_tokens:10}});
};
