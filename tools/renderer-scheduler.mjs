// Isolated renderer scheduling boundary. State changes request one frame;
// no idle animation loop and no auto restart after renderer failure.
export function createRendererScheduler({requestFrame,cancelFrame,draw,onFailure=()=>{}}){
 let pending=null,dirty=false,geometry=false,stopped=false,draws=0,uploads=0;
 function stop(){stopped=true;dirty=false;geometry=false;if(pending!==null){cancelFrame(pending);pending=null}}
 function flush(){
  if(pending!==null){cancelFrame(pending);pending=null}
  if(stopped||!dirty)return false;
  const rebuild=geometry;dirty=false;geometry=false;
  try{draw(rebuild);draws++;if(rebuild)uploads++;return true}
  catch(e){stop();onFailure(e);return false}
 }
 function invalidate(rebuild=false){
  if(stopped)return false;
  dirty=true;geometry||=rebuild;
  if(pending===null)pending=requestFrame(()=>{pending=null;flush()});
  return true;
 }
 return Object.freeze({invalidate,flush,stop,status:()=>({draws,uploads,pending:pending!==null,stopped})});
}
