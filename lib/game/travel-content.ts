import type {Journey} from './content.ts';
import {AUTHORED_WORLDS,AUTHORED_WORLD_LEVELS} from './authored-worlds.ts';
import {PILOT} from '../i18n/pilot.ts';

/** Twenty-chapter worlds from 53 on. Chapters 1–19 are the path, 20 is the celebration. */
export const TRAVEL_CHAPTERS_PER_WORLD=20;
/** Same share of a world as the older 3-of-5 gate. */
export const TRAVEL_GATE=12;
/** The album keeps six pieces; each arrives after this many finished chapters. */
export const TRAVEL_PIECE_STEPS:readonly number[]=[3,6,10,13,16,20];
interface TravelDetail {themeId:string;accent:string;bonus:string;pieces:string}
const DETAILS:Record<string,TravelDetail>={
 'amsterdam-bahar':{themeId:'dunya',accent:'#c98a6b',bonus:'LALE',pieces:'Lale soğanı|Bisiklet zili|Değirmen kanadı|Peynir tekeri|Tekne bileti|Turuncu taç'},
 'serengeti-goc':{themeId:'hayvanlar',accent:'#c9a85c',bonus:'ASLAN',pieces:'Safari şapkası|Gnu|Boncuk kolye|Akasya dalı|Balon sepeti|İlk yağmur damlası'},
 'toskana-hasat':{themeId:'lezzetler',accent:'#c98f5a',bonus:'ÜZÜM',pieces:'Kahve fincanı|Üzüm salkımı|Zeytin dalı|Mermer parçası|Şato anahtarı|Hasat çelengi'},
 'izlanda-ates-buz':{themeId:'dunya',accent:'#7fa6b8',bonus:'BUZUL',pieces:'Yün bere|Siyah çakıl|Buz kristali|Viking miğferi|At nalı|Kuzey ışığı'},
 'sahra-bin-yildiz':{themeId:'dunya',accent:'#7f86c4',bonus:'DEVE',pieces:'Deve çanı|Vaha hurması|Çarşı feneri|Masal lambası|Tuz kristali|Yıldız haritası'},
 'amazon-kalbi':{themeId:'hayvanlar',accent:'#7fae7a',bonus:'NEHİR',pieces:'Kano küreği|Orkide|Kakao çekirdeği|Mavi kelebek|Ara papağanı|Festival maskesi'},
 'bali-sabah-sisi':{themeId:'dunya',accent:'#93b88f',bonus:'BAMBU',pieces:'Pirinç başağı|Frangipani çiçeği|Sörf tahtası|Ahşap maske|Gölge kuklası|Bayram feneri'},
 'londra-bes-cayi':{themeId:'dunya',accent:'#8fa6b8',bonus:'FİNCAN',pieces:'Otobüs bileti|Dinozor dişi|Muhafız başlığı|Gümüş yüksük|Tenis topu|Gelin buketi'},
 'rio-karnaval':{themeId:'muzik',accent:'#4fae9f',bonus:'SAMBA',pieces:'Plaj topu|Mavi fayans|Samba davulu|Zümrüt küpe|Karnaval tacı|Altın madalya'},
 'alpler-ilk-kar':{themeId:'dunya',accent:'#8db3d6',bonus:'KIZAK',pieces:'Kayak gözlüğü|Peynir rendesi|Buz pateni|Kurtarma köpeği|Ladin kozalağı|Buz heykeli'},
 'istanbul-vapur':{themeId:'turkiye',accent:'#7fb0b5',bonus:'SİMİT',pieces:'Erguvan dalı|Kedi yumağı|Bakır cezve|İznik çinisi|Boğaz vapuru|Dilek kurdelesi'},
 'kyoto-sonbahar':{themeId:'dunya',accent:'#c97b5a',bonus:'TURNA',pieces:'Çay kâsesi|Kâğıt turna|Geyik bisküvisi|Kil vazo|Go tahtası|Kâğıt fener'},
 'nil-gun-batimi':{themeId:'dunya',accent:'#d0a05c',bonus:'LOTUS',pieces:'Papirüs yaprağı|Felukka|Altın maske|Parfüm şişesi|Tapınak sütunu|Renkli yumurta'},
 'newyork-yilbasi':{themeId:'dunya',accent:'#6f86b8',bonus:'ŞEHİR',pieces:'Kestane külahı|Caz plağı|Pizza küreği|Basketbol forması|Muhabir kartı|Yılbaşı topu'},
 'paris-aksamustu':{themeId:'dunya',accent:'#b99a6b',bonus:'RESSAM',pieces:'Gümüş şekerlik|Eski gravür|Ressam paleti|Bale pabucu|Vitray parçası|Sokak akordeonu'},
 'kapadokya-balon':{themeId:'turkiye',accent:'#d39a86',bonus:'BALON',pieces:'Gezi dürbünü|Kapı tokmağı|Gümüş üzengi|Beyaz güvercin|Üzüm küfesi|Uçurtma'},
 'mercan-denizi':{themeId:'hayvanlar',accent:'#4fb3b8',bonus:'MERCAN',pieces:'Dalış maskesi|Palyaço balığı|Paslı çapa|Sörf bilekliği|Sarı denizaltı|Pembe mercan'},
 'jaipur-renk-bayrami':{themeId:'dunya',accent:'#d98a9c',bonus:'BAYRAM',pieces:'Baharat kaşığı|Fil banyosu|Cep güneş saati|Süslü ayna|Jaipur şalı|Kil kandil'},
 'endulus-yaz-gecesi':{themeId:'muzik',accent:'#7f93c9',bonus:'GİTAR',pieces:'Portakal reçeli|Çini fırçası|Boyalı tabak|Bronz usturlap|Ahşap kastanyet|Tombala fıçısı'},
 'peru-gunes-senligi':{themeId:'dunya',accent:'#86ab6c',bonus:'GÜNEŞ',pieces:'Lama|And dokuması|Saz kayık|Kamış flüt|Can yeleği|Gelin duvağı'},
 'yorunge-safak':{themeId:'uzay',accent:'#7fa3d6',bonus:'ROKET',pieces:'İstasyon modülü|Uyku tulumu|Astronot eldiveni|Robot kol|Kapsül düğmesi|Paraşütlü kapsül'},
 'rize-yagmur-sonrasi':{themeId:'turkiye',accent:'#6fa87c',bonus:'HORON',pieces:'Çay makası|Taş kemer köprü|Tulum|Hamsi kasası|Serender|Yayla çanı'},
 'norvec-uzun-gece':{themeId:'dunya',accent:'#6f9fc0',bonus:'FİYORT',pieces:'Kar desenli kazak|Kar kızağı|Orka|Işık avcısı kamerası|Balık askısı|Güneş çöreği'},
 'santorini-mavi-saat':{themeId:'dunya',accent:'#8a92d0',bonus:'KUBBE',pieces:'Begonvil saksısı|Lav taşı|Antik sahne maskesi|Dalgıç başlığı|Antik vazo|Buzuki'},
 'madagaskar-lemur':{themeId:'hayvanlar',accent:'#c98a5e',bonus:'LEMUR',pieces:'Vanilya çiçeği|Tırmanış halatı|Timsah|Fare lemuru|Baobap fidanı|Rafya şapka'},
 'mogolistan-dortnala':{themeId:'dunya',accent:'#8fb56a',bonus:'BOZKIR',pieces:'Süslü eyer|Çift hörgüçlü deve|Altın kartal|Dinozor yumurtası|At başlı saz|Sivri burunlu çizme'},
 'meksika-kelebek':{themeId:'hayvanlar',accent:'#dc9250',bonus:'KELEBEK',pieces:'Boyalı kapı|Serenat gitarı|Yıldız pinyata|Duvar resmi fırçası|Dumanlı yanardağ|Kral kelebeği'},
 'antarktika-beyaz-yaz':{themeId:'dunya',accent:'#7fbccb',bonus:'PENGUEN',pieces:'Buz dağı|Gururlu penguen|Kambur balina|Kayak takımı|Kutup çadırı|Yedi kıta pusulası'},
};
/** The painted sticker belongs to the Turkish name of the piece, whatever the album calls it. */
export const paintedPiece=(worldId:string,index:number)=>PILOT?DETAILS[worldId]?.pieces.split('|')[index]:undefined;
export interface TravelRoute {id:string;number:number;title:string;themeId:string;accent:string;pieces:string[];chapters:Journey[]}
export const TRAVEL_ROUTES:readonly TravelRoute[]=AUTHORED_WORLDS.map(({id,number,title})=>{
 const detail=DETAILS[id];if(!detail)throw new Error('Dünya ayrıntısı eksik: '+id);
 return {id,number,title,themeId:detail.themeId,accent:detail.accent,pieces:[...(PILOT?.details[id]?.pieces??detail.pieces.split('|'))],
  chapters:Array.from({length:TRAVEL_CHAPTERS_PER_WORLD},(_,i):Journey=>{
   const key=`${id}-${i+1}`,level=AUTHORED_WORLD_LEVELS[key];if(!level)throw new Error('Bölüm eksik: '+key);
   return {id:key,themeId:detail.themeId,title:level.band,subtitle:title,words:level.placements.map(p=>p[0]),
    size:Math.max(level.grid.length,level.grid[0]!.length),difficulty:level.tier==='kolay'||level.tier==='kutlama'?'Rahat':level.tier==='orta'?'Dengeli':'Ustalık',
    note:level.clues?'Tanımı çöz, cevabı tahtada bul.':'Yatay, dikey ve çapraz. Kelimeleri tersten de seçebilirsin.',...(level.clues?{clues:level.clues}:{})};
  })};
});
export const TRAVEL_CHAPTERS=TRAVEL_ROUTES.flatMap(r=>r.chapters);
export const TRAVEL_BONUS_WORDS:Record<string,string>=Object.fromEntries(TRAVEL_ROUTES.map(r=>[r.id,PILOT?.details[r.id]?.bonus??DETAILS[r.id]!.bonus]));
