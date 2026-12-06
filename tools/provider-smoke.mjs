import {openRouter} from '../src/openrouter.mjs';
import {providerSmoke} from '../src/provider-smoke.mjs';
import {BoardError} from '../src/errors.mjs';
const [model,...extra]=process.argv.slice(2);
try{
 if(process.env.C_SUITE_PROVIDER_SMOKE_LIVE!=='1'||!model||extra.length)throw new BoardError('Set C_SUITE_PROVIDER_SMOKE_LIVE=1 and pass one exact :free model ID');
 const result=await providerSmoke(openRouter(process.env.OPENROUTER_API_KEY),model);
 console.log(JSON.stringify(result,null,2));
}catch(e){console.error(e instanceof BoardError?e.message:'Provider smoke failed validation; inspect local account and response eligibility');process.exitCode=1}
