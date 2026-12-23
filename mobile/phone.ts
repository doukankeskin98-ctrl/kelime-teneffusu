import {Capacitor,registerPlugin} from '@capacitor/core';
import {setPhoneAdapter,type PhoneAdapter,type RoomCard} from '@/lib/platform/phone';
import {setPhoneComfort} from '@/lib/platform/comfort';
import type {Letter} from '@/lib/game/today';
/** iOS only. The card and the room go to one plugin, the letters to the one that owns the notification choice. */
export function installPhone(){
 if(Capacitor.getPlatform()!=='ios'||!Capacitor.isPluginAvailable('GamePhone'))return;
 const phone=registerPlugin<Omit<PhoneAdapter,'letters'>&{room:(options:RoomCard)=>Promise<unknown>;comfort:()=>Promise<unknown>;addListener:(name:'comfort',on:(value:unknown)=>void)=>Promise<unknown>}>('GamePhone');
 void phone.addListener('comfort',setPhoneComfort).catch(()=>{});
 void phone.comfort().then(setPhoneComfort).catch(()=>{/* An older shell keeps the game's own settings. */});
 const mail=Capacitor.isPluginAvailable('GameEngagement')?registerPlugin<{setLetters:(options:{letters:Letter[]})=>Promise<unknown>}>('GameEngagement'):null;
 // The page can start again without the app doing so; a room card from before has nobody left to update it.
 void phone.closeRoom().catch(()=>{});
 setPhoneAdapter({today:o=>phone.today(o),clear:()=>phone.clear(),room:o=>phone.room(o),closeRoom:()=>phone.closeRoom(),letters:async o=>{await mail?.setLetters(o);}});
}
