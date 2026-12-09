import {Capacitor,registerPlugin} from '@capacitor/core';
import {setGameCenterAdapter,linkGameCenterAccount,GAME_CENTER_ADOPT_KEY,type GameCenterAdapter} from '@/lib/platform/game-center';
import {appFetch} from '@/lib/platform/runtime';
import {readErasure} from '@/lib/auth/erasure-client';
export async function installNativeGameCenter(){
 if(Capacitor.getPlatform()!=='ios'||!Capacitor.isPluginAvailable('GameCenter'))return;
 const native=registerPlugin<GameCenterAdapter>('GameCenter');
 setGameCenterAdapter(native,{
  post:body=>appFetch('/api/game-center',{method:'POST',headers:{'Content-Type':'application/json'},body}),
  erased:()=>{try{return !!readErasure(localStorage)?.erased;}catch{return true;}},
  markAdopt:userId=>{try{sessionStorage.setItem(GAME_CENTER_ADOPT_KEY,userId);}catch{/* Merge is a convenience; cloud sync still keeps both copies. */}},
  refresh:()=>window.dispatchEvent(new Event('kt-auth-updated')),
 });
 try{const state=await native.status();if(state.configured&&!state.authenticated)await native.authenticate();}catch{/* Optional Apple service never blocks offline play. */}
 const retry=()=>{void linkGameCenterAccount();};
 retry();
 window.addEventListener('online',retry);window.addEventListener('kt-app-resume',retry);
}
