'use client';
import {RULES_COPY} from '@/lib/game/rules-copy';
import {ArrowRight,Clock,Lightbulb,Link,Search} from '@/components/ui/icons';
import type {MechanicGuideId} from '@/lib/game/journey-flow';
import {Modal} from './common';

const copy={
 riddle:{title:'Tanımı çöz, kelimeyi bul',sample:'Geceleri gökyüzünü aydınlatır.',answer:'2 harf',text:'Her tanım bir kelimeyi anlatır. Cevabı tahtada çiz; bulduğunda tanımın yerinde kelimen açılır.',Icon:Lightbulb},
 concealed:{title:'Saklı kelimeyi keşfet',sample:'Renkler',answer:'M ✱ ✱ ✱',text:RULES_COPY.masked,Icon:Search},
 mystery:{title:'Ortak bağlantıyı bul',sample:'En az üç kelime bul',answer:'Bağlantıyı bul',text:'Bulduğun kelimeleri birlikte düşün. “Bağlantıyı bul” açılınca ortak konuyu seç; son kelime tahtada aranabilir hâle gelir.',Icon:Link},
 daily:{title:'Bugünün ortak tahtası',sample:'8 kelime · tek sıralama hakkı',answer:'İpucu +15 saniye',text:'Başladığında yarış süren çalışır; uygulamadan ayrılsan da durmaz. Sekiz kelimeyi bul, süreni diğer oyuncularla karşılaştır.',Icon:Clock},
} satisfies Record<MechanicGuideId,{title:string;sample:string;answer:string;text:string;Icon:typeof Clock}>;
export function MechanicGuide({kind,onClose,onStart}:{kind:MechanicGuideId;onClose:()=>void;onStart?:()=>void}){
 const c=copy[kind];return <Modal className="mechanic-guide" title={c.title} onClose={onClose} footer={<button className="button primary full" data-start-play={onStart?true:undefined} onClick={onStart??onClose}>{onStart?'Başla':'Anladım'}<ArrowRight size={18}/></button>}><div className="grid justify-items-center gap-2 rounded-2xl bg-violet-50 p-4 text-center"><c.Icon size={32}/><span>{c.sample}</span><b>{c.answer}</b></div><p>{c.text}</p>{kind!=='daily'&&<p className="my-2 text-sm leading-relaxed">Acele yok. Yanlış seçim ceza getirmez.</p>}</Modal>;
}
