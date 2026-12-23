import '@/lib/game/browser-compat';
import './language';
import {setEngagementAdapter,type EngagementAdapter} from '@/lib/platform/engagement';
import {browserProgressStore,setNativeProgressStore} from '@/lib/platform/progress-backup';
import {languageStore} from '@/lib/platform/language-storage';
import {TRIAL} from '@/lib/i18n/language';
import {attachIncomingLinks} from '@/lib/platform/incoming-links';
import {createRoot} from 'react-dom/client';
import {Capacitor,CapacitorHttp,registerPlugin} from '@capacitor/core';
import {App} from '@capacitor/app';
import {Haptics,ImpactStyle,NotificationType} from '@capacitor/haptics';
import {GameApp} from '@/components/game/App';
import {trackError} from '@/lib/game/telemetry';
import {releaseCatalogue} from '@/lib/studio/releases';
import {setNativeTransport,setGameActive,gameIsActive} from '@/lib/platform/runtime';
import {nativeApiTransport} from '@/lib/platform/native-transport';
import {nativeHaptics,type NativeHapticDriver} from '@/lib/platform/native-haptics';
import {setHapticsAdapter,stopHapticSelection} from '@/lib/game/haptics';
import {installNativeGameCenter} from './game-center';
import {installPhone} from './phone';
import {installNativeSharing} from './sharing';
import '@/app/game-styles.css';
import './native.css';
/** An invitation or a tap on our own widget. A board or a room on screen is never closed by a widget tap: the player is already where they want to be. */
const openRoute=(route:string)=>{
 if(!/[?&](?:oda|meydan|arkadas)=/.test(route)&&document.documentElement.dataset['playing'])return;
 history.replaceState(null,'',route);window.dispatchEvent(new PopStateEvent('popstate'));
};
if(TRIAL)setNativeProgressStore(languageStore(browserProgressStore()));
if(Capacitor.isNativePlatform()){
 if(Capacitor.isPluginAvailable('GameProgress')){
  const store=registerPlugin<{read(options:{keys:string[]}):Promise<{values:Record<string,string|null>}>;change(options:{expected:Record<string,string|null>;values:Record<string,string|null>}):Promise<{changed:boolean}>}>('GameProgress');
  setNativeProgressStore(languageStore({read:keys=>store.read({keys}).then(r=>r.values),change:(expected,values)=>store.change({expected,values}).then(r=>r.changed)}));
 }
 setNativeTransport(nativeApiTransport(options=>CapacitorHttp.request(options)));
 installNativeSharing();installPhone();
 if(Capacitor.getPlatform()==='ios'&&Capacitor.isPluginAvailable('GameEngagement'))setEngagementAdapter(registerPlugin<EngagementAdapter>('GameEngagement'));
 const driver=Capacitor.getPlatform()==='ios'&&Capacitor.isPluginAvailable('GameHaptics')
  ?registerPlugin<NativeHapticDriver>('GameHaptics')
  :{landing:()=>Haptics.impact({style:ImpactStyle.Light}),menu:()=>Haptics.impact({style:ImpactStyle.Light}),selectionStart:()=>Haptics.selectionStart(),selectionChanged:()=>Haptics.selectionChanged(),selectionEnd:()=>Haptics.selectionEnd(),word:()=>Haptics.impact({style:ImpactStyle.Medium}),complete:()=>Haptics.notification({type:NotificationType.Success})};
 setHapticsAdapter(nativeHaptics(driver,()=>gameIsActive()&&!document.hidden));
 void App.addListener('appStateChange',({isActive})=>{
  setGameActive(isActive);
  if(!isActive){stopHapticSelection();window.dispatchEvent(new Event('kt-progress-flush'));window.dispatchEvent(new Event('kt-sync-now'));window.dispatchEvent(new Event('blur'));}
  document.dispatchEvent(new Event('visibilitychange'));
  if(isActive){window.dispatchEvent(new Event('kt-sync-now'));window.dispatchEvent(new Event('kt-app-resume'));}
 });
 void App.addListener('pause',()=>window.dispatchEvent(new Event('kt-progress-flush')));
 window.addEventListener('kt-game-ready',()=>{void attachIncomingLinks({listen:receive=>App.addListener('appUrlOpen',event=>receive(event.url)),launch:()=>App.getLaunchUrl().then(value=>value??{})},openRoute,sessionStorage).catch(()=>{/* The game remains playable without invitation metadata. */});},{once:true});
 document.documentElement.dataset['nativeApp']='true';
}
const catalogue=releaseCatalogue();
createRoot(document.getElementById('root')!,{onUncaughtError:error=>{trackError(error);(window as Window&{kelimeBootFailed?:()=>void}).kelimeBootFailed?.();}}).render(<GameApp releases={catalogue.chapters} releaseCounts={catalogue.themeCounts}/>);

if(Capacitor.isNativePlatform()&&!TRIAL)requestAnimationFrame(()=>{void installNativeGameCenter();});
