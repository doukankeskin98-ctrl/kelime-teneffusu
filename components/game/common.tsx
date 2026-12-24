'use client';
import {startNudge} from '@/lib/game/nudge';
import {TakenFlag} from './MatchVersus';
import type {TakenWord} from '@/lib/game/match-feel';
import {DefinitionStrip,type DefinitionState} from './DefinitionStrip';
import {BrandMark} from '@/components/ui/BrandMark';
import {rowsForTargets,saysRiddle,targetAdvance,titleStyle} from '@/lib/game/rack-rows';
import {Disclosure} from './Disclosure';

import {StarTotal} from './StarTotal';
import {SettingsWindow} from './SettingsHome';
import {usePlaySettings} from './PlayPreferences';
import '@/lib/game/browser-compat';
import {wordCardCopy,wordListProgress,focusedWordGroup,compactWordRack,veiledText,type WordVeil} from '@/lib/game/word-card';
import {useEffect,useLayoutEffect,useRef,useState,useMemo,type ReactNode,type CSSProperties} from 'react';
import {ArrowLeft,ArrowRight,Check,Lightbulb,ListChecks,LoaderCircle,Settings,Star} from '@/components/ui/icons';
import {Board,strokeColor,type CellLook} from './Board';
import {BalloonLift,WindGust,IceSheet,LanternVeil,useRisingBoard,useWindBoard,type SeenLine} from './SpecialBoards';
import {HintMoment,type HintLine} from './HintMoment';
import {ItemArt} from './GameArt';
import {iceCells,iceLeft,type SpecialPlay} from '@/lib/game/special-boards';
import {inkColor,type WordInk} from '@/lib/game/stroke-color';
import {stopHapticSelection} from '@/lib/game/haptics';
import {WordFeedback} from './WordFeedback';
import {WordCelebration,WORD_FLYING,WORD_LANDED} from './WordCelebration';
import {usePlayPraise} from './usePlayPraise';
import {RESULT_EXIT_MS} from '@/lib/game/word-feedback';
import {Celebration} from './Celebration';
import {GameScene} from './SceneArt';
import {sceneImage} from '@/lib/game/scene';
import {WorldBar} from './WorldBar';
import type {SceneKind} from '@/lib/game/scene';
import {projectBoard,projectStrokes} from '@/lib/game/board-projection';
import {boardView,viewCell,viewStrokes} from '@/lib/game/board-view';
import {Button,ConfirmDialog,Window} from '../ui/GameUI';
import {attachPlayFit} from '@/lib/game/viewport';
import {memberFetch} from '@/lib/auth/firebase-client';
import {serverText} from '@/lib/i18n/server-text';
import {snapLine,type Cell,type Puzzle,type Stroke} from '@/lib/game/engine';
/** An answer that says no: the server's own sentence, and its code when the game acts on it. */
export class ApiError extends Error {constructor(message:string,readonly code?:string){super(message);}}
async function answer<T>(response:Response):Promise<T>{
 const value=await response.json() as unknown;if(response.ok)return value as T;
 const refusal=(value&&typeof value==='object'?value:{}) as {error?:unknown;code?:unknown};
 throw new ApiError(typeof refusal.error==='string'?serverText(refusal.error):'Bağlantı kurulamadı.',typeof refusal.code==='string'?refusal.code:undefined);
}
const post=(path:string,action:string,data:Record<string,unknown>,signal?:AbortSignal)=>memberFetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data}),signal});
export async function api<T>(action:string,data:Record<string,unknown>={},signal?:AbortSignal):Promise<T>{return answer<T>(await post('/api/game',action,data,signal));}
export async function getApi<T>(query='',signal?:AbortSignal):Promise<T>{return answer<T>(await memberFetch('/api/game'+query,{cache:'no-store',signal}));}
export async function socialApi<T>(action:string,data:Record<string,unknown>={},signal?:AbortSignal):Promise<T>{return answer<T>(await post('/api/social',action,data,signal));}
export async function getSocial<T>(query='',signal?:AbortSignal):Promise<T>{return answer<T>(await memberFetch('/api/social'+query,{signal}));}
export {useChime} from './useGameSound';
export function Modal({title,onClose,children,className='',footer,scene,resultStars,resultStarGain=0,glow}:{
 /** Drawn behind a result window. */glow?:ReactNode;
 title:string; onClose:()=>void; children:ReactNode; className?:string; footer?:ReactNode;
 resultStarGain?:number; resultStars?:number; scene?:SceneKind;
}){
 const celebrate=className.includes('celebration-outcome')&&(!className.includes('journey-outcome')||className.includes('milestone-outcome'));
 const scoreboard=scene&&className.includes('arena-scoreboard')&&!className.includes('scene-result');
 return <Window title={title} onClose={onClose} className={className} footer={footer}
  panelArt={scoreboard?sceneImage(scene):undefined}
  scene={scene&&!scoreboard?{background:`url("${sceneImage(scene)}")`,home:resultStars!==undefined,
   leading:resultStars!==undefined?<StarTotal total={resultStars} gain={resultStarGain}/>:undefined,
   decoration:celebrate||glow?<>{glow}{celebrate&&<Celebration grand={className.includes('milestone-outcome')}/>}</>:undefined}:undefined}>
  {children}
 </Window>;
}
export interface WordListData {ink?:WordInk;definition?:DefinitionState;veils?:Record<number,WordVeil>;board:Pick<Puzzle,'targets'>;strokes:Stroke[];golden?:string|null;clues?:Record<string,string>;focusedGroup?:number|null;onFocusGroup?:(group:number)=>void;activeOnly?:number|null;/** The word the first chapter draws together with the player. */guidedGroup?:number}
/** A read-only view. Opening it never pauses, selects or changes the board. */
export function BoardWords({words}:{words:WordListData}){
 const [open,setOpen]=useState(false),opener=useRef<HTMLButtonElement>(null),focusFrame=useRef(0);
 const {total,complete,remaining}=wordListProgress(words.board,words.strokes);
 const sheetWords=words.activeOnly===undefined?words:{...words,board:{targets:words.board.targets.filter(t=>t.group===words.activeOnly||words.strokes.some(s=>s.id===t.id))}};
 useEffect(()=>()=>cancelAnimationFrame(focusFrame.current),[]);
 const close=()=>{setOpen(false);cancelAnimationFrame(focusFrame.current);focusFrame.current=requestAnimationFrame(()=>{focusFrame.current=0;if(opener.current?.isConnected)opener.current.focus({preventScroll:true});});};
 if(total===0)return null;
 return <div className="board-word-access"><button type="button" className="kt-btn kt-secondary" ref={opener} aria-haspopup="dialog" aria-expanded={open} aria-label={`Kelime listesini aç · ${remaining} hedef kaldı`} onClick={()=>setOpen(true)}><ListChecks size={19} aria-hidden="true"/><span>Kelimeler</span><small>{remaining} kaldı</small></button>
  {open&&<Modal title={words.clues?'Tanım listen':'Kelime listen'} onClose={close}><div className="grid gap-3"><p className="leading-relaxed">Listede <b>{complete} / {total}</b> hedef tamamlandı. Buldukların işaretli.</p><WordList {...sheetWords}/><button type="button" className="button primary full" onClick={close}>Tahtaya dön</button></div></Modal>}
 </div>;
}
/** Every clue has a persistent slot; choosing one changes focus, never a claim. */
export function MobileTargets({words,unavailable=false,passive=false}:{words:WordListData;unavailable?:boolean;passive?:boolean}){
 const [preferred,setPreferred]=useState<number|null>(null),[open,setOpen]=useState(false),opener=useRef<HTMLButtonElement>(null),focusFrame=useRef(0);
 const groups=[...new Set(words.board.targets.map(t=>t.group))],found=new Set(words.strokes.map(s=>s.id));
 const ordered=words.activeOnly!==undefined;
 const lastFound=words.board.targets.find(t=>t.id===words.strokes.at(-1)?.id)?.group;
 const active=(ordered?words.activeOnly:focusedWordGroup(words.board,words.strokes,words.onFocusGroup?words.focusedGroup??null:preferred))??lastFound??groups[0];
 const parts=words.board.targets.filter(t=>t.group===active),target=parts[0];
 const done=parts.every(t=>found.has(t.id)),copy=target?wordCardCopy(target,done,words.clues,words.veils?.[target.group]):null;
 useEffect(()=>()=>cancelAnimationFrame(focusFrame.current),[]);
 useEffect(()=>{if(unavailable)setOpen(false);},[unavailable]);
 const close=()=>{setOpen(false);cancelAnimationFrame(focusFrame.current);focusFrame.current=requestAnimationFrame(()=>{if(opener.current?.isConnected)opener.current.focus({preventScroll:true});});};
 const swipeStart=useRef<number|null>(null),swiped=useRef(false);
 const choose=(group:number)=>{setPreferred(group);words.onFocusGroup?.(group);};
 if(!target||!copy)return null;
 return <div className="min-w-0 clue-targets" aria-label={ordered?'Hikâye adımları':'Bilmece hedefleri'}>
  <div className="clue-slots" role="list" style={{'--clue-count':groups.length<=4?groups.length:3} as CSSProperties}>{groups.map((group,index)=>{
   const entries=words.board.targets.filter(t=>t.group===group),first=entries[0]!,complete=entries.every(t=>found.has(t.id)),golden=entries.some(t=>t.id===words.golden);
   const locked=ordered&&group!==words.activeOnly,selected=group===active,length=entries.reduce((n,t)=>n+t.text.length,0);
   const Label=passive?'span':'button';
   return <div key={group} className={'word-tag clue-slot'+(complete?' found':'')+(selected?' is-focus-target':'')+(golden?' golden':'')} style={{'--clue-chars':Math.max(length,first.label.length)} as CSSProperties} data-word-group={group} role="listitem" aria-label={complete?`${first.label} bulundu`:`${index+1}. hedef · ${length} harf`}>
    <Label {...(passive?{}:{type:"button" as const,disabled:unavailable||locked||complete,"aria-pressed":selected,onClick:()=>choose(group)})} aria-label={complete?`${first.label} bulundu`:`${index+1}. ${ordered?'adım':'bilmece'} · ${length} harf${golden?' · çift puan':''}`}>
     <span className="clue-word" data-word-label>{targetLetters(complete?first.label:'✱'.repeat(length))}</span>{golden&&<em>×2</em>}
    </Label>
   </div>;
  })}</div>
  <button type="button" className="active-clue" ref={opener} disabled={unavailable} aria-haspopup="dialog" aria-expanded={open} onTouchStart={event=>{swiped.current=false;swipeStart.current=event.touches[0]?.clientX??null;}} onTouchEnd={event=>{const x=event.changedTouches[0]?.clientX;if(unavailable||ordered||x===undefined||swipeStart.current===null)return;const delta=x-swipeStart.current;swipeStart.current=null;if(Math.abs(delta)<30)return;const available=groups.filter(g=>words.board.targets.some(t=>t.group===g&&!found.has(t.id)));if(available.length<2)return;swiped.current=true;choose(available[(available.indexOf(active!)+(delta<0?1:-1)+available.length)%available.length]!);}} onClick={()=>{if(swiped.current){swiped.current=false;return;}setOpen(true);}}>
   <strong aria-live="polite"><span className="clue-definition">{copy.text}</span><span className="sr-only"> · {target.text.length} harf</span></strong><ListChecks size={19} aria-hidden="true"/><span className="sr-only">{ordered?'Etkin ipucunu aç':'Tanımların tamamını aç'}</span>
  </button>
  {open&&!unavailable&&<Modal title={ordered?'Şimdiki ipucu':'Tanımlar'} onClose={close}><div className="grid gap-3">{ordered?<p className="leading-relaxed">{copy.text}</p>:<WordList {...words} focusedGroup={active} onFocusGroup={group=>{choose(group);close();}}/>}<button type="button" className="button primary full" onClick={close}>Tahtaya dön</button></div></Modal>}
 </div>;
}

