import {it} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {LANGUAGES} from '../lib/i18n/language.ts';
const script=readFileSync('mobile/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)![1]!;
function boot(reduced=true,saved:Record<string,string>={}){
 type Boot={status:{textContent:string};retry:{hidden:boolean;onclick?:()=>void};cloneNode:()=>Boot;remove:()=>void;classList:{add:()=>void;remove:()=>void};addEventListener:(type:string,fn:()=>void)=>void;querySelector:(s:string)=>Boot['status']|Boot['retry']};
 let current:Boot|null;const handlers:Record<string,(event?:unknown)=>void>={},timers:(()=>void)[]=[];
 const make=():Boot=>{
  const status={textContent:''},retry={hidden:true,onclick:undefined};
  return {status,retry,cloneNode:make,remove(){current=null;},classList:{add(){},remove(){}},addEventListener(type,fn){handlers[type]=fn;},querySelector:s=>s.includes('status')?status:retry};
 };
 current=make();const documentElement={lang:''};const document={documentElement,querySelector:(s:string)=>s.includes('status')?current!.status:({decode:()=>Promise.resolve(),style:{},classList:{add(){}}}),getElementById:()=>current,body:{append:(node:Boot)=>{current=node;}}};
 const window={matchMedia:()=>({matches:reduced}),addEventListener:(type:string,fn:(event?:unknown)=>void)=>{handlers[type]=fn;},kelimeBootFailed:()=>{}};
 vm.runInNewContext(script,{window,document,localStorage:{getItem:(key:string)=>saved[key]??null},Image:class{src='';decode(){return Promise.resolve();}},location:{reload(){}},requestAnimationFrame:(fn:()=>void)=>fn(),setTimeout:(fn:()=>void)=>{timers.push(fn);}});
 return{lang:()=>documentElement.lang,current:()=>current,ready:()=>handlers['kt-game-ready']!(),fade:()=>handlers['transitionend']!(),fail:()=>window.kelimeBootFailed(),timeout:()=>timers[0]!(),error:(tagName:string)=>handlers['error']!({target:{tagName}})};
}
it('the boot layer survives root mounting, leaves only on ready and ignores optional image failure',()=>{const b=boot();assert(b.current());b.error('IMG');b.ready();assert.equal(b.current(),null);b.timeout();assert.equal(b.current(),null);});
it('timeout or fatal render failure remains retryable even if a late ready event arrives',()=>{for(const trigger of ['timeout','fail'] as const){const b=boot();b[trigger]();b.ready();assert.equal(b.current()!.retry.hidden,false);assert.match(b.current()!.status.textContent,/açılamadı/);}});
it('a failed entry script cannot be covered up by ready; a post-ready React crash restores retry',()=>{const b=boot();b.error('SCRIPT');b.ready();assert.equal(b.current()!.retry.hidden,false);const c=boot();c.ready();c.fail();assert.equal(c.current()!.retry.hidden,false);});
it('fades only after ready and preserves the retry prompt if the app fails during the fade',()=>{
 const success=boot(false);success.ready();assert(success.current());success.fade();assert.equal(success.current(),null);
 const failure=boot(false);failure.ready();failure.fail();failure.fade();assert.equal(failure.current()?.retry.hidden,false);
});
it('the cover speaks the chosen language and opens onto that language’s own last place',()=>{
 const place=(title:string)=>JSON.stringify({scene:'amsterdam-bahar',title}),both={'kt-boot-place':place('Kyoto’da Sonbahar'),'dil-en:kt-boot-place':place('Spring in Amsterdam')};
 const cover=(saved:Record<string,string>)=>{const b=boot(true,saved);const first=b.current()!.status.textContent;b.fail();return [b.lang(),first,b.current()!.status.textContent];};
 assert.deepEqual(cover({}),['tr','Yolculuk hazırlanıyor…','Oyun açılamadı. Yeniden deneyebilirsin.']);
 assert.deepEqual(cover(both).slice(0,2),['tr','Kaldığın yer: Kyoto’da Sonbahar']);
 assert.deepEqual(cover({...both,'kt-language-v1':'en'}),['en','Back to: Spring in Amsterdam','The game could not open. Please try again.']);
 assert.deepEqual(cover({...both,'kt-language-v1':'de'}),['de','Die Reise wird vorbereitet…','Das Spiel konnte nicht geöffnet werden. Versuch es noch einmal.']);
 assert.deepEqual(cover({...both,'kt-language-v1':'es'}),['es','Preparando el viaje…','No se pudo abrir el juego. Inténtalo de nuevo.']);
 assert.deepEqual(cover({'kt-language-v1':'fr','dil-fr:kt-boot-place':place('Automne à Kyoto')}),['fr','Reprise\u00a0: Automne à Kyoto','Le jeu n’a pas pu s’ouvrir. Réessaie.']);
 // The cover knows every language the game knows.
 for(const l of LANGUAGES)assert.equal(cover({'kt-language-v1':l.id})[0],l.id);
 assert.equal(cover({'kt-language-v1':'<b>'})[0],'tr');
});
