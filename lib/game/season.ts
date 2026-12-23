import type {AuthoredLevel} from './authored-journey-data.ts';
import {istanbulDay,type Placement,type Puzzle,type Stroke,type Target} from './engine.ts';
import type {SavedLevel} from './progress.ts';
import type {SceneKind} from './scene.ts';
import {SEASON_LEVELS} from './season-data.ts';

/**
 * Season calendar: sixteen windows, one more opens each Istanbul day, each holds a chapter and a sticker.
 * Nobody is punished for a missed day: an opened window stays open to the end and for two more weeks, and a
 * calendar the player has started stays playable in the album for good. Stars, worlds, hints and chests of the
 * journey are not touched.
 *
 * A published calendar is immutable: a save names the found words by their position in the window's list.
 */
export const SEASON_WINDOWS=16;
/** Days after the last window in which the home screen still shows the calendar. */
export const SEASON_GRACE_DAYS=14;
export interface SeasonSticker {name:string;art:string}
export interface SeasonEvent {
 id:string;set:string;title:string;place:string;/** The day the first window opens (Istanbul). */first:string;
 scene:SceneKind;stickers:readonly SeasonSticker[];/** The seventeenth sticker, for all sixteen windows. */special:SeasonSticker;
 /** Said once in the calendar, under the title. */note:string;
}
const art=(slug:string)=>`/art/stickers/bahar-${slug}-v1.webp`;
export const SEASON_EVENTS:readonly SeasonEvent[]=[{
 id:'bahar-2027',set:'bahar',title:'Bahar takvimi',place:'Edirne’de Hıdırellez',first:'2027-04-21',scene:'edirne',
 note:'Her gün bir pencere, her pencerede bir bölüm',
 stickers:[
  {name:'Kardelen',art:art('kardelen')},{name:'Uğur böceği',art:art('ugur-bocegi')},{name:'Uçurtma',art:art('ucurtma')},{name:'Papatya tacı',art:art('papatya-taci')},
  {name:'Kiraz dalı',art:art('kiraz-dali')},{name:'Leylek yuvası',art:art('leylek')},{name:'Boyalı topaç',art:art('topac')},{name:'Can eriği',art:art('can-erigi')},
  {name:'Kırmızı kese',art:art('kese')},{name:'Bahar davulu',art:art('davul')},{name:'Aynalı süpürge',art:art('supurge')},{name:'Meyve sabunu',art:art('meyve-sabunu')},
  {name:'Küçük kayık',art:art('kayik')},{name:'Piknik sepeti',art:art('piknik')},{name:'Kır ateşi',art:art('kir-atesi')},{name:'Hıdırellez gülü',art:art('gul')}],
 special:{name:'Dilek ağacı',art:art('dilek-agaci')},
}];
export const seasonEvent=(id:string|undefined)=>SEASON_EVENTS.find(e=>e.id===id);

/** One window: positions of the found words, hints used, seconds played. A finished window has every word. */
export interface SeasonSave {f:number[];h:number;e:number}
export type SeasonProgress=Record<string,Record<string,SeasonSave>>;
const own=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);
const levelOf=(event:SeasonEvent,window:number):AuthoredLevel|undefined=>SEASON_LEVELS[event.set]?.[window-1];
const whole=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
function cleanWindow(raw:unknown,words:number):SeasonSave|undefined{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
 const r=raw as Partial<SeasonSave>,f=[...new Set(Array.isArray(r.f)?r.f.filter(n=>Number.isInteger(n)&&n>=0&&n<words):[])].sort((a,b)=>a-b);
 const h=whole(r.h,3),e=whole(r.e,604800);
 return f.length||h||e?{f,h,e}:undefined;
}
export function cleanSeasons(raw:unknown):SeasonProgress|undefined{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
 const out:SeasonProgress={};
 for(const event of SEASON_EVENTS){
  const windows=own(raw,event.id)?(raw as Record<string,unknown>)[event.id]:undefined;if(!windows||typeof windows!=='object'||Array.isArray(windows))continue;
  const clean:Record<string,SeasonSave>={};
  for(let n=1;n<=SEASON_WINDOWS;n++){const save=own(windows,String(n))?cleanWindow((windows as Record<string,unknown>)[n],levelOf(event,n)!.placements.length):undefined;if(save)clean[n]=save;}
  if(Object.keys(clean).length)out[event.id]=clean;
 }
 return Object.keys(out).length?out:undefined;
}
const starsOf=(save:SeasonSave)=>3-Math.min(2,save.h);
/** Two devices add up. Between two finished runs the better one stays: more stars, then less time. */
function mergeWindow(a:SeasonSave,b:SeasonSave,words:number):SeasonSave{
 const done=[a,b].filter(s=>s.f.length===words);
 if(done.length)return done.sort((x,y)=>starsOf(y)-starsOf(x)||x.e-y.e)[0]!;
 return {f:[...new Set([...a.f,...b.f])].sort((x,y)=>x-y),h:Math.max(a.h,b.h),e:Math.max(a.e,b.e)};
}
export function mergeSeasons(a:SeasonProgress|undefined,b:SeasonProgress|undefined):SeasonProgress|undefined{
 if(!a||!b)return cleanSeasons(a??b);
 const out:SeasonProgress={};
 for(const event of SEASON_EVENTS){
  const left=a[event.id]??{},right=b[event.id]??{},merged:Record<string,SeasonSave>={};
  for(let n=1;n<=SEASON_WINDOWS;n++){const x=left[n],y=right[n],save=x&&y?mergeWindow(x,y,levelOf(event,n)!.placements.length):x??y;if(save)merged[n]=save;}
  if(Object.keys(merged).length)out[event.id]=merged;
 }
 return cleanSeasons(out);
}

