import test from 'node:test';
import assert from 'node:assert/strict';
import {validateArtifacts,parseArtifactReply} from '../src/artifacts.mjs';
const p={schemaVersion:1,type:'chart',title:'Cash',evidenceStatus:'hypothetical',sources:[],chartType:'line',unit:'USD',data:[{label:'Jan',value:0},{label:'Feb',value:null},{label:'Mar',value:-3}]};
test('chart contract preserves zero, negatives, gaps and exact rows',()=>{assert.deepEqual(validateArtifacts([p])[0].data,p.data);assert.equal(validateArtifacts([{...p,chartType:'bar'}])[0].chartType,'bar');assert.deepEqual(parseArtifactReply(JSON.stringify({answer:'Draft',artifacts:[p]})).artifacts,[p])});
test('malformed chart proposals fail closed',()=>{for(const q of [{...p,status:'approved'},{...p,evidenceStatus:'verified'},{...p,chartType:'pie'},{...p,data:[{label:'Jan',value:NaN}]},{...p,data:[{label:'Jan',value:Infinity}]},{...p,data:[{label:'Jan',value:'1'}]},{...p,data:[{label:'Jan',value:null}]},{...p,data:[{label:'Jan',value:1},{label:'Jan',value:2}]},{...p,data:[{label:'Jan',value:1,url:'https://example.com'}]},{...p,data:Array.from({length:61},(_,i)=>({label:String(i),value:i}))},{...p,unit:' '},{...p,sourceUrl:'https://example.com'}])assert.throws(()=>validateArtifacts([q]),/Invalid artifact proposal/);assert.throws(()=>parseArtifactReply('{"answer":"a","answer":"b","artifacts":[]}'));assert.throws(()=>validateArtifacts([p,p,p,p]))});
test('documents and decisions remain plain proposals',()=>{const d={schemaVersion:1,type:'decision',title:'Draft',evidenceStatus:'unverified',sources:['User context'],body:'Do not approve automatically'};assert.deepEqual(validateArtifacts([d]),[d]);assert.throws(()=>validateArtifacts([{...d,approved:true}]));assert.deepEqual(validateArtifacts([]),[])});

test('scatter uses independent finite numeric axes',()=>{
 const q={...p,chartType:'scatter',xUnit:'Hours',data:[{label:'A',x:-2,value:0},{label:'B',x:5,value:12},{label:'C',x:9,value:null}]};
 assert.deepEqual(validateArtifacts([q]),[q]);assert.deepEqual(parseArtifactReply(JSON.stringify({answer:'Draft',artifacts:[q]})).artifacts,[q]);
 for(const row of [{label:'A',x:null,value:2},{label:'A',x:Infinity,value:2},{label:'A',x:'2',value:2},{label:'A',value:2}])assert.throws(()=>validateArtifacts([{...q,data:[row]}]),/Invalid artifact proposal/);
 assert.throws(()=>validateArtifacts([{...q,xUnit:''}]),/Invalid artifact proposal/);
 assert.throws(()=>validateArtifacts([{...p,xUnit:'Hours'}]),/Invalid artifact proposal/);
});
test('pie accepts complete nonnegative parts with positive total',()=>{
 const q={...p,chartType:'pie',data:[{label:'A',value:2},{label:'B',value:0},{label:'C',value:6}]};assert.deepEqual(validateArtifacts([q]),[q]);
 for(const data of [[{label:'A',value:0}],[{label:'A',value:-1},{label:'B',value:4}],[{label:'A',value:null},{label:'B',value:4}],Array.from({length:13},(_,i)=>({label:String(i),value:1}))])assert.throws(()=>validateArtifacts([{...q,data}]),/Invalid artifact proposal/);
 assert.deepEqual(validateArtifacts([{...q,data:[{label:'Only',value:1}]}])[0].data,[{label:'Only',value:1}]);
});

test('stacked composition and integer waterfall validate complete inputs',()=>{
 const s={...p,chartType:'stacked',series:['Sales','Other'],data:[{label:'Q1',values:[1,2]},{label:'Q2',values:[0,4]}]};
 assert.deepEqual(validateArtifacts([s]),[s]);
 for(const q of [{...s,series:['Same','Same']},{...s,data:[{label:'A',values:[1]}]},{...s,data:[{label:'A',values:[1,-1]}]},{...s,data:[{label:'A',values:[1,null]}]},{...s,data:[{label:'A',values:[1,2],url:'x'}]}])assert.throws(()=>validateArtifacts([q]),/Invalid artifact proposal/);
 const w={...p,chartType:'waterfall',unit:'cents',data:[{label:'Opening',value:100},{label:'Cost',value:-130},{label:'Revenue',value:50}]};
 assert.deepEqual(validateArtifacts([w]),[w]);
 for(const data of [[{label:'A',value:1}],[{label:'A',value:1},{label:'B',value:null}],[{label:'A',value:1},{label:'B',value:.5}],[{label:'A',value:1e15},{label:'B',value:1}],[{label:'A',value:1},{label:'Closing total',value:1}]])assert.throws(()=>validateArtifacts([{...w,data}]),/Invalid artifact proposal/);
});

test('all six chart templates reject incompatible data and preserve literal labels',()=>{
 const label='<script>not executable</script>',base={...p,title:label,sources:['https://example.invalid/not-fetched']};
 for(const chartType of ['line','bar','scatter','pie','stacked','waterfall']){
  const q={...base,chartType,data:[{label,value:0},{label:'Other',value:1}],...(chartType==='scatter'?{xUnit:'hours',data:[{label,x:0,value:0},{label:'Other',x:1,value:1}]}:chartType==='stacked'?{series:['A','B'],data:[{label,values:[0,0]}]}:{})};
  assert.deepEqual(parseArtifactReply(JSON.stringify({answer:'Draft',artifacts:[q]})).artifacts,[q]);
  for(const key of ['url','expression','script','html','total'])assert.throws(()=>validateArtifacts([{...q,[key]:'https://example.invalid'}]),/Invalid artifact proposal/);
  assert.throws(()=>validateArtifacts([{...q,unit:'x'.repeat(41)}]),/Invalid artifact proposal/);
 }
});
