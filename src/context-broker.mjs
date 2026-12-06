import {knowledgeRefs} from './knowledge.mjs';
export const BROKER_LIMITS=Object.freeze({recordsPerTurn:12,recordsPerPacket:8,charsPerPacket:24000,recordsPerLookup:2,lookupsPerTurn:8,extraCalls:1});
const key=r=>r.kind+':'+r.sourceId+':'+r.revision;
export function createContextBroker(base,lookup,authorize){
 const used=new Map(base.records.map(r=>[key(r),r]));let lookups=0,extraCalls=0;
 const attempts=[];
 function augment(packet,query,officerId,reason){
  if(lookups>=BROKER_LIMITS.lookupsPerTurn||!query.trim())return packet;
  lookups++;
  const remainingChars=BROKER_LIMITS.charsPerPacket-packet.records.reduce((n,r)=>n+JSON.stringify(r).length,0);
  const limit=Math.min(BROKER_LIMITS.recordsPerLookup,BROKER_LIMITS.recordsPerPacket-packet.records.length);
  if(limit<=0||remainingChars<=0)return packet;
  const found=lookup(query.slice(0,8000),{exclude:knowledgeRefs(packet.records),maxRecords:limit,maxChars:remainingChars});
  const additions=[];let chars=remainingChars,newCount=0;
  const seen=new Set(packet.records.map(key));
  for(const r of found.records){
   const id=key(r),size=JSON.stringify(r).length;
   if(seen.has(id)||size>chars||additions.length>=limit||(!used.has(id)&&used.size+newCount>=BROKER_LIMITS.recordsPerTurn))continue;
   seen.add(id);if(!used.has(id))newCount++;chars-=size;additions.push(r);
  }
  const entry={officerId,reason,matched:found.matched,added:knowledgeRefs(additions),omitted:found.omitted+found.records.length-additions.length};
  attempts.push(entry);
  return {...packet,records:[...packet.records,...additions],matched:packet.matched+found.matched,omitted:packet.omitted+entry.omitted,brokerCoverage:[...(packet.brokerCoverage??[]),entry]};
 }
 return {
  task(task,principal,officerId){return task===principal?base:augment(base,task,officerId,'assignment')},
  expand(packet,requests,officerId){
   if(extraCalls>=BROKER_LIMITS.extraCalls)return null;
   const needs=requests.filter(r=>r.source==='workspace'&&r.priority==='required').map(r=>r.need);
   if(!needs.length)return null;
   const next=augment(packet,needs.join(' '),officerId,'required-evidence');
   if(next.records.length===packet.records.length)return null;
   extraCalls++;return next;
  },
  record(packet){const next=new Map(used);for(const r of packet.records)next.set(key(r),r);if(next.size>BROKER_LIMITS.recordsPerTurn)throw Error('Broker source limit exceeded');authorize([...next.values()]);for(const [id,r] of next)used.set(id,r)},
  records(){return [...used.values()]},
  receipt(){return {algorithm:'skill-broker-v1',limits:BROKER_LIMITS,lookups,extraCalls,attempts:attempts.slice(),refs:knowledgeRefs([...used.values()])}}
 };
}
