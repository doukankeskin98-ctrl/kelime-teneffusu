import type {Journey} from './content.ts';
import {AUTHORED_WORLDS,AUTHORED_WORLD_LEVELS} from './authored-worlds-data.ts';

/** Twenty-chapter worlds from 53 on. Chapters 1–19 are the path, 20 is the celebration. */
export const TRAVEL_CHAPTERS_PER_WORLD=20;
/** Same share of a world as the older 3-of-5 gate. */
export const TRAVEL_GATE=12;
/** The album keeps six pieces; each arrives after this many finished chapters. */
export const TRAVEL_PIECE_STEPS:readonly number[]=[3,6,10,13,16,20];
interface TravelDetail {themeId:string;accent:string;bonus:string;pieces:string}
const DETAILS:Record<string,TravelDetail>={
 'amsterdam-bahar':{themeId:'dunya',accent:'#c98a6b',bonus:'LALE',pieces:'Lale soğanı|Bisiklet zili|Değirmen kanadı|Peynir tekeri|Tekne bileti|Turuncu taç'},
 'serengeti-goc':{themeId:'hayvanlar',accent:'#c9a85c',bonus:'ASLAN',pieces:'Safari şapkası|Toynak izi|Boncuk kolye|Akasya dalı|Balon sepeti|İlk yağmur damlası'},
 'toskana-hasat':{themeId:'lezzetler',accent:'#c98f5a',bonus:'ÜZÜM',pieces:'Kahve fincanı|Üzüm salkımı|Zeytin dalı|Mermer parçası|Şato anahtarı|Hasat çelengi'},
 'izlanda-ates-buz':{themeId:'dunya',accent:'#7fa6b8',bonus:'BUZUL',pieces:'Yün bere|Siyah çakıl|Buz kristali|Viking miğferi|At nalı|Kuzey ışığı'},
 'sahra-bin-yildiz':{themeId:'dunya',accent:'#7f86c4',bonus:'DEVE',pieces:'Deve çanı|Vaha hurması|Çarşı feneri|Masal lambası|Tuz kristali|Yıldız haritası'},
 'amazon-kalbi':{themeId:'hayvanlar',accent:'#7fae7a',bonus:'NEHİR',pieces:'Kano küreği|Orkide yaprağı|Kakao çekirdeği|Kelebek kanadı|Papağan tüyü|Festival maskesi'},
 'bali-sabah-sisi':{themeId:'dunya',accent:'#93b88f',bonus:'BAMBU',pieces:'Pirinç başağı|Yasemin çiçeği|Sörf tahtası|Ahşap maske|Gölge kuklası|Bayram feneri'},
};
export interface TravelRoute {id:string;number:number;title:string;themeId:string;accent:string;pieces:string[];chapters:Journey[]}
export const TRAVEL_ROUTES:readonly TravelRoute[]=AUTHORED_WORLDS.map(({id,number,title})=>{
 const detail=DETAILS[id];if(!detail)throw new Error('Dünya ayrıntısı eksik: '+id);
 return {id,number,title,themeId:detail.themeId,accent:detail.accent,pieces:detail.pieces.split('|'),
  chapters:Array.from({length:TRAVEL_CHAPTERS_PER_WORLD},(_,i):Journey=>{
   const key=`${id}-${i+1}`,level=AUTHORED_WORLD_LEVELS[key];if(!level)throw new Error('Bölüm eksik: '+key);
   return {id:key,themeId:detail.themeId,title:level.band,subtitle:title,words:level.placements.map(p=>p[0]),
    size:Math.max(level.grid.length,level.grid[0]!.length),difficulty:level.tier==='kolay'||level.tier==='kutlama'?'Rahat':level.tier==='orta'?'Dengeli':'Ustalık',
    note:level.clues?'Tanımı çöz, cevabı tahtada bul.':'Yatay, dikey ve çapraz. Kelimeleri tersten de seçebilirsin.',...(level.clues?{clues:level.clues}:{})};
  })};
});
export const TRAVEL_CHAPTERS=TRAVEL_ROUTES.flatMap(r=>r.chapters);
export const TRAVEL_BONUS_WORDS:Record<string,string>=Object.fromEntries(TRAVEL_ROUTES.map(r=>[r.id,DETAILS[r.id]!.bonus]));