export interface SeasonChapter {board:Puzzle;title:string;hidden:readonly string[];/** A hard window's board breaks at the end, like a hard chapter's. */hard:boolean;clues?:Record<string,string>}
const chapters=new Map<string,SeasonChapter>();
export function seasonChapter(event:SeasonEvent,window:number):SeasonChapter|undefined{
 const key=event.set+':'+window,cached=chapters.get(key);if(cached)return cached;
 const level=levelOf(event,window);if(!level)return;
 const grid=level.grid.map(row=>[...row]),targets:Target[]=level.placements.map(([text],group)=>({id:group+'.0',text,label:text,group}));
 const placements:Placement[]=level.placements.map(([,r,c,y,x],i)=>({...targets[i]!,a:[r,c],b:[y,x]}));
 const chapter={board:{version:2 as const,authored:true as const,size:Math.max(grid.length,grid[0]!.length),grid,targets,placements},title:level.band,hidden:level.hiddenIds,hard:level.tier==='zor'||level.tier==='kutlama',...(level.clues?{clues:level.clues}:{})};
 chapters.set(key,chapter);return chapter;
}
/** The play screen works with drawn strokes; the save keeps only which words they were. */
export function seasonLevel(event:SeasonEvent,window:number,save:SeasonSave|undefined):SavedLevel{
 const board=seasonChapter(event,window)!.board,strokes:Stroke[]=(save?.f??[]).map(i=>board.placements[i]!).map(p=>({id:p.id,a:p.a,b:p.b}));
 const complete=strokes.length===board.targets.length;
 return {strokes,elapsed:save?.e??0,hints:save?.h??0,complete,stars:complete?3-Math.min(2,save?.h??0):0};
}
/** Stores one run of a window. A finished window is only ever replaced by a better finished one. */
export function recordSeason(seasons:SeasonProgress|undefined,eventId:string,window:number,level:Pick<SavedLevel,'strokes'|'hints'|'elapsed'>):SeasonProgress|undefined{
 const event=seasonEvent(eventId),board=event&&seasonChapter(event,window)?.board;if(!event||!board)return seasons;
 const next=cleanWindow({f:level.strokes.map(s=>board.targets.findIndex(t=>t.id===s.id)),h:level.hints,e:level.elapsed},board.targets.length);
 return next?mergeSeasons(seasons,{[event.id]:{[window]:next}}):seasons;
}

const noon=(day:string)=>Date.parse(day+'T12:00:00Z');
export const seasonDate=(event:SeasonEvent,window:number)=>new Date(noon(event.first)+(window-1)*864e5).toISOString().slice(0,10);
export type WindowState='found'|'today'|'open'|'closed';
export interface SeasonWindow {n:number;date:string;state:WindowState;started:boolean;stars:number;sticker:SeasonSticker}
export interface SeasonState {
 event:SeasonEvent;/** Windows that have opened so far. */opened:number;/** Finished windows. */found:number;
 /** Days on which a window still opens, today included. 0 once all sixteen are open. */daysLeft:number;
 phase:'before'|'running'|'after'|'over';windows:SeasonWindow[];/** The window the big button plays: today's, then the oldest missed one. */next:number|null;complete:boolean;
}
export function seasonState(event:SeasonEvent,seasons:SeasonProgress|undefined,day=istanbulDay()):SeasonState{
 const since=Math.round((noon(day)-noon(event.first))/864e5)+1,saves=seasons?.[event.id]??{};
 const played=Object.keys(saves).length>0,phase=since<1?'before':since<=SEASON_WINDOWS?'running':since<=SEASON_WINDOWS+SEASON_GRACE_DAYS?'after':'over';
 const opened=Math.max(0,Math.min(SEASON_WINDOWS,since)),today=phase==='running'?since:0;
 const windows=event.stickers.map((sticker,i):SeasonWindow=>{
  const n=i+1,save=saves[n],done=!!save&&save.f.length===levelOf(event,n)!.placements.length;
  return {n,date:seasonDate(event,n),state:done?'found':n>opened?'closed':n===today?'today':'open',started:!!save&&!done&&save.f.length>0,stars:done?starsOf(save):0,sticker};
 });
 const found=windows.filter(w=>w.state==='found').length,waiting=windows.filter(w=>w.state==='today'||w.state==='open');
 const next=(waiting.find(w=>w.started)??waiting.find(w=>w.state==='today')??waiting[0])?.n??null;
 return {event,opened,found,daysLeft:phase==='running'?SEASON_WINDOWS-since+1:0,phase:phase==='over'&&!played?'over':phase,windows,next,complete:found===SEASON_WINDOWS};
}
/** The calendar on the home screen: while windows open, and two more weeks for whoever is behind. */
export function homeSeason(seasons:SeasonProgress|undefined,day=istanbulDay()):SeasonState|undefined{
 for(const event of SEASON_EVENTS){const state=seasonState(event,seasons,day);if(state.phase==='running'||state.phase==='after'&&!state.complete)return state;}
 return undefined;
}
/** Calendars kept in the album: every one the player has a sticker from, and the one that is running. */
export function albumSeasons(seasons:SeasonProgress|undefined,day=istanbulDay()):SeasonState[]{
 return SEASON_EVENTS.map(e=>seasonState(e,seasons,day)).filter(s=>s.phase!=='before'&&(s.found>0||s.phase!=='over'||!!seasons?.[s.event.id]));
}
