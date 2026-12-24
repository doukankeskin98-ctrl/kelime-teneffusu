/** Deneme dillerinin (İngilizce, Almanca, İspanyolca, Fransızca) ortak kuralları: banka okuma, bölüm ölçüleri, uygunsuz dizi listesi.
 *  Üretici (uret.mts) ve bağımsız denetim (tahta-denetimi.mjs) aynı bankayı okur ama tahtayı ayrı ayrı doğrular. */
import {readFileSync} from 'node:fs';
export const DILLER={
 en:{harf:/^[A-Z]+$/,dolgu:'EEEEEEEAAAAAAIIIIIIOOOOOONNNNNRRRRRTTTTTLLLLSSSSUUUUDDDDGGGCCMMBBPPHHFFYWKV',locale:'en-US'},
 de:{harf:/^[A-ZÄÖÜ]+$/,dolgu:'EEEEEEEEENNNNNNIIIIIIRRRRRRAAAAATTTTTSSSSDDDDHHHUUUULLLLGGGCCOOMMBBFFWWKKZPVÜÄÖ',locale:'de-DE'},
 // Kelime bulmacası geleneği: İspanyolca ve Fransızcada tahtada da listede de aksan yazılmaz; Ñ ayrı bir harftir.
 es:{harf:/^[A-ZÑ]+$/,dolgu:'EEEEEEEEAAAAAAAAOOOOOOSSSSNNNNRRRRIIIILLLDDDTTTCCCMMPPUUBBGGVYQHFZJÑ',locale:'es-ES'},
 fr:{harf:/^[A-Z]+$/,dolgu:'EEEEEEEEEAAAAAIIIIISSSSNNNNRRRRTTTTOOOLLLUUUDDDCCMMPPBBGGVHFQYJXZ',locale:'fr-FR'},
};
/** Karşılaştırma için: büyük harf, aksansız. Almancanın Ä Ö Ü’sü ve İspanyolcanın Ñ’si kendi harfidir. */
export const yalin=(metin,dil)=>[...metin.toLocaleUpperCase(DILLER[dil].locale)].map(h=>dil==='de'&&/[ÄÖÜ]/.test(h)||dil==='es'&&h==='Ñ'?h:h.normalize('NFD').replace(/[\u0300-\u036f]/g,'')).join('');
/** Bölüm sırasına göre [kelime, gizli]. İlk dünya öğretir; bilmece bölümünde 8 kelime, gizli yok. */
export const EGRI=[
 [[4,0],[5,0],[5,0],[6,0],[6,1],[6,1],[8,0],[7,1],[7,1],[8,2],[8,1],[8,2],[8,2],[8,0],[9,2],[9,2],[9,1],[9,2],[10,3],[8,0]],
 [[7,1],[7,1],[8,2],[8,2],[8,1],[9,2],[8,0],[9,3],[9,2],[10,2],[10,2],[10,2],[10,3],[8,0],[11,3],[11,3],[11,2],[11,4],[12,4],[9,0]],
 [[8,2],[8,2],[9,2],[9,3],[9,2],[10,3],[8,0],[10,4],[10,3],[11,3],[11,3],[11,2],[11,4],[8,0],[12,4],[12,5],[12,3],[12,5],[12,5],[10,0]],
 [[9,2],[9,3],[10,3],[10,3],[10,3],[10,4],[8,0],[11,4],[10,3],[11,3],[11,4],[11,3],[12,5],[8,0],[12,4],[12,5],[12,4],[12,5],[12,5],[10,0]],
 [[9,2],[10,3],[10,3],[10,4],[10,3],[11,4],[8,0],[11,5],[11,3],[11,4],[12,4],[12,3],[12,5],[8,0],[12,5],[12,5],[12,4],[12,5],[12,6],[10,0]],
 [[10,2],[10,3],[10,4],[11,4],[11,3],[11,4],[8,0],[11,5],[11,4],[12,4],[12,4],[12,3],[12,5],[8,0],[12,5],[12,5],[12,4],[12,6],[12,6],[10,0]],
 [[10,3],[10,3],[11,4],[11,4],[11,3],[11,5],[8,0],[12,5],[11,4],[12,4],[12,5],[12,4],[12,5],[8,0],[12,5],[12,6],[12,4],[12,6],[12,6],[10,0]],
 [[10,3],[11,4],[11,4],[11,5],[11,3],[12,5],[8,0],[12,5],[12,4],[12,4],[12,5],[12,4],[12,6],[8,0],[12,5],[12,6],[12,5],[12,6],[12,6],[10,0]],
 [[11,3],[11,4],[11,4],[12,5],[11,4],[12,5],[8,0],[12,6],[12,4],[12,5],[12,5],[12,4],[12,6],[8,0],[12,6],[12,6],[12,5],[12,6],[12,6],[10,0]],
 [[11,3],[11,4],[12,5],[12,5],[12,4],[12,5],[8,0],[12,6],[12,4],[12,5],[12,6],[12,4],[12,6],[8,0],[12,6],[12,6],[12,5],[12,6],[12,6],[10,0]],
];
export const ZOR=new Set([8,13,15,16,18]);
export function hedef(dunya,sira,bilmece,uzunlar){
 const [kelime,gizli]=EGRI[dunya-1][sira-1],ilk=dunya===1;
 const C=ilk&&sira<=6?7:bilmece?(uzunlar>1?9:8):ilk?(sira>=13&&sira!==20?9:8):sira>=10&&sira!==20?9:8,R=ilk&&sira<=6?8:9;
 const oran=(x)=>Math.round(kelime*x);
 const yon=ilk&&sira===1?{cap:[0,0],ters:[0,0],kes:[0,0],yonAz:2}:ilk&&sira===2?{cap:[2,3],ters:[0,0],kes:[0,1],yonAz:3}
  :ilk&&sira===3?{cap:[1,3],ters:[0,0],kes:[2,9],yonAz:3}:ilk&&sira===4?{cap:[1,3],ters:[1,2],kes:[2,99],yonAz:4}
  :{cap:[oran(.3),Math.ceil(kelime*.52)],ters:[oran(.24),Math.ceil(kelime*.45)],kes:[Math.floor(kelime/3),99],yonAz:kelime<7?4:kelime<10?5:6};
 return {kelime:bilmece?8:kelime,gizli:bilmece?0:gizli,C,R,yon,tier:sira===20?'kutlama':sira===19?'final':ZOR.has(sira)&&!bilmece?'zor':sira<=6?'kolay':'orta'};
}
export const TEKRAR=40;
/** Tahtada hiçbir yönde okunmaması gerekenler; yalnız bir hedefin kendi harfleri içinde kalıyorsa (CANAL, GRASS) sorun değil. */
const ORTAK=['FUCK','SHIT','CUNT','PENIS','VAGINA','SEX','PORN','NAZI','HITLER','NIGG','RAPE','ANAL','ANUS','KKK','BITCH','PISS','WANK'];
export const UYGUNSUZ={
 en:[...ORTAK,'COCK','DICK','PUSSY','ARSE','ASS','TIT','CUM','SLUT','WHORE','FAG','DYKE','KNOB','TWAT','CRAP','DAMN','HELL','METH','SUICIDE','JEW','SPIC','CHINK','GOOK','RETARD','BUM','BUTT','HOE','FART','TURD','SLAG','WOG','PAKI','COON','NEGRO','HOMO','LESBO','TRANNY','POO','BOOB','NUDE','KILL','DEAD','BOMB','DRUG','IDIOT','STUPID','GAY','PEDO','TURK','LSD','OPIUM','HEROIN','TITS','ASSES','ASSH','COCKS','NUDES'],
 de:[...ORTAK,'FICK','FOTZE','ARSCH','HURE','NUTTE','SCHWANZ','TITTE','MÖSE','KACK','SCHEISS','KOTZ','WICHS','HEIL','NEGER','MOHR','JUDE','ZIGEUNER','SPAST','MONGO','DEPP','IDIOT','MORD','TOT','TOD','DROGE','KOKS','BOMBE','PIMMEL','MUSCHI','BUMS','GEIL','NACKT','DUMM','SCHWUL','TUNTE','SAU','PUFF','GAS','KZ','HJ','NSDAP','ASS','TIT','CUM','POPO','PIPI','KIFF','TITTEN','TOTE','HUREN'],
 es:[...ORTAK,'PUTA','PUTO','MIERDA','CULO','COÑO','POLLA','PENE','TETA','CACA','JODER','CABRON','MARICON','ZORRA','VERGA','PIJA','CHOCHO','CHINGA','PENDEJO','CAGA','CAGAR','PEDO','PIS','MEAR','IDIOTA','TONTO','IMBECIL','GILIPOLLA','SUDACA','MORO','GITANO','JUDIO','NEGRATA','GAY','MARICA','MATAR','MUERTE','MUERTO','ASESINO','BOMBA','DROGA','COCAINA','SIDA','CUM','TIT','PUTAS','PUTOS','CULOS','TETAS','PICO','PAJA','PAJIT','CONCHA','PINGA','CHUCHA'],
 fr:[...ORTAK,'PUTE','PUTAIN','MERDE','CUL','CON','BITE','COUILLE','NIQUE','ENCULE','SALOPE','CHATTE','ZOB','CACA','PIPI','PROUT','PISSE','CHIER','CHIE','FION','BAISE','FOUTRE','NEGRE','NEGRO','BOCHE','YOUPIN','BOUGNOUL','JUIF','PEDE','GOUINE','GAY','MORT','TUER','VIOL','DROGUE','BOMBE','SEIN','IDIOT','DEBILE','CUM','TIT','CONNE','CONNA','CONS','CULS','PUTES','BITES','SEINS','VIOLER','MORTS'],
};
/** @typedef {{sira:number,baslik:string,kelimeler:string[],bilmece:boolean,tanim:Record<string,string>}} Bolum */
/** @typedef {{no:number,id:string,baslik:string,parca:string[],not:string[],bonus:string,bolumler:Bolum[]}} Dunya */
/** @param {keyof typeof DILLER} dil @returns {Dunya[]} */
export function bankaOku(dil){
 /** @type {any[]} */const dunyalar=[];/** @type {any} */let d;
 for(const ham of readFileSync(new URL(`./dunyalar/${dil}.txt`,import.meta.url),'utf8').split('\n')){
  const s=yaz(ham.trim(),dil);if(!s||s.startsWith('#'))continue;
  let m=s.match(/^@dunya (\d+) (\S+) \| (.+)$/);if(m){dunyalar.push(d={no:+m[1],id:m[2],baslik:m[3],parca:[],not:[],bonus:'',bolumler:[]});continue;}
  m=s.match(/^@(parca|not) (.+)$/);if(m){d[m[1]]=m[2].split('|').map(x=>x.trim().replaceAll('~','\u00ad'));continue;}
  m=s.match(/^@bonus (\S+)$/);if(m){d.bonus=m[1];continue;}
  m=s.match(/^(\d\d) \| ([^|]+) \| (.+)$/);if(!m)throw new Error(`${dil}: bozuk satır: ${s}`);
  /** @type {Record<string,string>} */const tanim={};let kelimeler;
  if(m[3].includes('=')){kelimeler=m[3].split(';').map(x=>x.trim()).filter(Boolean).map(x=>{const at=x.indexOf('=');if(at<1)throw new Error(`${dil}: tanımsız kelime: ${x}`);const w=x.slice(0,at).trim();tanim[w]=x.slice(at+1).trim();return w;});}
  else kelimeler=m[3].split(/\s+/);
  d.bolumler.push({sira:+m[1],baslik:m[2].trim(),kelimeler,bilmece:Object.keys(tanim).length>0,tanim});
 }
 return dunyalar;
}
export const tersi=w=>[...w].reverse().join('');
/** Başlığın ele verdiği kelime gizlenmez: başlıkta geçen ya da ilk üç harfi aynı olan. */
export function eleVerir(kelime,baslik,dil){
 const b=yalin(baslik,dil);
 return b.includes(kelime)||b.split(/[^A-ZÄÖÜÑ]+/).some(t=>t.length>=3&&t.slice(0,3)===kelime.slice(0,3));
}
/** Fransızcada ; : ! ? » işaretlerinden önce ve « işaretinden sonra satırın bölemeyeceği bir boşluk olur; binlik ayracı da öyle. */
export const yaz=(metin,dil)=>dil!=='fr'?metin:metin.replace(/ (?=[;:!?»])/g,'\u00a0').replace(/« /g,'«\u00a0').replace(/(\d) (?=\d{3})/g,'$1\u00a0');