/** Equal letter cells keep hidden and revealed labels in exactly the same footprint. */
function targetLetters(text:string,veil:WordVeil='open',stable=false,concealed=false){return <span className="target-letters">{[...veiledText(text,veil)].map((char,index)=><span data-target-letter key={index} style={stable?{width:targetAdvance([...text][index]??char,concealed&&index>0)+'em',padding:0}:undefined} className={char==='✱'?'masked-letter':/\s/.test(char)?'target-space':undefined}>{char==='✱'?<><span className="mask-text">✱</span><svg aria-hidden="true" viewBox="0 0 12 16"><path d="M6 2v12M1 5l10 6M1 11l10-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg></>:char}</span>)}</span>;}

export function WordList({ink,board,strokes,golden,clues,veils,focusedGroup,onFocusGroup,guidedGroup,rack=false,authored=false,unavailable=false}:WordListData&{rack?:boolean;authored?:boolean;unavailable?:boolean}){
 const groups=[...new Set(board.targets.map(t=>t.group))],[seen,setSeen]=useState(()=>new Set(groups.filter(group=>board.targets.filter(t=>t.group===group).every(t=>strokes.some(s=>s.id===t.id)))));
 const rows=rack&&authored?rowsForTargets(board.targets,veils):[];
 const entries=groups.map(group=>{
  const parts=board.targets.filter(t=>t.group===group),target=parts[0]!,done=parts.every(t=>strokes.some(s=>s.id===t.id));
  const split=parts.length>1,clue=clues?.[target.text],copy=wordCardCopy(target,done,clues,veils?.[group]);
  return <div className={'word-tag'+(done?' found'+(!seen.has(group)?' word-confirmed':''):'')+(clue?' clue-tag':'')+(veils?.[group]&&veils[group]!=='open'?' veiled-target':'')+(parts.some(t=>t.id===golden)?' golden':'')+(onFocusGroup&&!done?' focusable-target':'')+(onFocusGroup&&!done&&focusedGroup===group?' is-focus-target':'')+(guidedGroup===group&&!done?' is-guided':'')}
   key={group} data-word-group={group} onAnimationEnd={()=>{if(done&&!seen.has(group))setSeen(old=>new Set(old).add(group));}} role="listitem" aria-label={(copy.spoken??copy.text)+(copy.detail&&!copy.spoken?' · '+copy.detail:'')+(done?' bulundu':' aranıyor')}
   style={{'--word-chars':target.label.length,'--word-rows':target.label.length>12?2:1,...(done?{background:`color-mix(in srgb, ${ink?.color(target.id)??strokeColor(target.id)} 35%, transparent)`}:{})} as CSSProperties}>
   <span className="word-state" aria-hidden="true">{done?<Check size={15}/>:<i/>}</span>
   <div className={clue?'clue-copy':undefined}>{clue?<>
    <span className="clue-face clue-question" style={{visibility:done?'hidden':'visible'}} aria-hidden={done}>
     {clue}<small>{target.text.length} harf</small>
    </span>
    <span data-word-label className="clue-face clue-answer" style={{visibility:done?'visible':'hidden'}} aria-hidden={!done}>{target.label}</span>
   </>:<><span data-word-label>{rack&&split?parts.map((part,i)=><span key={part.id}><span data-word-part={part.id} className={strokes.some(s=>s.id===part.id)?'part-found':''}>{targetLetters(part.text,strokes.some(s=>s.id===part.id)?'open':veils?.[group]==='initial'&&i>0?'hidden':veils?.[group],authored,!!veils?.[group]&&veils[group]!=='open')}</span>{i<parts.length-1?' ':''}</span>): targetLetters(target.label,done?'open':veils?.[group],authored,!!veils?.[group]&&veils[group]!=='open')}</span>{(copy.detail||veils?.[group]&&veils[group]!=='open')&&<small>{copy.detail??`${target.label.replace(/\s/g,'').length} harf`}</small>}{split&&!rack&&<small>{parts.map(t=><span data-word-part={t.id} className={strokes.some(s=>s.id===t.id)?'part-found':''} key={t.id}>{veiledText(t.text,strokes.some(s=>s.id===t.id)?'open':veils?.[group])}</span>)}</small>}</>}</div>
   {parts.some(t=>t.id===golden)&&<b>×2</b>}
   {onFocusGroup&&!done&&<button type="button" className="target-focus-button" disabled={unavailable} aria-pressed={focusedGroup===group} aria-label={`${copy.spoken??copy.text}${copy.detail&&!copy.spoken?' · '+copy.detail:''} · Hedef seç`} onClick={()=>onFocusGroup(group)}/>}
  </div>;
 });
 return <div className={'word-list'+(clues?' clue-list':'')+(rack?' target-rack':'')} data-authored-rack={rows.length?true:undefined} data-target-count={rack?groups.length:undefined} role="list" aria-label={clues?'Tanımlardan bulunacak kelimeler':'Bulunacak kelimeler'}>{rows.length?rows.map((row,i)=><div key={i} role="presentation" className="word-rack-row">{row.map(index=>entries[index])}</div>):entries}</div>;
}

/** Words found on this board. A word is counted when its stars land (WordCelebration), so the
 * number visibly climbs; words found by others, restored or under reduced motion count at once. */
function WordCounter({board,strokes}:{board:{targets:Puzzle['targets']};strokes:Stroke[]}){
 const node=useRef<HTMLSpanElement>(null),[flying,setFlying]=useState<readonly number[]>([]);
 useEffect(()=>{
  const target=node.current;if(!target)return;
  const group=(event:Event)=>(event as CustomEvent<{group?:unknown}>).detail?.group;
  const lift=(event:Event)=>{const g=group(event);if(typeof g==='number')setFlying(list=>[...list,g]);};
  const land=(event:Event)=>{const g=group(event);setFlying(list=>{const i=list.indexOf(g as number);return i<0?list:[...list.slice(0,i),...list.slice(i+1)];});};
  target.addEventListener(WORD_FLYING,lift);target.addEventListener(WORD_LANDED,land);
  return ()=>{target.removeEventListener(WORD_FLYING,lift);target.removeEventListener(WORD_LANDED,land);};
 },[]);
 const found=new Set(strokes.map(s=>s.id)),done=new Map<number,boolean>();
 for(const t of board.targets)done.set(t.group,(done.get(t.group)??true)&&found.has(t.id));
 const complete=[...done].filter(([group,ok])=>ok&&!flying.includes(group)).length;
 return <span ref={node} className="word-counter" data-word-counter aria-hidden="true">{complete}/{done.size}</span>;
}

export function PlayLayout({framed=false,panel,chain=true,headerVersus,taken,special,hintLine,finale,competition=false,headerLead,headerCenter,quietHeader=false,finishing=false,worldStrip,worldPieces,boardNotice,headerAction,chapterNumber,chapterLabel='Bölüm',starCount,earlyTargets,onResume,title,kicker,onBack,board,strokes,paused,readOnly=false,reviewStatus='Bölüm tamamlandı · Tahtayı inceleyebilirsin.',inputBlocked=false,inputStatus,busy=false,wordList,wordListKey,wordListUnavailable=false,feedbackPaused,localFeedback,inlineTargets=false,focused=false,celebrating=false,departing=false,scene,nextScene,sceneStage,turned=false,zoom,hint,hintEnd,demonstration,onCommit,onSelectStart,onSelectLetter,preview,onPreview,children,aside,footer,effect}:{/** The chapter frame for a game whose badge has no number. */framed?:boolean;/** Stands where the words stand, for a round that has no word list. */panel?:ReactNode;/** A board with a twist of its own: dark, frozen or rising. *//** Replaces the score and the clock in a live match: two faces and the bar between them. */
 /** The running chain in the title band; off where the game counts a chain of its own. */chain?:boolean;headerVersus?:ReactNode;taken?:TakenWord|null;special?:SpecialPlay;/** What the swallow says while it shows a letter. */hintLine?:HintLine|null;/** How a finished chapter breaks: its words, or after a hard one the board as well. */finale?:'words'|'board';quietHeader?:boolean;finishing?:boolean;worldStrip?:ReactNode;worldPieces?:readonly boolean[];boardNotice?:string;headerAction?:ReactNode;chapterNumber?:number;chapterLabel?:string;starCount?:number;earlyTargets?:Puzzle['targets'];title:string;kicker:string;onBack:()=>void;onResume?:()=>void;board:Pick<Puzzle,'size'|'grid'|'targets'|'authored'>;strokes:Stroke[];paused:boolean;readOnly?:boolean;reviewStatus?:string;inputBlocked?:boolean;inputStatus?:string;busy?:boolean;wordList?:WordListData;wordListKey?:string;wordListUnavailable?:boolean;feedbackPaused?:boolean;localFeedback?:Stroke|null;inlineTargets?:boolean;focused?:boolean;celebrating?:boolean;departing?:boolean;scene?:SceneKind;sceneStage?:number;nextScene?:SceneKind;turned?:boolean;zoom:boolean;hint?:Cell|null;hintEnd?:Cell|null;demonstration?:{a:Cell;b:Cell}|null;onCommit:(a:Cell,b:Cell,seen?:SeenLine)=>void;onSelectStart?:()=>void;onSelectLetter?:(depth:number)=>void;preview:string;onPreview:(s:string)=>void;children:ReactNode;aside:ReactNode;footer:ReactNode;effect?:ReactNode;/** Arena: same fixed frame as a journey chapter, with match info in the header. */competition?:boolean;headerLead?:ReactNode;headerCenter?:ReactNode}){
 const journeyFrame=(framed||!!chapterNumber||competition)&&quietHeader&&(!!wordList||!!panel)&&!zoom;
 const projection=useMemo(()=>projectBoard(board,journeyFrame),[board,journeyFrame]),surface=projection.board,shape=projection.shape;
 const projectedStrokes=useMemo(()=>projection.compacted?projectStrokes(strokes,projection.toView):strokes,[strokes,projection]);
 const feedbackStrokes=useMemo(()=>projection.compacted?projectStrokes(wordList?.strokes??strokes,projection.toView):wordList?.strokes??strokes,[wordList?.strokes,strokes,projection]);
 const projectedPreview=useMemo(()=>localFeedback?projectStrokes([localFeedback],projection.toView)[0]:undefined,[localFeedback,projection]);
 const placed=useMemo(()=>({version:2 as const,...board,placements:special?.placements??[]}),[board,special]);
 const wind=useWindBoard({active:special?.kind==='ruzgar'&&(!readOnly||finishing),finished:readOnly,board:placed,strokes:projectedStrokes});
 const balloons=useRisingBoard({active:special?.kind==='balon'&&(!readOnly||finishing),finished:readOnly,board:placed,strokes:projectedStrokes,turned});
 // Either of them shows the letters somewhere else than where they are saved; nothing below needs to know which.
 const rising=balloons??wind,shown=rising?.board??surface;
 const visibleBoard=useMemo(()=>boardView(shown,turned),[shown,turned]),visibleStrokes=viewStrokes(rising?.strokes??projectedStrokes,shape,turned);
 const frozen=useMemo(()=>special?.kind==='buz'?iceCells(placed,special.keepOpen):null,[placed,special]);
 const ledgerStrokes=useMemo(()=>rising?rising.ledger(feedbackStrokes):feedbackStrokes,[rising,feedbackStrokes]);
 const inView=(cells:Iterable<string>)=>new Set([...cells].map(cell=>viewCell(cell.split(',').map(Number) as Cell,shape,turned).join(',')));
 const visibleCell=(p:Cell)=>{const at=projection.toView(p);return viewCell(rising?rising.cell(at):at,shape,turned);};
 const looks=useMemo(()=>{
  const all=new Map<string,CellLook>();
  if(special?.kind==='fener')for(const s of visibleStrokes)for(const c of snapLine(s.a,s.b,Math.max(shape.rows,shape.columns)))all.set(c.join(','),{mark:'lit'});
  if(rising)for(const [cell,fall] of rising.fell)all.set(viewCell(cell.split(',').map(Number) as Cell,shape,turned).join(','),{fall,step:rising.step});
  if(hintLine&&hint){const at=visibleCell(hint).join(',');const look=all.get(at);all.set(at,{...look,mark:[look?.mark,'hint'].filter(Boolean).join(' ')});}
  return all.size?all:undefined;
 // The found words are the only thing these looks follow.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[special,rising?.fell,rising?.step,projectedStrokes,shape,turned,hint,hintLine]);
 const praise=usePlayPraise({scope:wordListKey??board.grid.map(row=>row.join('')).join('|'),board,veils:wordList?.veils,ink:wordList?.ink,confirmed:wordList?.strokes??strokes,unavailable:paused||celebrating||departing||!!(feedbackPaused??wordListUnavailable),terminal:readOnly,hint,demonstration});
 const commitView=(a:Cell,b:Cell)=>{const from=viewCell(a,shape,turned),to=viewCell(b,shape,turned),line=rising?rising.stroke(from,to):{a:from,b:to};if(!line)return;const start=projection.fromView(line.a),end=projection.fromView(line.b);praise.attempt(start,end);if(rising?.seen)onCommit(start,end,{board:rising.seen,a:from,b:to});else onCommit(start,end);};
 const screenRef=useRef<HTMLElement>(null),stageRef=useRef<HTMLDivElement>(null),selectionRef=useRef<HTMLDivElement>(null);
 const previousTurn=useRef(turned);
 useLayoutEffect(()=>{
  const changed=previousTurn.current!==turned;previousTurn.current=turned;
  const root=stageRef.current?.querySelector<HTMLElement>('.letter-board');if(!changed||!root)return;
  root.classList.remove('board-entering');root.classList.add('board-turning');
  const stop=()=>root.classList.remove('board-turning');
  root.addEventListener('pointerdown',stop,{capture:true,once:true});root.addEventListener('touchstart',stop,{capture:true,once:true,passive:true});
  const timer=setTimeout(stop,280);return()=>{clearTimeout(timer);stop();root.removeEventListener('pointerdown',stop,true);root.removeEventListener('touchstart',stop,true);};
 },[turned]);
 const [pan,setPan]=useState(false),boardIdentity=board.grid.map(row=>row.join('')).join('|');
 useEffect(()=>setPan(false),[zoom,wordListKey,boardIdentity,turned]);
 useEffect(()=>{
  const screen=screenRef.current,stage=stageRef.current;if(!screen||!stage)return;
  return attachPlayFit(screen,stage,shape,zoom,window);
 },[zoom,shape]);
 const showWorldStrip=!!worldStrip;
 useLayoutEffect(()=>{
  const screen=screenRef.current,strip=screen?.querySelector<HTMLElement>('.kt-world-progress');
  const grid=screen?.querySelector<HTMLElement>('.letter-board'),tools=screen?.querySelector<HTMLElement>('.play-controls');
  if(!screen||!strip||!grid||!tools)return;
  const place=()=>{
   const frame=screen.getBoundingClientRect(),boardBox=grid.getBoundingClientRect(),controls=tools.getBoundingClientRect();
   const buttons=[...tools.querySelectorAll('button')].map(button=>button.getBoundingClientRect()).filter(box=>box.width>0);
   const first=buttons.sort((a,b)=>a.left-b.left)[0];
   const space=controls.top-boardBox.bottom;
   const side=space<30&&!!first;
   strip.dataset['placed']=side?'side':'center';
   strip.style.setProperty('--world-strip-y',(side?controls.top+(controls.height-36)/2:(controls.top+boardBox.bottom-26)/2)-frame.top+'px');
   strip.style.setProperty('--world-side-width',Math.max(0,(first?.left??controls.left)-frame.left-10)+'px');
  };
  place();
  const watcher=typeof ResizeObserver!=='undefined'?new ResizeObserver(place):null;
  for(const el of [screen,grid,tools])watcher?.observe(el);
  window.addEventListener('resize',place);return()=>{watcher?.disconnect();window.removeEventListener('resize',place);};
 },[showWorldStrip,boardIdentity,readOnly,turned]);
 const rack=wordList&&compactWordRack(wordList.board,wordList.clues);
 const longRack=!!wordList&&wordList.board.targets.some(t=>t.label.length>12);
 const targetsUnavailable=celebrating||departing||paused||inputBlocked||(!readOnly&&wordListUnavailable);
 const instruction=readOnly?reviewStatus:inputBlocked?(inputStatus??'Sunucu onayı bekleniyor.'):paused?'Oyun duraklatıldı.':zoom&&pan?'Tahtayı kaydır. Kelime çizmek için Kelime seç’e geç.':'Kaydır veya ilk ve son harfe dokun.';
 const paintPreview=(text:string)=>{
  const locked=readOnly||inputBlocked||paused,root=selectionRef.current;if(!root){if(!locked)onPreview(text);return;}if(locked)text='';
  const valid=/^[A-ZÄÇĞİÑÖŞÜ0-9]+$/u.test(text),characters=[...text];
  const update=(selector:string,value:string,shown:boolean)=>{const nodes=screenRef.current?Array.from(screenRef.current.querySelectorAll<HTMLElement>(selector)):[root.querySelector<HTMLElement>(selector)];for(const node of nodes)if(node){if(node.textContent!==value)node.textContent=value;if(node.hidden===shown)node.hidden=!shown;}};
  // An attribute, not a class: a class change on the screen asks for a new board fit (attachPlayFit) after every stroke.
  screenRef.current?.toggleAttribute('data-selection',!!text);
  update('[data-selection-message]',instruction,!text);update('[data-selection-word]',text,!!text);
  update('[data-selection-count]',`${characters.length} harf`,valid);
  update('[data-selection-loupe]',characters.at(-1)??'',valid&&board.size>=10&&!zoom);
 };
 useEffect(()=>{paintPreview(preview);},[preview,readOnly,inputBlocked,inputStatus,reviewStatus,paused,boardIdentity,zoom,pan,turned]);
 const usesTopicFeedback=journeyFrame||(!!chapterNumber&&quietHeader&&!!wordList&&!zoom&&shape.rows>shape.columns);
 const feedbackRail=<div className="play-feedback-rail">
  <div ref={selectionRef} className={'selection-preview'+(readOnly?' is-review':inputBlocked?' is-blocked':'')} aria-live="off"><span data-selection-message>{instruction}</span></div>
  {!finishing&&boardNotice&&!(hintLine&&hint)&&<span className="board-action-notice" data-wide={boardNotice.length>28||undefined} aria-hidden="true">{boardNotice}</span>}
  <div className="selection-bubble" aria-live="off"><b data-selection-word hidden={!preview}>{preview}</b>{(!quietHeader||zoom)&&<><span data-selection-count hidden={readOnly||inputBlocked||!/^[A-ZÄÇĞİÑÖŞÜ0-9]+$/u.test(preview)}>{!readOnly&&!inputBlocked&&/^[A-ZÄÇĞİÑÖŞÜ0-9]+$/u.test(preview)?`${[...preview].length} harf`:''}</span><span data-selection-loupe className="selection-loupe" aria-hidden="true" hidden={readOnly||inputBlocked||board.size<10||zoom||!preview}>{!readOnly&&!inputBlocked&&board.size>=10&&!zoom?[...preview].at(-1):''}</span></>}</div>
 </div>;
 return <><GameScene scene={scene??'courtyard'} stage={sceneStage} nextScene={nextScene}/><section ref={screenRef} onClickCapture={event=>{if((event.target as Element).closest('.game-settings-trigger,.hint-button'))praise.interrupt();}} data-design-layout={journeyFrame?'journey':undefined} data-special={special?.kind} data-gust={wind?.gust?wind.gust.phase+'-'+wind.gust.axis:undefined} data-hinting={!!hintLine&&!!hint||undefined} data-authored-board={board.authored||framed||undefined} data-finishing={finishing||undefined} data-finale={finale} data-journey-frame={journeyFrame||undefined} data-tall-targets={usesTopicFeedback&&shape.rows>shape.columns||undefined} data-result-phase={departing&&!finishing?'exit':undefined} style={{'--result-exit-ms':`${RESULT_EXIT_MS}ms`} as CSSProperties} data-dense-board={board.size>=10||undefined} data-scene={scene??'courtyard'} aria-hidden={celebrating||undefined} className={'play-screen viewport-play scenic-play'+(celebrating?' is-celebrating':'')+(zoom?' is-zoomed':'')+(framed||chapterNumber||competition?' chapter-play':'')+(competition?' competition-play':'')+(focused?' focused-play':'')+(inlineTargets?' inline-target-play':'')+(quietHeader?' quiet-play':'')}><header className="play-heading" data-versus={!!headerVersus||undefined} data-named={(quietHeader&&!chapterNumber&&!headerCenter)||undefined}>{headerVersus}{quietHeader&&headerLead}{quietHeader&&!headerLead&&starCount!==undefined&&<span className="board-stars" data-star-total={starCount} aria-label={`${starCount} yıldız`}><Star aria-hidden="true"/>{starCount}</span>}{!quietHeader&&<button className="icon-button" onClick={onBack} aria-label="Geri"><ArrowLeft/></button>}{!headerVersus&&<div className="play-title">{quietHeader?<span className="play-chapter-number">{chapterNumber?<><small>{chapterLabel}</small>{' '}{chapterNumber}</>:headerCenter??kicker}</span>:<><h1>{title}</h1><span className="play-context">{kicker}</span></>}{worldPieces&&<span className="kt-header-progress" role="img" aria-label={worldPieces.filter(Boolean).length+" / "+worldPieces.length+(chapterLabel==='Hikâye'?" adım tamamlandı":" bölüm tamamlandı")}>{worldPieces.length>6?<WorldBar value={worldPieces.filter(Boolean).length} total={worldPieces.length}/>:worldPieces.map((earned,i)=><i key={i} data-earned={earned}/>)}</span>}</div>}{headerAction??<BrandMark className="ms-auto game-header-mark" size={32}/>}</header><div className="play-hud">{children}</div><WordFeedback key={"feedback:"+(wordListKey??boardIdentity)} root={screenRef} scope={wordListKey??boardIdentity} board={shown} confirmed={ledgerStrokes} ink={wordList?.ink} preview={projectedPreview} turned={turned} paused={paused||celebrating||!!(feedbackPaused??wordListUnavailable)}/><WordCelebration scene={scene} finale={finale} dismissed={!!finale&&readOnly&&!finishing} key={"celebration:"+(wordListKey??boardIdentity)} root={screenRef} scope={wordListKey??boardIdentity} board={shown} confirmed={ledgerStrokes} ink={wordList?.ink} veils={wordList?.veils} preview={projectedPreview} turned={turned} paused={paused||celebrating||!!(feedbackPaused??wordListUnavailable)}/><div className="play-columns"><aside className="targets-panel">{panel&&<div className="viewport-targets has-mode-panel"><div className="target-topic"><h1 style={titleStyle(title)}>{title}</h1>{usesTopicFeedback&&feedbackRail}{journeyFrame&&chain&&praise.chain}</div>{panel}</div>}{wordList&&<div className={'viewport-targets'+(rack?' has-word-rack':wordList.definition?' has-definition-rack':' has-clue-rack')+(longRack?' long-word-rack':'')} data-many={new Set(wordList.board.targets.map(t=>t.group)).size>9||undefined}>{quietHeader&&<div className={'target-topic'+(journeyFrame&&!wordList.definition?' has-word-counter':'')}>{special&&<ItemArt item={special.kind} className="special-badge"/>}<h1 style={titleStyle(title)}>{wordList.definition&&!framed&&!saysRiddle(title)&&<span className="definition-band-tag">BİLMECE</span>}{title}</h1>{usesTopicFeedback&&feedbackRail}{journeyFrame&&chain&&praise.chain}{journeyFrame&&!wordList.definition&&<WordCounter board={wordList.board} strokes={wordList.strokes}/>}</div>}{rack?<WordList key={"words:"+(wordListKey??boardIdentity)} {...wordList} onFocusGroup={journeyFrame||chapterNumber?undefined:wordList.onFocusGroup} rack authored={board.authored||framed} unavailable={targetsUnavailable}/>:wordList.definition?<DefinitionStrip words={wordList} state={wordList.definition} unavailable={targetsUnavailable}/>:<MobileTargets key={"clues:"+(wordListKey??boardIdentity)} words={wordList} unavailable={targetsUnavailable} passive={!!chapterNumber&&!zoom}/>}</div>}{aside}</aside><div className="board-panel">{zoom&&!paused&&!readOnly&&!inputBlocked&&!wordListUnavailable&&<div className="board-input-tools">{wordList&&<BoardWords key={wordListKey??JSON.stringify([board.size,board.grid,wordList.board.targets])} words={wordList}/>}<div className="flex overflow-hidden rounded-xl bg-violet-50" role="group" aria-label="Büyük tahta kontrolü"><button type="button" aria-pressed={!pan} onClick={()=>setPan(false)}>Kelime seç</button><button type="button" aria-pressed={pan} onClick={()=>setPan(true)}>Tahtayı kaydır</button></div></div>}{!usesTopicFeedback&&feedbackRail}<div className="board-stage" ref={stageRef}><Board key={boardIdentity+":"+turned} looks={looks} overlay={<>{special&&!paused?special.kind==='fener'?<LanternVeil {...shape} hint={hint?visibleCell(hint):null} strokes={visibleStrokes} colorOf={id=>inkColor(wordList?.ink,id,board.targets.findIndex(t=>t.id===id))} open={readOnly}/>:frozen?<IceSheet key={String(turned)} {...shape} frozen={inView(frozen)} left={inView(iceLeft(placed,frozen,projectedStrokes.map(s=>s.id)))}/>:rising?.lift?<BalloonLift key={rising.lift.step} lift={rising.lift} {...shape} turned={turned}/>:undefined:undefined}{taken&&!paused&&!readOnly&&<TakenFlag key={taken.key} taken={taken} {...shape} at={visibleCell}/>}{hintLine&&hint&&!paused&&!readOnly&&<HintMoment key={hint.join(',')+(hintEnd?.join(',')??'')} {...hintLine} {...shape} cell={visibleCell(hint)} end={hintEnd?visibleCell(hintEnd):null}/>}</>} ink={wordList?.ink} board={visibleBoard} earlyTargets={earlyTargets??wordList?.board.targets??board.targets} strokes={visibleStrokes} onResume={onResume} paused={paused} readOnly={readOnly} blocked={inputBlocked} busy={busy} statusText={inputStatus} zoom={zoom} pan={pan} hint={hint?visibleCell(hint):hint} hintEnd={hintEnd?visibleCell(hintEnd):hintEnd} demonstration={demonstration&&!targetsUnavailable?{a:visibleCell(demonstration.a),b:visibleCell(demonstration.b)}:null} onCommit={commitView} onSelectStart={()=>{praise.beginSelection();onSelectStart?.();}} onSelectLetter={onSelectLetter} onSelectEnd={stopHapticSelection} onPreview={paintPreview}/>{wind?.gust&&<WindGust key={wind.gust.step} gust={wind.gust}/>}{praise.element}{effect}</div>{footer}<small className="board-access-note">Yatay · Dikey · Çapraz · Tersten</small></div></div>{worldStrip}</section></>;
}
/** Asks once before a running round is given up: staying is the large button. */
export function LeaveDialog({title,stay,leave,busy=false,onStay,onLeave,children}:{title:string;stay:string;leave:string;busy?:boolean;onStay:()=>void;onLeave:()=>void;children:ReactNode}){
 return <ConfirmDialog title={title} onClose={onStay} footer={<><Button onClick={onStay}>{stay}</Button><Button kind="secondary" disabled={busy} onClick={onLeave}>{leave}</Button></>}>
  <div className="kt-erasure-copy"><h3>{title}</h3><p>{children}</p></div>
 </ConfirmDialog>;
}
/** Same contextual controls; solo owns pause, competitions keep their server clock. */
export function GameToolsSheet({onHome,onClose,onHelp,finished=false,timed=false}:{onHome?:()=>void;onClose:(resume?:boolean)=>void;sound:boolean;onSound:()=>void;zoom?:boolean;onZoom?:()=>void;onHelp?:()=>void;finished?:boolean;timed?:boolean}){
 const preferences=usePlaySettings();
 if(!preferences)return null;
 return <SettingsWindow {...preferences.settings} mode={finished?'finished':timed?'race':'solo'}
  onClose={onClose} onHome={onHome??preferences.onHome} onHelp={onHelp}/>;

}
/** Timed modes keep their clock running while these presentation controls are open. */
export function MatchTools({sound,onSound,zoom,onZoom,onHome,onHelp,finished=false,review=false}:{onHome?:()=>void;sound:boolean;onSound:()=>void;zoom?:boolean;onZoom?:()=>void;onHelp?:()=>void;finished?:boolean;review?:boolean}){
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(finished)setOpen(false);},[finished]);
 return <><button className="icon-button game-settings-trigger" disabled={finished&&!review} aria-label="Ayarlar" aria-haspopup="dialog" onClick={()=>setOpen(true)}><Settings aria-hidden="true"/></button>
 {open&&(!finished||review)&&<GameToolsSheet onHome={onHome} onClose={()=>setOpen(false)} sound={sound} onSound={onSound} zoom={zoom} onZoom={onZoom} onHelp={onHelp} finished={finished} timed/>}</>;
}
export function TurnBoardButton({onTurn,disabled,turned}:{onTurn:()=>void;disabled:boolean;turned:boolean}){
 return <button className="turn-board" onClick={event=>{onTurn();event.currentTarget.closest('.viewport-play')?.querySelector<HTMLElement>('.letter-board')?.focus({preventScroll:true});}} disabled={disabled} aria-label="Tahtayı döndür" aria-pressed={turned}><svg className="turn-board-icon" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M12 8v12M16 8v12M8 12h12M8 16h12M4 12a10 10 0 0 1 17-5M21 3v4h-4M24 16a10 10 0 0 1-17 5M7 25v-4h4"/></svg></button>;
}
export function PlayControls({nudge=null,settingsOnly=false,hideSettings=false,onHome,paused,onPause,zoom,onZoom,sound,onSound,hints,gift=false,onHint,onHelp,canPause=true,completed=false,blocked=false,busy=false,onTurn,turned=false,onSkipResult}:{/** While this stays the same the player has found nothing new (nudge.ts). */nudge?:string|null;gift?:boolean;settingsOnly?:boolean;hideSettings?:boolean;onHome?:()=>void;onTurn?:()=>void;turned?:boolean;paused:boolean;onPause:()=>void;zoom:boolean;onZoom:()=>void;sound:boolean;onSound:()=>void;hints:number;onHint:()=>void;onHelp:()=>void;canPause?:boolean;completed?:boolean;blocked?:boolean;busy?:boolean;onSkipResult?:()=>void}){
 const [menu,setMenu]=useState(false),resume=useRef(false),lamp=useRef<HTMLButtonElement>(null);
 useEffect(()=>nudge===null?undefined:startNudge(on=>lamp.current?.toggleAttribute('data-nudge',on)),[nudge]);
 const open=()=>{resume.current=canPause&&!paused&&!completed;if(resume.current)onPause();setMenu(true);};
 const close=(shouldResume=true)=>{setMenu(false);const owned=resume.current;resume.current=false;if(owned&&shouldResume)onPause();};
 return <>{!settingsOnly&&<div className={'play-controls'+(completed?' is-review':'')}>
 {!completed&&<button ref={lamp} className={'button primary hint-button'+(gift?' is-gift':'')} aria-label={gift?`Hediye ipucu · ${hints} kaldı · yıldızını etkilemez`:`İpucu · ${hints} kaldı`} disabled={paused||blocked||hints===0} aria-busy={busy||undefined} onClick={onHint}>{busy?<LoaderCircle size={19} className="spin"/>:<Lightbulb aria-hidden="true"/>}<span aria-hidden="true">{hints}</span></button>}
 {completed&&(onSkipResult
  ? <button type="button" className="button journey-skip-reward" onClick={onSkipResult}>Sonuca geç<ArrowRight size={16} aria-hidden="true"/></button>
  : <span className="flex items-center gap-3"><Check size={17}/>İnceleme</span>)}
 {onTurn&&<TurnBoardButton onTurn={onTurn} disabled={paused||blocked} turned={turned}/>}
 {!hideSettings&&<button className="icon-button game-settings-trigger" onClick={open} aria-label="Ayarlar" aria-haspopup="dialog"><Settings aria-hidden="true"/></button>}</div>}{settingsOnly&&<button className="icon-button game-settings-trigger" onClick={open} aria-label="Ayarlar" aria-haspopup="dialog"><Settings aria-hidden="true"/></button>}
 {menu&&<GameToolsSheet onHome={onHome} onClose={close} sound={sound} onSound={onSound} zoom={zoom} onZoom={onZoom} onHelp={onHelp} finished={completed} timed={!canPause}/>}
 </>;
}
export {GuideBook as Help} from './GuideBook';
export {shareLink} from '@/lib/platform/sharing';
