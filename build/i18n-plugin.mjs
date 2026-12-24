import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {translateModule} from './i18n-transform.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),catalogue=root+'lib/i18n/catalogue.json';
/** Phone build only: makes the sentences of the game translatable and brings in the trial worlds. */
export function translations(){
 let known=new Set();const read=()=>{known=new Set(Object.keys(JSON.parse(readFileSync(catalogue,'utf8'))));};
 return {
  name:'kt-translations',enforce:'pre',buildStart:read,
  async resolveId(source,importer){
   const swap=importer&&/(?:^|\/)(pilot|server-text)(?:\.ts)?$/.exec(source)?.[1];if(!swap)return null;
   const found=await this.resolve(source,importer,{skipSelf:true});
   return found?.id===root+`lib/i18n/${swap}.ts`?root+`lib/i18n/${{pilot:'pilot-worlds','server-text':'server-text-phone'}[swap]}.ts`:null;
  },
  transform(code,id){
   const file=id.split('?')[0];
   if(!/\.tsx?$/.test(file)||!file.startsWith(root)||file.includes('/node_modules/')||file.startsWith(root+'lib/i18n/'))return null;
   if(!known.size)read();
   const out=translateModule(code,file,message=>known.has(message));
   return out===null?null:{code:out,map:null};
  }
 };
}
