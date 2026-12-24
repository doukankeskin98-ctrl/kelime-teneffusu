'use client';
import {LOCALE} from '@/lib/i18n/language';
import {PlayerSafety} from './PlayerSafety';
import {inviteLink,shareMessage,shareSucceeded} from '@/lib/platform/sharing';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,Check,RefreshCw,Swords,Trash2,Trophy,UserPlus,Users} from '@/components/ui/icons';
import {Button,Group,Notice,Row,RowGroup,Segmented,Tile,Window} from '@/components/ui/GameUI';
import type {SocialOverview} from '@/lib/game/social';
import type {RoomView} from '@/lib/game/server';
import {IN_LANGUAGE,playerName} from '@/lib/i18n/play-language';
import {api,getSocial,Modal,shareLink,socialApi} from './common';
import {track} from '@/lib/game/telemetry';
import {BirdState} from './BirdState';
import {Bird} from './GameArt';
export function Friends({authenticated,onLogin,invitation='',onDuel,onChallenge,onClose}:{authenticated:boolean;onLogin:()=>void;invitation?:string;onDuel:()=>void;onChallenge:()=>void;onClose:()=>void}){
 const [data,setData]=useState<SocialOverview|null>(null),[error,setError]=useState(''),[refreshError,setRefreshError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(authenticated),[code,setCode]=useState(''),[name,setName]=useState(''),[remove,setRemove]=useState<{id:string;nickname:string}|null>(null),[join,setJoin]=useState(invitation),[search,setSearch]=useState(''),[view,setView]=useState<'team'|'league'|'history'>('team'),[roomInvite,setRoomInvite]=useState<{room:RoomView;name:string}|null>(null),[codeOpen,setCodeOpen]=useState(!!invitation);
 const active=useRef(true),lock=useRef(false),readId=useRef(0),shareContext=useRef('');
 shareContext.current=code?'arkadas:'+code:roomInvite?'oda:'+roomInvite.room.code:'';
 useEffect(()=>{active.current=true;return ()=>{active.current=false;readId.current++;};},[]);
 const refresh=async()=>{const id=++readId.current;setLoading(true);setRefreshError('');try{const next=await getSocial<SocialOverview>();if(active.current&&id===readId.current)setData(next);}catch{if(active.current&&id===readId.current)setRefreshError('Ekibine şu an ulaşılamadı. Yeniden deneyebilirsin.');}finally{if(active.current&&id===readId.current)setLoading(false);}};
 useEffect(()=>{if(!authenticated){setData(null);setLoading(false);return;}void refresh();},[authenticated]);
 useEffect(()=>{if(!invitation)return;setJoin(invitation);const c=new AbortController();getSocial<{nickname:string}>('?action=invitation&code='+invitation,c.signal).then(r=>{if(active.current)setName(r.nickname);}).catch(e=>{if(active.current&&e.name!=='AbortError')setError(e.message);});return ()=>c.abort();},[invitation]);
 const action=async(work:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');try{await work();}catch(e){if(active.current)setError((e as Error).message);}finally{lock.current=false;if(active.current)setBusy(false);}};
 const invite=()=>{if(!authenticated){onLogin();return;}void action(async()=>{const result=await socialApi<{code:string}>('invite');if(!active.current)return;setCode(result.code);setNotice('Davetin hazır. Bağlantıyı paylaş veya kodu arkadaşına ver.');});};
 const share=async(title:string,url:string)=>{const stamp=shareContext.current;setNotice('');const result=await shareLink(title,url);if(!active.current||stamp!==shareContext.current||result==='busy')return;setNotice(shareMessage(result));if(shareSucceeded(result))track('invite_share');};
 const accept=()=>{if(!authenticated){onLogin();return;}void action(async()=>{const result=await socialApi<{nickname:string}>('accept',{code:join});if(!active.current)return;setNotice(`${result.nickname} ekibine katıldı.`);setJoin('');setName('');await refresh();});};
 const roomFor=(nickname:string)=>{if(!authenticated){onLogin();return;}void action(async()=>{const room=await api<RoomView>('enter',{kind:'friend',...IN_LANGUAGE});if(active.current)setRoomInvite({room,name:nickname});});};
 const friends=data?.friends.filter(f=>f.nickname.toLocaleLowerCase(LOCALE).includes(search.toLocaleLowerCase(LOCALE)))??[];
 const tabs=data?[{id:'team' as const,label:`Ekibim · ${data.friends.length}`},{id:'league' as const,label:'Bu hafta'},{id:'history' as const,label:'Maç geçmişi'}]:[];
 const alone=!!data&&data.friends.length===0;
 return <Window title="Arkadaşlarım" surface="arena" className="travel-window friends-window" onClose={onClose}>
 {!authenticated?<BirdState pose="wave" title="Arkadaşlarınla birlikte oyna" action={<Button kind="play" onClick={onLogin}>Oyuncu profilimi aç</Button>}>Önce kendine bir ad seç. Arkadaşlık, karşı taraf kabul edince kurulur.</BirdState>:<>
 {alone?<BirdState pose="spyglass" title="Ufukta kimse yok" action={<Button kind="play" disabled={busy} onClick={invite}>Davet gönder</Button>}>Bir arkadaşını çağır; aynı tahtada kapışın, kelimeyi ilk gören kapsın.</BirdState>:<Button disabled={busy} onClick={invite}><UserPlus size={20} aria-hidden="true"/>Arkadaş ekle</Button>}
 {name&&<Group><Row icon={<UserPlus/>} title={`${name} seni davet etti`} note="Kabul edince aynı ekipte olursunuz." end={<Button kind="secondary" className="friend-accept" disabled={busy} onClick={accept}><Check size={18} aria-hidden="true"/>Kabul et</Button>}/></Group>}
 {alone&&!codeOpen?<Button kind="secondary" onClick={()=>setCodeOpen(true)}>Kodla ekle</Button>:<form className="kt-code-form" onSubmit={e=>{e.preventDefault();accept();}}><label htmlFor="friend-invite-code">Davet kodun var mı?</label><div><input id="friend-invite-code" placeholder="10 karakter" value={join} maxLength={10} autoComplete="off" autoCapitalize="characters" onChange={e=>setJoin(e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,'').slice(0,10))}/><button className="kt-go" aria-label="Arkadaş kodunu kabul et" disabled={busy||join.length!==10}><ArrowRight size={22}/></button></div></form>}
 <div className="kt-tiles"><Tile icon={<Swords/>} tone="blue" title="Özel oda aç" note="Arkadaşınla aynı anda" disabled={busy} onClick={()=>roomFor('')}/><Tile icon={<Trophy/>} tone="gold" title="Meydan okuma" note="Arkadaşın sonra oynasın" disabled={busy} onClick={onChallenge}/></div>
 {notice&&<p className="kt-notice" role="status"><Check aria-hidden="true"/>{notice}</p>}{error&&<p className="error-box" role="alert">{error}</p>}{refreshError&&<div className="error-box" role="alert">{refreshError}<button className="text-button" disabled={loading} onClick={()=>void refresh()}>Yeniden dene</button></div>}
 {loading&&!data?<Notice running>Ekibin yükleniyor…</Notice>:data&&<>
 {alone?data.history.length>0&&<MatchHistory history={data.history}/>:<><Segmented label="Ekip görünümü" items={tabs} value={view} onChange={setView}/>
 <div role="tabpanel" id={'collection-panel-'+view} aria-labelledby={'collection-tab-'+view} className="friends-panel">
 {view==='team'&&(<>
  <input className="kt-search" type="search" aria-label="Arkadaş ara" placeholder="Ekibinde ara" value={search} onChange={e=>setSearch(e.target.value)}/>
  {friends.length===0?<p className="friends-none">Bu isimle bir arkadaş bulunamadı.</p>:<Group>{friends.map((f,i)=><Row key={f.id} icon={<span className={'friend-initial tone-'+i%4}>{f.nickname.slice(0,1)}</span>} title={f.nickname} note={`${f.rating} Arena puanı`} end={<span className="friend-actions"><button className="kt-go" disabled={busy} aria-label={`${f.nickname} için oda daveti hazırla`} onClick={()=>roomFor(f.nickname)}><Swords size={19}/></button><PlayerSafety id={f.id} name={f.nickname} onChanged={()=>void refresh()}/><button className="icon-button subtle" disabled={busy} aria-label={`${f.nickname} kişisini arkadaşlardan çıkar`} onClick={()=>setRemove(f)}><Trash2 size={17}/></button></span>}/>)}</Group>}</>)}
 {view==='league'&&<RowGroup title="Arkadaşlar arasında bu hafta"><>{data.weekly.map((p,i)=><Row key={i} icon={<span className={'friend-initial place-'+Math.min(i,3)}>{i+1}</span>} title={p.you?`${p.nickname} · Sen`:p.nickname} note={`${p.played} düello`} end={<b className="friend-score">{p.wins}<small>galibiyet</small></b>}/>)}</></RowGroup>}
 {view==='league'&&<p className="friends-none">{data.weekly.every(p=>p.played===0)?'Bu haftanın ilk düellosu sizi bekliyor.':'Pazartesi yenilenir. Gerçek Arena sonuçları.'}</p>}
 {view==='history'&&<MatchHistory history={data.history}/>}
 </div></>}
 <Button kind="text" disabled={loading||busy} onClick={()=>void refresh()}><RefreshCw size={18} className={loading?'spin':''} aria-hidden="true"/>Listeyi yenile</Button>
 </>}</>}
 {code&&<Window title="Ekibine birini çağır" surface="arena" className="travel-window" onClose={()=>setCode('')} footer={<Button kind="play" onClick={()=>void share('Kelime Teneffüsü’nde arkadaş olalım!',inviteLink('arkadas',code))}>Davet bağlantısını paylaş</Button>}>
  <CodeLetter label="ARKADAŞ DAVET KODUN" code={code}>7 gün geçerli · Kabul edilince arkadaş olursunuz.</CodeLetter>
  <p className="travel-line">Arkadaşın bu kodu Arkadaşlar ekranına da yazabilir.</p>{notice&&<p className="kt-notice" role="status"><Check aria-hidden="true"/>{notice}</p>}
 </Window>}
 {roomInvite&&(roomInvite.room.kind==='friend'&&roomInvite.room.phase==='waiting'?<Window title="Düello odan hazır" surface="arena" className="travel-window" onClose={()=>setRoomInvite(null)} footer={<><Button kind="play" onClick={()=>void share('Kelime Teneffüsü’nde bir düelloya var mısın?',inviteLink('oda',roomInvite.room.code))}>Oda davetini paylaş</Button><Button kind="text" onClick={()=>{setRoomInvite(null);onDuel();}}>Odaya geç</Button></>}>
  <CodeLetter label="ÖZEL ODA KODUN" code={roomInvite.room.code}>{roomInvite.name?`${roomInvite.name} ile bağlantıyı paylaş. Katıldığında birlikte hazır olun.`:'Bağlantıyı arkadaşınla paylaş. Katıldığında birlikte hazır olun.'}</CodeLetter>
  <p className="travel-line">Davet otomatik gönderilmez. Bağlantıyı sen paylaşırsın.</p>{notice&&<p className="kt-notice" role="status"><Check aria-hidden="true"/>{notice}</p>}
 </Window>:<Window title="Devam eden bir odan var" surface="arena" className="travel-window" onClose={()=>setRoomInvite(null)} footer={<Button kind="play" onClick={()=>{setRoomInvite(null);onDuel();}}>Odaya geç</Button>}>
  <p className="travel-line">Yeni oda açmadan önce mevcut odana dönüp maçı tamamlayabilir veya odadan ayrılabilirsin.</p>
 </Window>)}
 {remove&&<Modal title="Arkadaş listesinden çıkarılsın mı?" onClose={()=>setRemove(null)}><p>{remove.nickname} ile arkadaş bağlantınız kaldırılacak. Oyun sonuçların korunur.</p><div className="button-row"><button className="button secondary" onClick={()=>setRemove(null)}>Vazgeç</button><button className="button primary" disabled={busy} onClick={()=>void action(async()=>{await socialApi('remove',{friendId:remove.id});if(!active.current)return;setRemove(null);setNotice('Arkadaş bağlantısı kaldırıldı.');await refresh();})}>Arkadaşlıktan çıkar</button></div></Modal>}
 </Window>;
}
/** A code to pass on, on the bird's letter paper. */
function CodeLetter({label,code,children}:{label:string;code:string;children:ReactNode}){return <section className="travel-paper challenge-letter is-code"><Bird pose="fly"/><small>{label}</small><strong>{code}</strong><p>{children}</p></section>;}
export function MatchHistory({history}:{history:SocialOverview['history']}){return history.length===0?<BirdState small pose="spyglass" title="Henüz düello yok">Tamamladığın maçların skorlarını buraya getiririm.</BirdState>:<RowGroup title="Son düelloların"><>{history.map(h=><Row key={h.roomId} icon={<span className={'friend-initial '+(h.win?'win':h.opponentWin?'loss':'draw')}>{h.win?'G':h.opponentWin?'M':'B'}</span>} title={h.opponent?playerName(h.opponent):'Rakip'} note={new Intl.DateTimeFormat(LOCALE,{day:'numeric',month:'short',timeZone:'Europe/Istanbul'}).format(new Date(h.created))} end={<b className="friend-score">{h.score}:{h.opponentScore??0}</b>}/>)}</></RowGroup>;}
