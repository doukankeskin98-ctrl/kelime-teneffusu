import {Capacitor,registerPlugin} from '@capacitor/core';
import {setPhoneAdapter,type PhoneAdapter,type RoomCard} from '@/lib/platform/phone';
import type {Letter} from '@/lib/game/today';
/** iOS only. The card and the room go to one plugin, the letters to the one that owns the notification choice. */
export function installPhone(){
 if(Capacitor.getPlatform()!=='ios'||!Capacitor.isPluginAvailable('GamePhone'))return;
 const phone=registerPlugin<Omit<PhoneAdapter,'letters'>&{room:(options:RoomCard)=>Promise<unknown>}>('GamePhone');
 const mail=Capacitor.isPluginAvailable('GameEngagement')?registerPlugin<{setLetters:(options:{letters:Letter[]})=>Promise<unknown>}>('GameEngagement'):null;
 setPhoneAdapter({today:o=>phone.today(o),clear:()=>phone.clear(),room:o=>phone.room(o),closeRoom:()=>phone.closeRoom(),letters:async o=>{await mail?.setLetters(o);}});
}
