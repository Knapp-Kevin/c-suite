import {BoardError} from './errors.mjs';
import {admitted,exactModel,validUsage} from './qualification-provider.mjs';
import {ARTIFACT_CONTRACT,parseArtifactReply} from './artifacts.mjs';
// Exactly one synthetic, text-only completion; no workspace, skills or user data.
export async function providerSmoke(adapter,model,provider='openrouter'){
 if(!exactModel(provider,model))throw new BoardError('Exact free model ID required for OpenRouter or an exact local model for GG-CORE');
 const matches=(await adapter.models()).filter(m=>m?.id===model);
 const supportsText=values=>Array.isArray(values)&&values.includes('text');
 if(matches.length!==1||!admitted(provider,matches[0])||!supportsText(matches[0].architecture?.input_modalities)||!supportsText(matches[0].architecture?.output_modalities))throw new BoardError('Exact zero-price text model unavailable',409);
 const started=performance.now(),result=await adapter.complete({model,freeOnly:true,maxTokens:400,messages:[{role:'system',content:ARTIFACT_CONTRACT},{role:'user',content:'Fictional smoke test only. Produce one hypothetical bar chart in units: label A value 2, label B value 3. No other artifacts.'}]});
 if(result.model!==model||(provider==='openrouter'&&result.finishReason!=='stop')||!validUsage(provider,result))throw new BoardError('Smoke receipt model, completion or cost mismatch',502);
 const parsed=parseArtifactReply(result.text),a=parsed.artifacts[0];
 if(parsed.artifacts.length!==1||a.type!=='chart'||a.chartType!=='bar'||a.evidenceStatus!=='hypothetical'||a.unit!=='units'||JSON.stringify(a.data)!==JSON.stringify([{label:'A',value:2},{label:'B',value:3}]))throw new BoardError('Smoke artifact did not preserve supplied hypothetical data',502);
 const token=v=>Number.isSafeInteger(v)&&v>=0?v:null;
 return {schemaVersion:1,requestedModel:model,actualModel:result.model,finishReason:result.finishReason,provider,reportedCost:provider==='ggcore'?null:0,inputTokens:token(result.usage?.prompt_tokens),outputTokens:token(result.usage?.completion_tokens),completionCalls:1,artifactContract:'PASS',elapsedMs:Math.round(performance.now()-started),recordedAt:new Date().toISOString()};
}
