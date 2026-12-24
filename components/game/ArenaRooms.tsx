'use client';
import {LOCALE} from '@/lib/i18n/language';
import {useEffect,useState,type ReactNode} from 'react';
import {ArrowRight,RefreshCw} from '@/components/ui/icons';
import {Button,Notice,Window} from '@/components/ui/GameUI';
import {RULES_COPY} from '@/lib/game/rules-copy';
import {getApi} from './common';
import {BirdState} from './BirdState';
import {PlayerFace} from './MatchVersus';

/** A room of your own: open one, or walk into a friend's with its code. */
export function PrivateRoomWindow({busy,online,code,error,preferences,onCode,onCreate,onJoin,onClose}:{busy:boolean;online:boolean;code:string;error:string;preferences:ReactNode;onCode:(code:string)=>void;onCreate:()=>void;onJoin:()=>void;onClose:()=>void}){
 return <Window title="Özel oda" surface="arena" className="travel-window" onClose={onClose} footer={<Button kind="play" disabled={busy||!online} onClick={onCreate}>{busy?'Oda hazırlanıyor…':'Özel oda aç'}</Button>}>
  <p className="travel-line">Odanı aç, davet bağlantısını arkadaşlarına yolla.</p>
  {preferences}
  <form className="kt-code-form" onSubmit={e=>{e.preventDefault();if(online)onJoin();}}><label htmlFor="room-code">Arkadaşının oda kodu</label><div><input id="room-code" placeholder="8 karakter" maxLength={8} autoCapitalize="characters" autoComplete="off" value={code} onChange={e=>onCode(e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,''))}/><button className="kt-go" type="submit" aria-label="Odaya katıl" disabled={code.length!==8||busy||!online}><ArrowRight size={22}/></button></div></form>
  {error&&<p className="error-box" role="alert">{error}</p>}
  <p className="travel-line">Herkes hazır olunca oda sahibi başlatır. Özel maçlar dereceni ve haftalık yarışı değiştirmez.</p>
 </Window>;
}

export interface RankingsData {day:string;daily:{nickname:string;duration:number}[];arena:{nickname:string;played:number;wins:number;score:number;rating:number}[]}
export function useRankings(){
 const [data,setData]=useState<RankingsData|null>(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const c=new AbortController();getApi<RankingsData>('?action=rankings',c.signal).then(value=>{if(!c.signal.aborted){setData(value);setFailed(false);}}).catch(e=>{if(!c.signal.aborted&&e.name!=='AbortError')setFailed(true);});return ()=>c.abort();},[attempt]);
 return {data,failed,retry:()=>{setFailed(false);setAttempt(n=>n+1);}};
}
export function RankingsWindow({onDuel,onClose}:{onDuel:()=>void;onClose:()=>void}){
 const {data,failed,retry}=useRankings();
 return <Window title="Sıralama" surface="arena" className="travel-window" onClose={onClose} footer={<Button kind="play" onClick={onDuel}>Dereceli düello</Button>}>
  <p className="travel-line">Bu liste yalnız dereceli düellolarla değişir.</p>
  {failed?<BirdState pose="sad" title="Sıralama gelmedi" action={<Button onClick={retry}><RefreshCw size={19} aria-hidden="true"/>Yeniden dene</Button>}>Bağlantını kontrol edip bir daha bakalım.</BirdState>
  :!data?<Notice running>Sıralama yükleniyor…</Notice>
  :data.arena.length===0?<BirdState pose="spyglass" title="Liste seni bekliyor">İlk dereceli düelloyu sen oyna, ilk sıraya sen yazıl.</BirdState>
  :<div className="league-sheet"><ol className="league-list" aria-label="Derece sıralaması">{data.arena.map((p,i)=><li key={i} className="league-row"><em>{i+1}</em><PlayerFace name={p.nickname} seat={(i+1)%4} mine={false}/><b>{p.nickname}<small>{p.played} düello</small></b><strong>{p.rating.toLocaleString(LOCALE)}<span className="sr-only"> puan</span></strong></li>)}</ol></div>}
 </Window>;
}

/** The rules in five short cards; during a match they speak about this very board. */
export function ArenaRulesWindow({match,onClose}:{match?:{shared:boolean;rounds?:string};onClose:()=>void}){
 const cards:[string,string][]=[
  ['Aynı anda başlayın',`Herkes aynı kelimeleri arar. Süre 120 saniye.${match?.rounds?' '+match.rounds:''}`],
  ['Ortak tahta',match?match.shared?'Bu maçta tahta ortak: kelimeyi ilk çizen kapar, kelime herkeste onun renginde görünür.':'Bu maçta herkes kendi tahtasında oynuyor; bütün kelimeleri ilk bulan kazanır.'
   :'2–4 kişilik maçta kelimeyi ilk çizen kapar, kelime herkeste onun renginde görünür. Kapalıysa ya da maç daha kalabalıksa herkes kendi tahtasında oynar. Seçimi odayı kuran yapar; hızlı eşleşte aynı seçimi yapanlar buluşur.'],
  ['Puan','Her kelime 100 puan, üstüne harf başına 10. Altın Kelime açıkken işaretli kelime iki kat yazar. Süre dolunca en yüksek puan kazanır, eşitse beraberlik olur. Yanlış çizim puan götürmez.'],
  ['Gizli kelimeler',RULES_COPY.masked],
  ['Derece ve haftalık yarış','Derecen yalnız iki kişilik dereceli düelloda değişir. Haftalık yarışa düello puanın tam, hızlı maç puanın yarım yazılır. Özel odalar ikisini de değiştirmez.'],
  ['Adil yarış','İpucu ve satın alınan avantaj yok. Bağlantın kesilirse süre devam eder, dönünce kaldığın yerden oynarsın.'],
 ];
 return <Window title="Arena kuralları" surface="arena" className="travel-window arena-rules-window" onClose={onClose} footer={<Button onClick={onClose}>{match?'Oyuna dön':'Anladım'}</Button>}>
  {match&&<p className="travel-line">Kurallar açıkken süre devam ediyor.</p>}
  {cards.map(([title,text])=><section key={title} className="travel-paper"><h3>{title}</h3><p>{text}</p></section>)}
 </Window>;
}
