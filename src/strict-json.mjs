// Reject duplicate member names (including escaped equivalents) and deeply nested input.
/** @param {string} text @returns {unknown} */
export function strictJson(text) {
 let i=0;
 const ws=()=>{while(/[\x20\t\r\n]/.test(text[i]??'!'))i++};
 /** @returns {string} */
 function quoted(){const start=i++;while(i<text.length){const ch=text[i++];if(ch==='"')return JSON.parse(text.slice(start,i));if(ch==='\\')i++}throw Error('Unterminated string')}
 /** @param {number} depth @returns {void} */
 function value(depth){if(depth>64)throw Error('JSON nesting limit');ws();const ch=text[i];
  if(ch==='{'){i++;ws();const seen=new Set();if(text[i]==='}'){i++;return}for(;;){ws();if(text[i]!=='"')throw Error('Expected JSON member');const key=quoted();if(seen.has(key))throw Error('Duplicate JSON member');seen.add(key);ws();if(text[i++]!==':')throw Error('Expected colon');value(depth+1);ws();const next=text[i++];if(next==='}')return;if(next!==',')throw Error('Expected comma')}}
  if(ch==='['){i++;ws();if(text[i]===']'){i++;return}for(;;){value(depth+1);ws();const next=text[i++];if(next===']')return;if(next!==',')throw Error('Expected comma')}}
  if(ch==='"'){quoted();return}const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(i));if(!m)throw Error('Invalid JSON value');i+=m[0].length;
 }
 value(0);ws();if(i!==text.length)throw Error('Trailing JSON');return JSON.parse(text);
}
