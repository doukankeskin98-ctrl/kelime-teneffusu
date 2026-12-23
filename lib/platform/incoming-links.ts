import {GAME_ORIGIN} from './runtime.ts';

/** Invitations only. Never navigate the WebView to a supplied remote page. */
export function invitationRoute(raw:string):string|null {
 try {
  const url=new URL(raw);
  if(url.origin!==GAME_ORIGIN||url.username||url.password||url.pathname!=='/')return null;
  const kinds=['oda','meydan','arkadas'] as const;
  const present=kinds.filter(key=>url.searchParams.has(key));
  if(present.length!==1)return null;
  const key=present[0]!,values=url.searchParams.getAll(key),code=values[0]?.toUpperCase()??'';
  if(values.length!==1||!(key==='oda'?/^[A-HJ-NP-Z2-9]{8}$/:/^[A-HJ-NP-Z2-9]{10}$/).test(code))return null;
  return '/?sekme=arena&'+key+'='+code;
 }catch{return null;}
}

/** Taps on our own widget and Lock Screen card. Three fixed doors; anything else is ignored. */
export function phoneRoute(raw:string):string|null {
 const door=/^kelimeteneffusu:\/\/(yolculuk|sandik|arena)\/?$/.exec(raw)?.[1];
 return door==='sandik'?'/?ac=sandik':door==='arena'?'/?sekme=arena':door?'/?sekme=kesfet':null;
}

const HANDLED='kt-launch-link';
/** Attach the retained warm-event listener before querying the cold URL. A later
 * event wins over a stale getLaunchUrl response; repeated future invites work. */
export async function attachIncomingLinks(port:{listen:(receive:(url:string)=>void)=>Promise<{remove:()=>Promise<void>}>;launch:()=>Promise<{url?:string}>},navigate:(route:string)=>void,session?:Pick<Storage,'getItem'|'setItem'>){
 let generation=0,closed=false;
 const receive=(url:string)=>{if(closed)return;generation++;const route=invitationRoute(url)??phoneRoute(url);if(route)navigate(route);};
 const listener=await port.listen(receive);
 try{const launch=await port.launch();if(!closed&&generation===0&&launch.url){
  // The system keeps answering with the same launch address: after a reload (a language change) the door was already opened.
  let handled:string|null=null;try{handled=session?.getItem(HANDLED)??null;session?.setItem(HANDLED,launch.url);}catch{/* Opening it twice is better than not at all. */}
  if(handled!==launch.url)receive(launch.url);
 }}catch{/* Warm invitations still work when launch metadata is unavailable. */}
 return ()=>{closed=true;void listener.remove();};
}
