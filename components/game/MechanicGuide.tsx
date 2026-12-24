'use client';
import {RULES_COPY} from '@/lib/game/rules-copy';
import {ArrowRight,Clock,Lightbulb,Link,Search} from '@/components/ui/icons';
import type {MechanicGuideId} from '@/lib/game/journey-flow';
import {ItemArt,type ItemKind} from './GameArt';
import {Modal} from './common';

const copy={
 riddle:{title:'Tanımı çöz, kelimeyi bul',sample:'Geceleri gökyüzünü aydınlatır.',answer:'2 harf',text:'Her tanım bir kelimeyi anlatır. Cevabı tahtada çiz; bulduğunda tanımın yerinde kelimen açılır.',Icon:Lightbulb},
 concealed:{title:'Saklı kelimeyi keşfet',sample:'Renkler',answer:'M ✱ ✱ ✱',text:RULES_COPY.masked,Icon:Search},
 mystery:{title:'Ortak bağlantıyı bul',sample:'En az üç kelime bul',answer:'Bağlantıyı bul',text:'Bulduğun kelimeleri birlikte düşün. “Bağlantıyı bul” açılınca ortak konuyu seç; son kelime tahtada aranabilir hâle gelir.',Icon:Link},
 daily:{title:'Bugünün ortak tahtası',sample:'8 kelime · tek sıralama hakkı',answer:'İpucu +15 saniye',text:'Başladığında yarış süren çalışır; uygulamadan ayrılsan da durmaz. Sekiz kelimeyi bul, süreni diğer oyuncularla karşılaştır.',Icon:Clock},
 fener:{title:'Fener gecesi',sample:'Tahta bu gece karanlık',answer:'Işık parmağınla gezer',text:'Parmağını gezdir, harfleri aydınlat. Bulduğun kelime yanık kalır.',art:'fener'},
 buz:{title:'Buz tutan tahta',sample:'Bazı kelimeler buzun altında',answer:'Komşusunu bul, buz kırılsın',text:'Buzun yanındaki kelimeyi bulunca buz çatlar ve harfler açılır. Görebiliyorsan buzun altındaki kelimeyi de çizebilirsin.',art:'buz'},
 balon:{title:'Balonlar kalkıyor',sample:'Bulduğun kelime havalanır',answer:'Üstündeki harfler aşağı iner',text:'Tahta her kelimede biraz değişir. Aradığın kelimelerin harfleri hep yan yana kalır.',art:'balon'},
 ruzgar:{title:'Rüzgâr çıktı',sample:'Her kelimede rüzgâr eser',answer:'Sayfa ters yüz olur',text:'Bir kelime bulunca tahta döner: önce sağdan sola, sonra baştan aşağı. Harfler hep düz durur, kelimeler hiç bozulmaz.',art:'ruzgar'},
} satisfies Record<MechanicGuideId,{title:string;sample:string;answer:string;text:string;Icon?:typeof Clock;art?:ItemKind}>;
export function MechanicGuide({kind,onClose,onStart}:{kind:MechanicGuideId;onClose:()=>void;onStart?:()=>void}){
 const c:{title:string;sample:string;answer:string;text:string;Icon?:typeof Clock;art?:ItemKind}=copy[kind];return <Modal className="mechanic-guide" title={c.title} onClose={onClose} footer={<button className="button primary full" data-start-play={onStart?true:undefined} onClick={onStart??onClose}>{onStart?'Başla':'Anladım'}<ArrowRight size={18}/></button>}><div className="grid justify-items-center gap-2 rounded-2xl bg-violet-50 p-4 text-center">{c.art?<ItemArt item={c.art} className="mechanic-art"/>:c.Icon&&<c.Icon size={32}/>}<span>{c.sample}</span><b>{c.answer}</b></div><p>{c.text}</p>{kind!=='daily'&&<p className="my-2 text-sm leading-relaxed">Acele yok. Yanlış seçim ceza getirmez.</p>}</Modal>;
}
