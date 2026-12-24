import {TRAVEL_CHAPTERS} from './travel-content.ts';
import {HORIZON_CHAPTERS} from './horizons-content.ts';
import {DISCOVERIES_CHAPTERS} from './discoveries-content.ts';
import {ORIGINAL_CHAPTERS,CHAPTER_REPLACEMENTS} from './original-content.ts';
import {EVERYDAY_CHAPTERS} from './everyday-content.ts';
import {NATURE_CHAPTERS} from './nature-content.ts';
import {COAST_CHAPTERS} from './coast-content.ts';
import {ATLAS_JOURNEYS,ATLAS_REGIONS} from './atlas-content.ts';
import {LIVING_STORIES} from './story-content.ts';
import {RIDDLE_CHAPTERS} from './riddle-content.ts';
import {authoredBoard,isAuthoredRevision,levelBoard} from './authored-journey.ts';
import {hash,makeCustomPuzzle,makePuzzle,type Puzzle} from './engine.ts';
import {PILOT,type ModeBoard} from '../i18n/pilot.ts';

export interface Journey {
 revision?:2|3;
 id:string;themeId:string;title:string;subtitle:string;words:string[];size:number;difficulty:'Rahat'|'Dengeli'|'Ustalık';note:string;clues?:Record<string,string>;
}
const route=(themeId:string,items:[string,string,string,number,'Rahat'|'Dengeli'|'Ustalık',string][]):Journey[]=>items.map(([title,subtitle,words,size,difficulty,note],i)=>({id:`${themeId}-${i+1}`,themeId,title,subtitle,words:words.split('|'),size,difficulty,note}));
export const JOURNEYS:Journey[]=[
 ...route('hababam',[
  ['Zil çaldı','Sınıfın kapısını arala.','SINIF|TAHTA|SOBA|KOPYA',6,'Rahat','Bir kelimeyi iki ucuna dokunarak da seçebilirsin.'],
  ['Arka sıra','Tanıdık yüzlerle ilk karşılaşma.','BACAKSIZ|MÜDÜR|KARNE|TEBEŞİR|TENEFFÜS',8,'Rahat','Çapraz kelimeler iki farklı eğimde saklanır.'],
  ['Sınıfın neşesi','İsimlerin izini sür.','İNEK ŞABAN|HAFİZE ANA|BADİ EKREM|KOPYA|SOBA',9,'Dengeli','Uzun isimleri bulurken önce ilk ve son harfe bak.'],
  ['Yoklama zamanı','Bakış açını değiştir.','KEL MAHMUT|GÜDÜK NECMİ|DAMAT FERİT|AKİL HOCA|TAHTA|KARNE',10,'Dengeli','Kelimeyi tersten seçmek de geçerli.'],
  ['Son ders','Bütün sınıf bir arada.','HAYTA İSMAİL|DOMDOM ALİ|PAŞA NURİ|SEMRA HOCA|ZÜHTÜ HOCA|TULUM HAYRİ|VEYSEL EFENDİ',12,'Ustalık','Bu rotanın her bölümünü bitirince Sınıf Hatırası albümünü açarsın.'],
 ]),
 ...route('uzay',[
  ['Pencereden göğe','Yakın çevremizden başla.','GÜNEŞ|DÜNYA|MARS|YILDIZ',6,'Rahat','Kısa kelimelerle çapraz bakışını ısıt.'],
  ['Gezegen komşuları','Yörüngede yeni bir durak.','VENÜS|SATÜRN|NEPTÜN|MERKÜR|JÜPİTER',7,'Rahat','Aynı harfin birden çok kelimeye ait olabileceğini unutma.'],
  ['Kalkışa hazır','Keşif ekibini tamamla.','ROKET|UYDU|YÖRÜNGE|ASTRONOT|TELESKOP',9,'Dengeli','Önce en farklı harfleri aramak işini kolaylaştırabilir.'],
  ['Yıldızların arası','Gökyüzünün ötesine bak.','GALAKSİ|BULUTSU|ASTEROİT|SAMANYOLU|KOZMOS|EVREN',9,'Dengeli','Tahtada yatay, dikey ve çapraz tarama yapmayı dene.'],
  ['Uzak ufuklar','Merakın sınırını genişlet.','ANDROMEDA|IŞIK YILI|KARA DELİK|UZAY MEKİĞİ|KUYRUKLU YILDIZ|METEOR|URANÜS',12,'Ustalık','Yörünge Günlüğü için son durak burası.'],
 ]),
 ...route('turkiye',[
  ['Küçük bir kaçamak','Harflerle yola çık.','KAŞ|FOÇA|EFES|BURSA',6,'Rahat','İlk keşfin için zaman baskısı yok.'],
  ['Şehir ışıkları','Yeni sokaklara uğra.','İZMİR|ANKARA|MARDİN|DATÇA|AMASRA',7,'Rahat','Çaprazları kontrol ederek arama alanını genişlet.'],
  ['Doğanın izinde','Biraz yeşil, biraz mavi.','ULUDAĞ|AYDER|VAN GÖLÜ|TUZ GÖLÜ|AĞRI DAĞI',8,'Dengeli','Boşluklar tahtada yer kaplamaz.'],
  ['Zamanda yolculuk','Her durakta başka bir iz.','TROYA|NEMRUT|SÜMELA|ANITKABİR|PAMUKKALE|GÖBEKLİTEPE',11,'Dengeli','Zorlandığında başka bir kelimeye geçip geri dönebilirsin.'],
  ['Yol defterinin sonu','Bir keşif daha seni bekliyor.','İSTANBUL|KAPADOKYA|SAFRANBOLU|BOĞAZİÇİ|TRABZON|ESKİŞEHİR|ANTALYA',11,'Ustalık','Anadolu Defteri bütün rotayı tamamlayınca albümüne eklenir.'],
 ]),
];
/** Separate IDs keep the original fifteen route boards and their saves unchanged. */
export const JOURNEY_BONUSES:Journey[]=[
 {id:'uzay-gozlemevi',themeId:'uzay',title:'Gözlemevinin kapısı',subtitle:'Bütün yolculuğun tek bir gökyüzünde buluşuyor.',words:['MERCEK','KUBBE','GÖZLEMEVİ','PUSULA','ODAK','GÖZLEM'],size:9,difficulty:'Dengeli',note:'Beş durak seni buraya getirdi. Son parça Yörünge Günlüğü’nü tamamlayacak.'},
 {id:'turkiye-kartpostal',themeId:'turkiye',title:'Son kartpostal',subtitle:'Yol boyunca biriken renkleri bir araya getir.',words:['KERVAN','İPEK YOLU','KÖPRÜ','ÇİNİ','HAN','KİLİM'],size:8,difficulty:'Dengeli',note:'Bu kartpostalda yolun izleri var. Son parça Anadolu Defteri’ni tamamlayacak.'},
 {id:'hababam-yillik',themeId:'hababam',title:'Yıllıktaki son sayfa',subtitle:'Bir sınıf dolusu anı, bir son hatıra.',words:['YILLIK','DOSTLUK','HATIRA','MEZUNİYET','FOTOĞRAF','ŞAKACI'],size:9,difficulty:'Dengeli',note:'Son zilden sonra kalan şeyler. Son parça Sınıf Hatırası’nı tamamlayacak.'},
];
JOURNEYS.push(...ATLAS_JOURNEYS.filter((_,i)=>i%6!==5));
JOURNEY_BONUSES.push(...ATLAS_JOURNEYS.filter((_,i)=>i%6===5));
JOURNEYS.push(...COAST_CHAPTERS.filter((_,i)=>i%6!==5));
JOURNEY_BONUSES.push(...COAST_CHAPTERS.filter((_,i)=>i%6===5));
JOURNEYS.push(...NATURE_CHAPTERS.filter((_,i)=>i%6!==5));
JOURNEY_BONUSES.push(...NATURE_CHAPTERS.filter((_,i)=>i%6===5));
JOURNEYS.push(...EVERYDAY_CHAPTERS.filter((_,i)=>i%6!==5));
JOURNEY_BONUSES.push(...EVERYDAY_CHAPTERS.filter((_,i)=>i%6===5));
JOURNEYS.push(...DISCOVERIES_CHAPTERS.filter((_,i)=>i%6!==5));
JOURNEY_BONUSES.push(...DISCOVERIES_CHAPTERS.filter((_,i)=>i%6===5));
JOURNEYS.push(...HORIZON_CHAPTERS.filter((_,i)=>i%6!==5));
JOURNEY_BONUSES.push(...HORIZON_CHAPTERS.filter((_,i)=>i%6===5));
/** The first 52 worlds, six chapters each. Later worlds live in TRAVEL_ROUTES. */
export const ALL_JOURNEYS=[...JOURNEYS,...JOURNEY_BONUSES];
/** Optional clue chapters never grow the fixed main path or its earned album gates. */
export const PLAYABLE_JOURNEYS=[...ALL_JOURNEYS,...TRAVEL_CHAPTERS,...RIDDLE_CHAPTERS,...LIVING_STORIES,...ORIGINAL_CHAPTERS];
export const ACTIVE_JOURNEYS=PLAYABLE_JOURNEYS.filter(j=>!CHAPTER_REPLACEMENTS[j.id]);
const JOURNEY_BY_ID=new Map(PLAYABLE_JOURNEYS.map(j=>[j.id,j]));
export const journeyById=(id:string)=>JOURNEY_BY_ID.get(id);
const modes=PILOT?.modes,modeBoard=(board:ModeBoard):Puzzle=>levelBoard(board);
/** Stories and clue hunts of another language: drawn once by scripts/i18n/oyun-uret.mts and frozen since. */
const MODE_BOARDS=new Map<string,ModeBoard>(modes?[...modes.stories.map(s=>[s.id,s.board] as const),...modes.riddles.flatMap(b=>b.boards.map((board,i)=>[`riddle-${b.themeId}-${i+1}`,board] as const))]:[]);
export const journeyBoard=(j:Journey):Puzzle=>MODE_BOARDS.has(j.id)?modeBoard(MODE_BOARDS.get(j.id)!):(isAuthoredRevision(j.id,j.revision)?authoredBoard(j.id):undefined)??makeCustomPuzzle(j.words,hash((j.revision===2?'journey-v2:':'journey-v1:')+j.id),j.size);

