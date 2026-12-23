'use client';
import {useState,type CSSProperties} from 'react';
import {Check,Star} from '@/components/ui/icons';
import {Window,Button} from '../ui/GameUI';
import {Bird,ItemArt} from './GameArt';
import {istanbulDay} from '@/lib/game/engine';
import {playHaptic} from '@/lib/game/haptics';
import type {Progress} from '@/lib/game/progress';
import {CALENDAR_CHESTS,giftHints,monthChests,monthKey,openChest,stampedDays} from '@/lib/game/reward-calendar';

const MONTHS=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const WEEKDAYS=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];
const GOAL=CALENDAR_CHESTS.at(-1)!.at;

/** Monday-first month grid; leading cells are blank so weekdays line up. */
function monthGrid(month:string){
 const [y,m]=month.split('-').map(Number) as [number,number];
 const first=new Date(Date.UTC(y,m-1,1)),days=new Date(Date.UTC(y,m,0)).getUTCDate(),lead=(first.getUTCDay()+6)%7;
 return [...Array.from({length:lead},()=>null),...Array.from({length:days},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`)];
}

/** Yol sandığı: the same reward calendar and the same rules, shown as the courier's suitcase. */
export function RewardCalendar({progress,onProgress,onClose}:{progress:Progress;onProgress:(update:(p:Progress)=>Progress)=>void;onClose:()=>void}){
 const today=istanbulDay(),month=monthKey(today),monthIndex=Number(month.slice(5));
 const stamps=new Set(stampedDays(progress.calendar,month)),count=stamps.size,chests=monthChests(progress.calendar,month);
 const gifts=giftHints(progress.calendar),ready=chests.find(c=>c.ready),next=chests.find(c=>!c.opened&&!c.ready);
 const [justOpened,setJustOpened]=useState<number|null>(null);
 const open=(id:string,hints:number)=>{
  onProgress(p=>({...p,calendar:openChest(p.calendar,id,today)}));
  setJustOpened(hints);playHaptic('complete',progress.haptics);
 };
 const lead=justOpened?`+${justOpened} hediye ipucu senin!`:ready?'Sandığın açılmayı bekliyor':next?`${next.at-count} gün sonra ${next.at===GOAL?'büyük sandık':'sandık'}`:'Bu ayın sandıkları senin';
 const detail=justOpened?`Toplam ${gifts} hediye ipucun var.`:ready?`İçinde ${ready.hints} hediye ipucu var.`:next?`İçinde ${next.hints} hediye ipucu var.`:'Gelecek ay yenileri gelir.';
 return <Window title="Yol sandığı" className="travel-window kt-chest-window" onClose={onClose}
  footer={ready?<Button kind="play" onClick={()=>open(ready.id,ready.hints)}>Sandığı aç</Button>:undefined}>
  <div className="chest-stage" data-open={justOpened?true:undefined} data-ready={ready?true:undefined}>
   <ItemArt item={justOpened||ready?'suitcase-open':'suitcase'} key={justOpened??'kapali'}/>
   <div role="status"><b>{lead}</b><small>{detail}</small></div>
  </div>
  <ol className="chest-track" aria-label={`Bu ay ${count} gün damga`}>
   <i aria-hidden="true" style={{'--fill':Math.min(1,count/GOAL)} as CSSProperties}/>
   {chests.map(c=><li key={c.id} data-state={c.opened?'opened':c.ready?'ready':'waiting'}>
    <span aria-hidden="true">{c.opened?<Check/>:<ItemArt item="suitcase"/>}</span><b>{c.at} gün</b><small>{c.opened?'Açıldı':c.ready?'Hazır':`${c.hints} ipucu`}</small></li>)}
  </ol>
  <section className="travel-paper reward-month" aria-label={`${MONTHS[monthIndex-1]} takvimi`}>
   <header><h3>{MONTHS[monthIndex-1]}</h3><span>{stamps.has(today)?'Bugünün damgası alındı':'Bugün bir bölüm bitir, damganı al'}</span></header>
   <div className="reward-week" aria-hidden="true">{WEEKDAYS.map(d=><span key={d}>{d}</span>)}</div>
   <div className="reward-days" role="list">
    {monthGrid(month).map((day,i)=>day===null?<span key={'b'+i} aria-hidden="true"/>:
     <span key={day} role="listitem" data-ink={i%3} className={(stamps.has(day)?'is-stamped ':'')+(day===today?'is-today ':'')+(day>today?'is-future':'')}
      aria-label={`${Number(day.slice(8))} ${MONTHS[monthIndex-1]}${stamps.has(day)?', damga alındı':day===today?', bugün':''}`}>
      {stamps.has(day)?<Star aria-hidden="true"/>:Number(day.slice(8))}
     </span>)}
   </div>
  </section>
  <div className="travel-note"><Bird pose="wave"/><p><b>{gifts?`${gifts} hediye ipucun var`:'Hediye ipucu ne işe yarar?'}</b><small>Bir bölümde 3 ipucun bitince kullanılır, yıldızlarını etkilemez. Kaçırdığın gün sorun değil, damgalar ay içinde birikir.</small></p></div>
 </Window>;
}
