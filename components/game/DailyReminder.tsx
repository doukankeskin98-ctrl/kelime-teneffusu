'use client';
import {useEffect,useState,useRef} from 'react';
import {DAILY_PUZZLE_ENABLED} from '@/lib/game/features';
import {Toggle} from '../ui/GameUI';
import {Bell} from '@/components/ui/icons';
import {reminderStatus,setDailyReminder,dismissReminderOffer,type ReminderState} from '@/lib/platform/engagement';
export function DailyReminder({offer=false}:{offer?:boolean}){
 const mounted=useRef(true),generation=useRef(0),lock=useRef(false);
 const [state,setState]=useState<ReminderState|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{mounted.current=true;const refresh=()=>{if(lock.current)return;const ticket=++generation.current;void reminderStatus().then(value=>{if(mounted.current&&ticket===generation.current)setState(value);});};refresh();window.addEventListener('kt-app-resume',refresh);return ()=>{mounted.current=false;window.removeEventListener('kt-app-resume',refresh);};},[]);
 if(!state?.available||(offer&&(state.offered||state.enabled)))return null;
 const change=async()=>{if(lock.current)return;lock.current=true;generation.current++;setBusy(true);setError('');try{const value=await setDailyReminder(!state.enabled);if(mounted.current)setState(value);}catch{if(mounted.current)setError('Hatırlatma ayarlanamadı. Yeniden deneyebilirsin.');}finally{lock.current=false;if(mounted.current)setBusy(false);}};
 const note=state.permission==='denied'?'iPhone Ayarları → Bildirimler’den açabilirsin.':'Akşam 19.00 · Sessiz · En çok üç tane';
 return <div className="daily-reminder">{offer?<><button type="button" className="comfort-setting" disabled={busy||state.permission==='denied'} onClick={()=>void change()}><Bell/><span><b>{DAILY_PUZZLE_ENABLED?'Yeni bulmacayı hatırlat':'Günlük damganı hatırlat'}</b><small>{note}</small></span></button><button className="text-button" onClick={()=>{setState({...state,offered:true});void dismissReminderOffer();}}>Şimdi değil</button></>:<Toggle icon={<Bell/>} title="Kırlangıç mektupları" note={note} checked={state.enabled} disabled={busy||state.permission==='denied'} onChange={()=>void change()}/>}
 {error&&<p role="status">{error}</p>}</div>;
}
