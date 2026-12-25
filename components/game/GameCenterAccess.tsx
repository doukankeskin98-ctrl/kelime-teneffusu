'use client';
import {useEffect,useState} from 'react';
import {Gamepad2} from '@/components/ui/icons';
import {Group,Row,Section} from '../ui/GameUI';
import {gameCenterStatus,openGameCenter} from '@/lib/platform/game-center';
/** The answer appears inside the row, so it can never end up below the fold of the settings window. */
export function GameCenterAccess(){
 const [configured,setConfigured]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{let active=true;void gameCenterStatus().then(state=>{if(active)setConfigured(state.configured);});return ()=>{active=false;};},[]);
 if(!configured)return null;
 const open=async()=>{
  if(busy)return;
  setBusy(true);setMessage('');
  const {status}=await openGameCenter();
  setBusy(false);
  if(!['opened','authenticated','cancelled'].includes(status))setMessage(status==='signedOut'?'iPhone ayarlarından Game Center hesabını açabilirsin.':'Game Center şu anda açılamadı. Oyuna devam edebilirsin.');
 };
 return <Section><Group><Row icon={<Gamepad2/>} title="Game Center" note={busy?'Bağlanıyor…':message||'Madalyaların ve sıralaman'} onClick={()=>void open()}/></Group><span className="sr-only" role="status">{message}</span></Section>;
}
