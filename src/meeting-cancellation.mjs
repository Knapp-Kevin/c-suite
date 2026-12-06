import {BoardError} from './errors.mjs';
export function assertActive(signal){
 if(signal?.aborted)throw new BoardError('Meeting cancelled before local commit',409);
}
export function providerSignal(signal){
 assertActive(signal);
 const timeout=AbortSignal.timeout(60000);
 return signal?AbortSignal.any([signal,timeout]):timeout;
}
export function meetingCancellation(response,turnId){
 const controller=new AbortController(),signal=controller.signal;
 response.once('close',()=>{if(!response.writableFinished)controller.abort()});
 return {turnId,signal,cancel(){const first=!signal.aborted;controller.abort();return first}};
}
