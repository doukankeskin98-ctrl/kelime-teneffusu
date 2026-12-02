// Local visual entry only. All player state and room responses are synthetic.
import {createRoot} from 'react-dom/client';
import {WorldWelcome} from '@/components/game/WorldWelcome';
import {Arena} from '@/components/game/Arena';
import {StoryResult} from '@/components/game/StoryExperience';
import {VictorySummary} from '@/components/game/AchievementLoop';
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
function arenaFixture():RoomView{
 const {placements,...board}=journeyBoard(chapter);
 const done=id==='arena-result',now=Date.now(),starts=done?now-125000:now+3200;
 const player={id:'local-a',name:'Oyuncu A',ready:true,count:2,score:280,rank:1,online:true,rematch:false,left:false};
 const opponent={...player,id:'local-b',name:'Oyuncu B',count:1,score:120,rank:2};
 return {id:'local-room',code:'ABCD2345',kind:'quick',mode:'group',phase:done?'finished':'active',starts,ends:starts+120000,serverNow:now,
  board,themeId:chapter.themeId,round:1,revision:1,reason:done?'time':'',winner:done?player.id:null,golden:null,
  you:{...player,strokes:done?placements.slice(0,2):[]},opponent,players:[player,opponent]};
}
function Screen(){
 if(id==='world-welcome')return <WorldWelcome config={{journey:chapter.id,level:0,themeId:chapter.themeId}} onBack={noop} onPlay={noop}/>;
 if(id==='story-finish')return <Modal className={resultClass+' story-outcome'} title="Tebrikler!" scene={LIVING_STORIES[0]!.scene} onClose={noop}><StoryResult story={LIVING_STORIES[0]!} save={save}/></Modal>;
 if(id==='medal-record')return <Modal className={resultClass} title="Tebrikler!" scene={scene} onClose={noop}><VictorySummary goal={null} rewards={[]} stars={3} hints={0} seconds={38} total={6} improved best={{...save,elapsed:52}}/></Modal>;
 if(id==='arena-result'||id==='arena-countdown'){
  const room=arenaFixture();
  setNativeTransport(async(url,init)=>init?.method==='POST'||!url.startsWith('/api/game?')?new Response('{}',{status:404}):Response.json(room));
  return <Arena authenticated ownerId={room.you.id} onLogin={noop} progress={progress} onProgress={noop} practice={noop}/>;
 }
 throw Error('Unknown visual fixture: '+id);
}
createRoot(document.getElementById('root')!).render(<div id="kelime-oyunu" className={'app-shell native-shell '+(id.startsWith('arena')?'native-arena arena-session':'native-yolculuk journey-session')} data-ready="true" data-board-color="white" data-palette="classic"><main className="main-area"><Screen/></main></div>);
