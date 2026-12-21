// Deterministic task-local retrieval. Ranking is a heuristic, not evidence verification.
const STOP=new Set('a an and are as at be by can could do for from how i in is it me of on or our please should that the their this to us was we what when where which who will with would you your'.split(' '));
/** @param {unknown} s */
const words=s=>new Set(String(s).normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(w=>w.length>=2&&!STOP.has(w))??[]);
// Secondary vocabulary for explicitly unresolved evidence. A gap cannot initiate
// retrieval by itself or displace a literal match. Never expand from document text.
const gapTopics=[
 [/\b(discovery|sales|deal|prospect)\b/,/\b(buyer|purchasing|purchase process)\b/],
 [/\b(experiment\w*|causal\w*|caused|causation|randomized)\b/,/\b(counterfactual|randomi[sz]ation|exposure denominator)\b/],
 [/\b(connector|mcp|permissions)\b/,/\b(host enforcement|tool implementation|host permissions)\b/],
 [/\b(benchmark\w*|throughput|latency)\b/,/\b(workload coverage|cold[ -]start|warm measurements)\b/],
 [/\b(supersession|superseded|revisit)\b/,/\b(review (occurred|completion|outcome|date)|implementation status|follow[ -]up review)\b/],
 [/\b(cash|balances?|financial)\b/,/\b(transfer(s| classification)?|cash flows?|fund movements?)\b/],
 [/\b(qualification|controls?|audit)\b/,/\b(retest|remediation|independent review)\b/]
];
/** @template {import("../types/contracts.js").KnowledgeRecord} T @param {readonly T[]} rows @param {string} query @param {import("../types/contracts.js").KnowledgeOptions} [options] @returns {import("../types/contracts.js").KnowledgePacket<T>} */
export function selectKnowledge(rows,query,{exclude=[],maxRecords=4,maxChars=12000}={}){
 const excluded=new Set(exclude.map(r=>r.kind+':'+r.sourceId+':'+r.revision));
 const terms=[...words(query)].slice(0,64);
 const question=terms.join(' ');
 const topics=gapTopics.filter(([trigger])=>trigger.test(question)).map(([,topic])=>topic);
 const candidates=rows.filter(row=>!excluded.has(row.kind+':'+row.sourceId+':'+row.revision)).map(row=>{
  const title=words(row.title),body=words(row.body);
  const score=terms.reduce((n,w)=>n+(title.has(w)?4:0)+(body.has(w)?1:0),0);
  const text=(row.title+' '+row.body).normalize('NFKC').toLowerCase();
  const gap=!score&&row.kind==='document'&&topics.length>0&&
   /\b(gaps?|unknown|missing|absent|unverified|unavailable|unconfirmed|not supplied|not provided|no evidence|no agreed|no remediation)\b/.test(text)&&
   topics.some(topic=>topic.test(text));
  return {row,score,gap};
 });
 const anchored=candidates.some(x=>x.score>0&&JSON.stringify(x.row).length<=maxChars);
 const ranked=candidates.filter(x=>x.score>0||anchored&&x.gap).sort((a,b)=>b.score-a.score||(a.row.sourceId<b.row.sourceId?-1:a.row.sourceId>b.row.sourceId?1:0));
 const records=[];let chars=0,omitted=0;
 for(const {row} of ranked){
  const size=JSON.stringify(row).length;
  if(records.length>=maxRecords||chars+size>maxChars){omitted++;continue}
  records.push(row);chars+=size;
 }
 return {algorithm:'lexical-v1',records,matched:ranked.length,omitted};
}
/** @param {readonly import("../types/contracts.js").SourceRef[]} records @returns {import("../types/contracts.js").SourceRef[]} */
export function knowledgeRefs(records){return records.map(({kind,sourceId,revision})=>({kind,sourceId,revision}))}
