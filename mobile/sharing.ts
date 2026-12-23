import {Capacitor,registerPlugin} from '@capacitor/core';
import {setNativeSharing,type NativeSharing} from '@/lib/platform/sharing';
import {setNativePicture,type NativePicture} from '@/lib/platform/postcard-image';

export function installNativeSharing(){
 if(Capacitor.getPlatform()==='ios'&&Capacitor.isPluginAvailable('GameSharing')){
  const plugin=registerPlugin<NativeSharing&NativePicture>('GameSharing');
  setNativeSharing(plugin);setNativePicture(plugin);
 }
}
