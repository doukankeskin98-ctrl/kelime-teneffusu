import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

export const FLAGS=['--no-warnings','--experimental-strip-types','--experimental-transform-types'];
export const run=(args:string[],env:Record<string,string>={})=>{const r=spawnSync(process.execPath,args,{encoding:'utf8',env:{...process.env,NODE_TEST_CONTEXT:'',...env},maxBuffer:5e7});return {code:r.status,text:r.stdout+r.stderr};};
/** Opens the game's own modules in another language, the way the phone build does. The code logs one line of JSON. */
export const inside=(language:string,code:string)=>{
 const r=run([...FLAGS,'--import','./scripts/i18n/dil-kancasi.mjs','--input-type=module-typescript','-e',code],{KT_DIL:language});
 assert.equal(r.code,0,r.text);return JSON.parse(r.text.trim().split('\n').at(-1)!);
};
