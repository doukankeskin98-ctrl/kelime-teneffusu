// Local visual entry only. All player state and room responses are synthetic.
import {createRoot} from 'react-dom/client';
import {WorldWelcome} from '@/components/game/WorldWelcome';
import {Arena} from '@/components/game/Arena';
import {StoryResult} from '@/components/game/StoryExperience';
import {SideResult} from '@/components/game/SideResult';
import {Modal} from '@/components/game/common';
import {MAIN_JOURNEY} from '@/lib/game/main-journey';
import {journeyBoard} from '@/lib/game/content';
import {LIVING_STORIES} from '@/lib/game/story-content';
import {emptyProgress} from '@/lib/game/progress';
import {setNativeTransport} from '@/lib/platform/runtime';
import type {RoomView} from '@/lib/game/server';
import '@/app/game-styles.css';
import '@/mobile/native.css';

const id=location.hash.slice(1);
const noop=()=>{};
const progress=emptyProgress();
const save={strokes:[],hints:0,elapsed:38,complete:true,stars:3};
const chapter=MAIN_JOURNEY[6]!.chapter;
const scene='stadium';
const resultClass='achievement-modal celebration-outcome scene-result berrak-result ordinary-outcome';
// Finished variants: duel win, loss and draw; a six-player group where you finish fourth; a group win.
function arenaFixture():RoomView{
 const {placements,...board}=journeyBoard(chapter);
 const done=id.startsWith('arena-result'),now=Date.now(),starts=done?now-125000:now+3200;
 const base={ready:true,online:true,rematch:false,left:false};
 const total=board.targets.length,make=(n:string,name:string,count:number,score:number,rank:number)=>({...base,id:n,name,count:Math.min(total,Math.round(count*total/6)),score,rank});
 const variant=id.replace('arena-result','')||'-galibiyet';
 const group=variant.startsWith('-grup')||variant==='-kalabalik';
 const players=variant==='-yenilgi'?[make('local-b','Defne',4,560,1),make('local-a','Oyuncu A',2,280,2)]
  :variant==='-berabere'?[make('local-a','Oyuncu A',3,420,1),make('local-b','Defne',3,420,1)]
  :variant==='-grup'?[make('p1','Defne',5,720,1),make('p2','Mehmet Can',4,610,2),make('p3','Zeynep',4,540,3),make('local-a','Oyuncu A',3,410,4),make('p5','Ali',2,250,5),{...make('p6','Selin',1,120,6),left:true}]
  :variant==='-kalabalik'?Array.from({length:16},(_,i)=>make(i===14?'local-a':'p'+i,i===14?'Oyuncu A':['Defne','Mehmet Can','Zeynep','Ali','Selin','Emre','Ayşe','Kerem','Elif','Mert','Deniz','Ece','Can','Naz','Arda','Bora'][i]!,6-Math.floor(i/3),900-i*40,i+1))
  :variant==='-grup-ilk'?[make('local-a','Oyuncu A',6,860,1),make('p2','Mehmet Can',4,610,2),make('p3','Zeynep',4,540,3),make('p5','Ali',2,250,4),make('p6','Selin',1,120,5)]
  :[make('local-a','Oyuncu A',4,560,1),make('local-b','Defne',2,280,2)];
 const me=players.find(p=>p.id==='local-a')!,winner=variant==='-berabere'?null:players[0]!.id;
 const opponent=players.find(p=>p.id!=='local-a')!;
 const series=group?{rounds:3,players:players.map((p,i)=>({id:p.id,name:p.name,played:3,wins:i===0?2:i===3?1:0,draws:0,score:p.score,rank:i===0?1:i===3?2:3,active:!p.left}))}
  :{rounds:3,players:[{id:'local-a',name:'Oyuncu A',played:3,wins:2,draws:0,score:900,rank:1,active:true},{id:'local-b',name:'Defne',played:3,wins:1,draws:0,score:800,rank:2,active:true}]};
 return {id:'local-room',code:'ABCD2345',kind:group?'quick':'friend',mode:group?'group':'duel',phase:done?'finished':'active',starts,ends:starts+120000,serverNow:now,
  board,themeId:chapter.themeId,round:3,revision:1,reason:done?(variant==='-galibiyet'?'Tüm kelimeler bulundu':'Süre doldu'):'',winner:done?winner:null,golden:null,
  ...(done?{series,nextRoundKind:'clue' as const}:{}),
  you:{...me,strokes:done?placements.slice(0,me.count):[]},opponent,players};
}
function Screen(){
 if(id==='world-welcome')return <WorldWelcome config={{journey:chapter.id,level:0,themeId:chapter.themeId}} onBack={noop} onPlay={noop}/>;
 if(id==='story-finish')return <Modal className={resultClass+' journey-outcome'} title="Tebrikler!" scene={LIVING_STORIES[0]!.scene} onClose={noop}><StoryResult story={LIVING_STORIES[0]!} save={save}/></Modal>;
 if(id==='medal-record')return <Modal className={resultClass+' journey-outcome'} title="Tebrikler!" scene={scene} onClose={noop}><SideResult scene={scene} name="Hayvanlar" pieces={[true,true,false,false,false,false]} current={1} save={save} improved best={{...save,elapsed:52}}/></Modal>;
 if(id.startsWith('arena-result')||id==='arena-countdown'){
  const room=arenaFixture();
  setNativeTransport(async(url,init)=>init?.method==='POST'||!url.startsWith('/api/game?')?new Response('{}',{status:404}):Response.json(room));
  return <Arena authenticated ownerId={room.you.id} onLogin={noop} progress={progress} onProgress={noop} practice={noop}/>;
 }
 throw Error('Unknown visual fixture: '+id);
}
createRoot(document.getElementById('root')!).render(<div id="kelime-oyunu" className={'app-shell native-shell '+(id.startsWith('arena')?'native-arena arena-session':'native-yolculuk journey-session')} data-ready="true" data-board-color="white" data-palette="classic"><main className="main-area"><Screen/></main></div>);
