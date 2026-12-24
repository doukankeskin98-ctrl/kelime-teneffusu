import {AUTHORED_JOURNEY,isAuthoredOnly} from './authored-journey.ts';
import {MAIN_JOURNEY} from './main-journey.ts';

/** Chapter topics of the newer worlds, for Arena rounds: the title and the words, never the board.
 * Words are three to eight letters so any set fits the smaller duel board. */
/** Riddle chapters lend their words, not their name: an Arena topic round lists its words openly. */
const RIDDLE_TOPIC:Record<string,string>={'Kutup':'Kutuplar','Yerin':'Yeryüzü','Nehrin':'Nehir','Ormanın':'Orman','Kitapçının':'Kitapçı','Zamanın':'Zaman','Dansların':'Danslar','Dağın':'Dağ','Kış sporu':'Kış sporları','Boğaz\'ın':'Boğaz','Sokak lezzeti':'Sokak lezzetleri','Sonbaharın':'Sonbahar','Buluşların':'Buluşlar','Taşların':'Taş ve toprak','Renklerin':'Renkler','Kâşiflerin':'Kâşifler','Sayıların':'Sayılar','Güneşin':'Güneş','Burçların':'Burçlar','Köy evinin':'Köy evi','Kuzeyin':'Kuzey','Kış evinin':'Kış evi','Gecenin':'Gece','Şekillerin':'Şekiller','Tuhaf hayvan':'Tuhaf hayvanlar','Meyvelerin':'Meyveler','Bitkilerin':'Bitkiler','Bozkırın':'Bozkır','Oyunların':'Oyunlar','Çalgıların':'Çalgılar','Zıtların':'Zıtlar','Beyaz kıtanın':'Beyaz kıta','Soğuğun':'Soğuk'};
const topicTitle=(band:string)=>{const name=band.match(/^(.+) bilmecesi$/u)?.[1];return name?RIDDLE_TOPIC[name]??name:band;};
export interface ArenaTopic {id:string;title:string;themeId:string;words:readonly string[]}
export const ARENA_TOPICS:readonly ArenaTopic[]=MAIN_JOURNEY.filter(x=>isAuthoredOnly(x.chapter.id)).map(({chapter})=>{
 const level=AUTHORED_JOURNEY[chapter.id]!;
 return {id:chapter.id,title:topicTitle(level.band),themeId:chapter.themeId,words:level.placements.map(p=>p[0]).filter(w=>{const n=[...w].length;return n>=3&&n<=8;})};
}).filter(topic=>topic.words.length>=7);
