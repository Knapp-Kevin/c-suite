import {BoardError} from './errors.mjs';
const validId=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
export function submissionId(v){if(!validId(v))throw new BoardError('Invalid submission ID');return v}
// Process-local, bounded, read-only replay. No inference, no database writes.
export function meetingReplay({clock=Date.now,ttl=900000,maxTurns=8,maxBytes=4000000}={}){
 const entries=new Map();
 const key=(scope,id)=>JSON.stringify([scope.id,scope.revision,submissionId(id)]);
 function prune(){for(const [k,v] of entries)if(v.terminal&&clock()-v.at>=ttl)entries.delete(k)}
 return {
  begin(scope,id){prune();const k=key(scope,id);if(entries.has(k))throw new BoardError('Submission already attempted; recover instead',409);
   while(entries.size>=maxTurns){const old=[...entries].find(([,v])=>v.terminal);if(!old)throw new BoardError('Replay capacity busy',409);entries.delete(old[0])}
   const entry={at:clock(),terminal:false,overflow:false,bytes:0,lines:[]};entries.set(k,entry);
   return event=>{
    if(entry.terminal)return;
    if(!entry.overflow){const line=JSON.stringify(event),size=Buffer.byteLength(line)+1;if(entry.lines.length>=32||entry.bytes+size>maxBytes){entry.overflow=true;entry.lines=[];entry.bytes=0}else{entry.lines.push(line);entry.bytes+=size}}
    if(['turn.completed','turn.failed','turn.cancelled'].includes(event.type)){entry.terminal=true;entry.at=clock()}
   };
  },
  get(scope,id){prune();const entry=entries.get(key(scope,id));if(!entry)return null;if(!entry.terminal)return {status:'active'};if(entry.overflow)return {status:'unavailable'};return {status:'replay',events:entry.lines.map(JSON.parse)}},
  clear(){entries.clear()}
 };
}
