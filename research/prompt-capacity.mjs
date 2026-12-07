// Research-only necessary byte bound for the pinned structured-generation path.
// The lower bound excludes policy, wrappers, context, user input and template markup.
// No token estimate, production admission, or model execution.
export function lowerBound(inventory, officer, methods) {
 const size=(map,key)=>{
  if(!map||!Object.hasOwn(map,key)||!Number.isSafeInteger(map[key])||map[key]<1)throw Error('Missing or invalid source size');
  return map[key];
 };
 if(!inventory||inventory.schemaVersion!==1||typeof officer!=='string'||!Array.isArray(methods)||!methods.length||methods.some(x=>typeof x!=='string')||new Set(methods).size!==methods.length||!Number.isSafeInteger(inventory.structuredPromptByteLimit)||inventory.structuredPromptByteLimit<1)throw Error('Invalid capacity inventory or method list');
 const bytes=methods.reduce((n,id)=>n+size(inventory.methodBytes,id),size(inventory.personaBytes,officer));
 if(!Number.isSafeInteger(bytes))throw Error('Capacity sum overflow');
 return {officer,bytes,limit:inventory.structuredPromptByteLimit,remainingUpperBound:inventory.structuredPromptByteLimit-bytes,status:bytes>inventory.structuredPromptByteLimit?'BYTE_LIMIT_EXCEEDED':'TOKENIZER_AND_COMPLETE_PROMPT_REQUIRED'};
}
export function fullCoreBounds(inventory){
 if(!inventory?.coreMethods||Object.keys(inventory.coreMethods).length!==9||Object.keys(inventory.personaBytes??{}).length!==9)throw Error('Incomplete officer inventory');
 return Object.entries(inventory.coreMethods).map(([id,methods])=>lowerBound(inventory,id,methods));
}
