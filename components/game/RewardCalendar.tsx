'use client';
import {useState} from 'react';
import {Check,Gift,Lightbulb} from 'lucide-react';
import {Window,Section} from '../ui/GameUI';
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

export function RewardCalendar({progress,onProgress,onClose}:{progress:Progress;onProgress:(update:(p:Progress)=>Progress)=>void;onClose:()=>void}){
 const today=istanbulDay(),month=monthKey(today),[year,monthIndex]=month.split('-').map(Number) as [number,number];
 const stamps=new Set(stampedDays(progress.calendar,month)),count=stamps.size,chests=monthChests(progress.calendar,month);
 const gifts=giftHints(progress.calendar),next=chests.find(c=>!c.opened&&!c.ready);
 const [justOpened,setJustOpened]=useState<string|null>(null);
 const open=(id:string)=>{
  onProgress(p=>({...p,calendar:openChest(p.calendar,id,today)}));
  setJustOpened(id);playHaptic('complete',progress.haptics);
 };
 const status=stamps.has(today)?'Bugünün damgası alındı.':'Bugün bir bölüm bitir, damganı al.';
 return <Window title="Ödül takvimi" className="reward-calendar" onClose={onClose}>
  <div className="reward-summary" role="status">
   <div><b>{MONTHS[monthIndex-1]} {year}</b><small>{status}</small></div>
   <span className="reward-count" aria-label={`Bu ay ${count} gün damga`}><b>{count}</b><small>gün</small></span>
  </div>
  <div className="reward-track" aria-hidden="true">
   <i style={{width:`${Math.min(100,count/GOAL*100)}%`}}/>
   {chests.map(c=><span key={c.id} className={c.opened?'is-opened':c.ready?'is-ready':''} style={{left:`${c.at/GOAL*100}%`}}><Gift/></span>)}
  </div>
  <div className="reward-month" role="group" aria-label={`${MONTHS[monthIndex-1]} takvimi`}>
   <div className="reward-week" aria-hidden="true">{WEEKDAYS.map(d=><span key={d}>{d}</span>)}</div>
   <div className="reward-days" role="list">
    {monthGrid(month).map((day,i)=>day===null?<span key={'b'+i} aria-hidden="true"/>:
     <span key={day} role="listitem" className={(stamps.has(day)?'is-stamped ':'')+(day===today?'is-today ':'')+(day>today?'is-future':'')}
      aria-label={`${Number(day.slice(8))} ${MONTHS[monthIndex-1]}${stamps.has(day)?', damga alındı':day===today?', bugün':''}`}>
      {stamps.has(day)?<Check aria-hidden="true"/>:Number(day.slice(8))}
     </span>)}
   </div>
  </div>
  <Section title="SANDIKLAR">
   <div className="kt-group">
    {chests.map(c=><div key={c.id} className={'kt-row reward-chest'+(c.ready?' is-ready':'')+(justOpened===c.id?' is-revealed':'')}>
     <span className="kt-icon"><Gift aria-hidden="true"/></span>
     <span className="kt-label"><b>{c.at} gün</b><small>{c.hints} hediye ipucu</small></span>
     {justOpened===c.id?<span className="reward-gain" role="status">+{c.hints} ipucu</span>:c.opened?<span className="reward-done"><Check aria-hidden="true"/>Açıldı</span>
      :c.ready?<button type="button" className="kt-btn kt-primary reward-open" onClick={()=>open(c.id)}>Aç</button>
      :<span className="reward-left">{c.at-count} gün kaldı</span>}
    </div>)}
   </div>
  </Section>
  <div className="reward-gifts">
   <span className="kt-icon"><Lightbulb aria-hidden="true"/></span>
   <p><b>{gifts} hediye ipucun var</b><small>Bir bölümde 3 ipucun bitince kullanılır. Yıldızlarını etkilemez.</small></p>
  </div>
  {next&&<p className="reward-note">Her ay sandıklar yenilenir. Kaçırdığın gün sorun değil; damgalar ay içinde birikir.</p>}
 </Window>;
}