export interface Mystery {id:string;title:string;themeId:string;words:string[];answer:string;options:string[];bonus:string;size:number;note:string}
export const MYSTERIES:Mystery[]=[
 {id:'raylar',title:'Bir yere gidiyoruz','themeId':'dunya',words:['PERON','BİLET','VAGON','MAKİNİST'],answer:'Tren yolculuğu',options:['Tren yolculuğu','Bir konser','Deniz tatili'],bonus:'İSTASYON',size:8,note:'Kelimeler aynı yolculukta buluştu.'},
 {id:'perde',title:'Işıklar biraz kısılsın','themeId':'sinema',words:['PERDE','KAMERA','OYUNCU','SENARYO'],answer:'Sinema',options:['Sinema','Uzay araştırması','Bir restoran'],bonus:'FESTİVAL',size:8,note:'Her kelime bu sahnenin bir parçası.'},
 {id:'mutfak',title:'Tanıdık bir koku','themeId':'lezzetler',words:['UN','MAYA','HAMUR','FIRIN'],answer:'Ekmek yapımı',options:['Bahçe bakımı','Ekmek yapımı','Kış sporları'],bonus:'EKMEK',size:7,note:'Bir avuç malzemeden ortak bir hikâye çıktı.'},
 {id:'konser',title:'Birlikte duyalım','themeId':'muzik',words:['SAHNE','RİTİM','GİTAR','ALKIŞ'],answer:'Canlı konser',options:['Bir müze','Canlı konser','Tren istasyonu'],bonus:'MELODİ',size:7,note:'Kelimelerin hepsi aynı ritmi tuttu.'},
 {id:'bahce',title:'Yavaşça büyüyen şeyler','themeId':'hayvanlar',words:['TOHUM','TOPRAK','FİLİZ','SULAMA'],answer:'Bahçecilik',options:['Bahçecilik','Basketbol','Fotoğrafçılık'],bonus:'ÇİÇEK',size:7,note:'Küçük keşifler de tohumlar gibi büyür.'},
 {id:'gok',title:'Başını biraz kaldır','themeId':'uzay',words:['YILDIZ','TELESKOP','GALAKSİ','YÖRÜNGE'],answer:'Gökyüzü gözlemi',options:['Deniz yolculuğu','Gökyüzü gözlemi','Yemek tarifi'],bonus:'EVREN',size:9,note:'Ortak bağlantı hep gözümüzün önündeydi.'},
];
export const mysteryBoard=(m:Mystery)=>makeCustomPuzzle([...m.words,m.bonus],hash('mystery-v1:'+m.id),m.size);
export const TUTORIAL=modes?modeBoard(modes.tutorial):makeCustomPuzzle(['KELİME','MERAK','KEŞİF'],hash('first-discovery-v1'),6);
/** Free play: six steps in every theme. */
export const themeBoard=(themeId:string,level:number):Puzzle=>{const own=modes?.themes.find(t=>t.id===themeId)?.boards[level];return own?modeBoard(own):makePuzzle(themeId,level,hash(`campaign-v2:${themeId}:${level}`));};

export const ALBUMS=[
 ...ATLAS_REGIONS.map(r=>({themeId:r.id,title:r.album,description:r.subtitle,stamp:'ALTI PARÇA, BİR YENİ DÜNYA'})),
 {themeId:'hababam',title:'Sınıf Hatırası',description:'Her teneffüste yeni bir anı.',stamp:'BİR SINIF DOLUSU ANI'},
 {themeId:'uzay',title:'Yörünge Günlüğü',description:'Merakın hep biraz daha uzağa.',stamp:'YILDIZLARIN İZİNDE'},
 {themeId:'turkiye',title:'Anadolu Defteri',description:'Her köşede bir keşif.',stamp:'YOLLAR VE KELİMELER'},
];
