/** Oyunun kendi modüllerini node içinde deneme dilinde açar: KT_DIL=en node --import ./scripts/i18n/dil-kancasi.mjs … (telefon paketindeki değişimin aynısı) */
import {registerHooks} from 'node:module';
const dil=process.env.KT_DIL??'tr',kayit=new Map([['kt-language-v1',dil]]);
globalThis.__KT_LANGUAGES__=true;
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>kayit.get(k)??null,setItem:(k,v)=>kayit.set(k,String(v)),removeItem:k=>kayit.delete(k),key:i=>[...kayit.keys()][i]??null,clear:()=>kayit.clear(),get length(){return kayit.size;}}});
registerHooks({resolve(ad,baglam,sonraki){const r=sonraki(ad,baglam);return r.url.endsWith('/lib/i18n/pilot.ts')?{...r,url:r.url.replace(/pilot\.ts$/,'pilot-worlds.ts')}:r.url.endsWith('/lib/i18n/server-text.ts')?{...r,url:r.url.replace(/server-text\.ts$/,'server-text-phone.ts')}:r;}});
