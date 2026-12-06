import {randomUUID} from 'node:crypto';
// Only host-generated progress metadata; no prompts, private reasoning or partial answer text.
export function meetingEvents(meetingId,send,turnId=randomUUID()){
 let sequence=0,terminal=false;
 return (type,payload={})=>{
  if(terminal)throw Error('Meeting event after terminal');
  if(sequence===0&&type!=='turn.started')throw Error('Meeting must start first');
  if(sequence>0&&type==='turn.started')throw Error('Meeting already started');
  if(!['turn.started','officer.started','officer.returned','officer.failed','turn.completed','turn.failed','turn.cancelled'].includes(type))throw Error('Invalid meeting event');
  terminal=['turn.completed','turn.failed','turn.cancelled'].includes(type);
  const event={schemaVersion:1,meetingId,turnId,sequence:++sequence,eventId:turnId+':'+sequence,type,payload};send(event);return event;
 };
}
