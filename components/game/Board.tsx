'use client';
import {DrawGuide} from './DrawGuide';
import {gameIsActive} from '@/lib/platform/runtime';
import '@/lib/game/browser-compat';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type KeyboardEvent,type ReactNode} from 'react';
import {attachBoardSize,setBoardDrawing} from '@/lib/game/viewport';
import {attachLegacyTouch,type BoardPointer} from '@/lib/game/legacy-ui';
import {type Cell,type Puzzle,type Stroke,type Target} from '@/lib/game/engine';
import {advanceGesture,earlyWordEnd,gestureTip,touchReleaseWord} from '@/lib/game/input-gesture';
import {gridShape,surfaceLine} from '@/lib/game/board-projection';
import {track} from '@/lib/game/telemetry';
import {flushSync} from 'react-dom';
import {inkColor,inkPattern,strokeColor,type WordInk} from '@/lib/game/stroke-color';
import {ReaderGrid} from './ReaderGrid';
import {InkPatterns} from './InkPatterns';
import {inkGloss} from '@/lib/game/finger-word';
import {fingerWord} from './fingerWord';
export {strokeColor};
type Drag={cells:Cell[];id:number;source:'pointer'|'touch';type:string;start:Cell;downContact:Cell;current:Cell;axis:Cell|null;moved:boolean;tapOnly:boolean;x:number;y:number;pan:boolean;rect:DOMRect};
/** Special boards only: how a letter stands out, or how many rows it just came down. */
export type CellLook={mark?:string;fall?:number;step?:number};
export function Board({looks,overlay,ink,board,strokes,earlyTargets,paused=false,readOnly=false,blocked=false,busy=false,pan=false,statusText='Sunucu onayı bekleniyor.',zoom=false,hint,hintEnd,demonstration,onCommit,onPreview,onSelectStart,onSelectLetter,onSelectEnd,onResume}:{looks?:ReadonlyMap<string,CellLook>;overlay?:ReactNode;ink?:WordInk;board:Pick<Puzzle,'grid'|'size'>;strokes:Stroke[];earlyTargets?:Target[];paused?:boolean;readOnly?:boolean;blocked?:boolean;busy?:boolean;pan?:boolean;statusText?:string;zoom?:boolean;hint?:Cell|null;hintEnd?:Cell|null;demonstration?:{a:Cell;b:Cell}|null;onCommit:(a:Cell,b:Cell)=>void;onPreview?:(text:string)=>void;onSelectStart?:()=>void;onSelectLetter?:(depth:number)=>void;onSelectEnd?:()=>void;onResume?:()=>void}){
 const rejected=useRef<SVGGElement|null>(null),rejectTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const clearRejection=()=>{clearTimeout(rejectTimer.current);rejected.current?.remove();rejected.current=null;};
 useEffect(()=>()=>{clearTimeout(rejectTimer.current);rejected.current?.remove();bubble.current?.remove();bubble.current=null;},[]);
 const selectionSound=useRef(false);
 const soundedCells=useRef(new Set<string>());
 const initialFound=useRef(new Set(strokes.map(s=>s.id)));
 const confirmedFound=useRef(new Set(strokes.map(s=>s.id)));
 const ref=useRef<HTMLDivElement>(null),drag=useRef<Drag|null>(null),frame=useRef(0),pending=useRef<{cells:Cell[];tip?:Cell}|null>(null),contact=useRef<HTMLElement|null>(null),previewText=useRef('');
 useLayoutEffect(()=>{const element=ref.current;if(!element)return;element.classList.add('board-entering');const timer=setTimeout(()=>element.classList.remove('board-entering'),400);return()=>{clearTimeout(timer);element.classList.remove('board-entering');};},[]);
 const inkRef=useRef<SVGGElement>(null),lineRef=useRef<SVGLineElement>(null),outlineRef=useRef<SVGLineElement>(null),glossRef=useRef<SVGLineElement>(null),tipRef=useRef<SVGCircleElement>(null),bubble=useRef<ReturnType<typeof fingerWord>|null>(null),letters=useRef<(HTMLSpanElement|null)[]>([]),selected=useRef<Cell[]>([]);
 const [anchor,setAnchor]=useState<Cell|null>(null),[cursor,setCursor]=useState<Cell>([0,0]),[focused,setFocused]=useState(false);
 const {rows,columns}=gridShape(board.grid),shape={rows,columns},disabled=useRef(paused||readOnly||blocked);disabled.current=paused||readOnly||blocked;
 const signature=board.grid.map(row=>row.join('')).join('|');
 const same=(a:Cell,b:Cell)=>a[0]===b[0]&&a[1]===b[1];
 const paint=(cells:Cell[],tip?:Cell)=>{
  if(cells!==selected.current){
  for(const [r,c] of selected.current)if(!cells.some(cell=>cell[0]===r&&cell[1]===c))letters.current[r*columns+c]?.classList.remove('letter-selected');
  for(const [r,c] of cells)if(!selected.current.some(cell=>cell[0]===r&&cell[1]===c))letters.current[r*columns+c]?.classList.add('letter-selected');
  const was=selected.current.at(-1),now=cells.at(-1);
  if(was&&!(now&&same(was,now)))letters.current[was[0]*columns+was[1]]?.classList.remove('letter-tip');
  if(now){letters.current[now[0]*columns+now[1]]?.classList.add('letter-tip');tipRef.current?.setAttribute('cx',String(now[1]+.5));tipRef.current?.setAttribute('cy',String(now[0]+.5));}
  selected.current=cells;
  }
  const a=cells[0],b=cells.at(-1);
  if(a&&b)for(const line of [lineRef.current,outlineRef.current])if(line){line.setAttribute('x1',String(a[1]+.5));line.setAttribute('y1',String(a[0]+.5));line.setAttribute('x2',String(tip?.[1]??b[1]+.5));line.setAttribute('y2',String(tip?.[0]??b[0]+.5));}
  if(a&&b&&glossRef.current)for(const [name,value] of Object.entries(inkGloss([a[0]+.5,a[1]+.5],tip??[b[0]+.5,b[1]+.5])))glossRef.current.setAttribute(name,value.toFixed(3));
  const held=drag.current;
  if(a&&b&&held&&held.type==='touch'&&!held.tapOnly&&ref.current&&!disabled.current)(bubble.current??=fingerWord(ref.current)).show(cells.map(([r,c])=>board.grid[r]![c]).join(''),a,b,tip??[b[0]+.5,b[1]+.5],held.rect,rows,columns);else bubble.current?.hide();
  inkRef.current?.setAttribute('data-active',cells.length?'true':'false');
  ref.current?.setAttribute('data-selecting',cells.length?'true':'false');
 };
 const endSelection=()=>{if(!selectionSound.current)return;selectionSound.current=false;onSelectEnd?.();};
 const endSelectionRef=useRef(endSelection);endSelectionRef.current=endSelection;
 // The touched board itself is released: by the time a replaced board cleans up, its ref is already empty.
 const releaseContact=()=>{const touched=contact.current;contact.current=null;if(touched)setBoardDrawing(touched,false,window);};
 const clear=()=>{releaseContact();endSelection();soundedCells.current.clear();drag.current=null;pending.current=null;cancelAnimationFrame(frame.current);frame.current=0;setAnchor(null);paint([]);previewText.current='';onPreview?.('');};
 const clearRef=useRef(clear);clearRef.current=clear;
 useEffect(()=>{
  const blur=()=>clearRef.current(),visibility=()=>{if(document.hidden||!gameIsActive())clearRef.current();};
  window.addEventListener('blur',blur);document.addEventListener('visibilitychange',visibility);
  return ()=>{window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);};
 },[]);
 useEffect(()=>{if(paused||readOnly||blocked)clear();},[paused,readOnly,blocked]);
 useEffect(()=>{if(!busy)for(const stroke of strokes)confirmedFound.current.add(stroke.id);if(paused)for(const stroke of strokes)initialFound.current.add(stroke.id);},[strokes,busy,paused]);
 useEffect(()=>{clear();},[signature,zoom,pan]);
 useEffect(()=>{disabled.current=paused||readOnly||blocked;return ()=>{releaseContact();endSelectionRef.current();disabled.current=true;drag.current=null;pending.current=null;cancelAnimationFrame(frame.current);};},[]);
 useEffect(()=>{const element=ref.current;if(!element)return;return attachBoardSize(element,{rows,columns},zoom,(rect,reason)=>{
  // The live preview can reflow the frame. Keep the starting cell and rebase hit
  // testing instead of cancelling the gesture that caused that measurement.
  if(reason==='viewport')clearRef.current();else if(drag.current)drag.current.rect=rect;
 },window);},[rows,columns,zoom]);
 const cellAt=(x:number,y:number,rect=drag.current?.rect??ref.current!.getBoundingClientRect()):Cell=>[Math.max(0,Math.min(rows-1,Math.floor((y-rect.top)/rect.height*rows))),Math.max(0,Math.min(columns-1,Math.floor((x-rect.left)/rect.width*columns)))];
 const notifyLetters=(cells:Cell[])=>{if(disabled.current)return;let added=false;for(const cell of cells){const key=cell.join(',');if(!soundedCells.current.has(key)){soundedCells.current.add(key);added=true;}}if(added)onSelectLetter?.(cells.length);};
 const show=(cells:Cell[],tip?:Cell)=>{if(!selectionSound.current&&cells.length){selectionSound.current=true;onSelectStart?.();}const changed=cells!==selected.current;if(changed){notifyLetters(cells);const text=cells.map(([r,c])=>board.grid[r]![c]).join('');if(text!==previewText.current){previewText.current=text;onPreview?.(text);}}paint(cells,tip);};
 const showRef=useRef(show);showRef.current=show;
 const schedule=(cells:Cell[],tip:Cell,changed:boolean)=>{if(changed)notifyLetters(cells);pending.current={cells,tip};if(frame.current)return;frame.current=requestAnimationFrame(()=>{frame.current=0;if(pending.current&&!disabled.current)showRef.current(pending.current.cells,pending.current.tip);pending.current=null;});};
 const commit=(a:Cell,b:Cell)=>{
  if(!disabled.current&&!same(a,b)){
   const cells=surfaceLine(a,b,shape);notifyLetters(cells);
   const word=cells.map(([r,c])=>board.grid[r]![c]).join(''),back=[...word].reverse().join('');
   const target=earlyTargets?.find(t=>t.text===word||t.text===back);
   if(target&&!strokes.some(s=>s.id===target.id)){
    // A move can accept the word before pointerup. Install the caller's own
    // confirmed or pending stroke in the same paint as releasing our live ink.
    paint(cells);
    flushSync(()=>onCommit(a,b));
    clear();return;
   }
   if(earlyTargets?.length&&!target){
    clearRejection();paint(cells);const clone=inkRef.current?.cloneNode(true) as SVGGElement|undefined;
    if(clone){clone.removeAttribute('data-active');clone.setAttribute('class','rejected-selection');inkRef.current?.parentNode?.appendChild(clone);rejected.current=clone;rejectTimer.current=setTimeout(clearRejection,240);}
   }
  }
  clear();if(!disabled.current&&!same(a,b))onCommit(a,b);
 };
 const tap=(cell:Cell)=>{if(disabled.current)return;if(anchor){if(same(anchor,cell))clear();else{const cells=surfaceLine(anchor,cell,shape);commit(anchor,cells.at(-1)!);}}else{setAnchor(cell);show([cell]);}};
 const down=(e:BoardPointer)=>{
  clearRejection();ref.current?.classList.remove('board-entering');
  if(disabled.current||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;
  if(drag.current){const current=drag.current;if(e.input==='touch'&&current.source==='pointer'&&current.type==='touch'){current.id=e.pointerId;current.source='touch';current.rect=ref.current!.getBoundingClientRect();if(!current.tapOnly)e.preventDefault();}return;}
  const rect=ref.current!.getBoundingClientRect(),start=cellAt(e.clientX,e.clientY,rect),tapOnly=zoom&&pan&&e.pointerType!=='mouse';
  const downContact:Cell=[(e.clientY-rect.top)/rect.height*rows,(e.clientX-rect.left)/rect.width*columns];
  drag.current={cells:[start],downContact,id:e.pointerId,source:e.input??'pointer',type:e.pointerType,start,current:start,axis:null,moved:false,tapOnly,x:e.clientX,y:e.clientY,pan:false,rect};
  if(!tapOnly){contact.current=ref.current;setBoardDrawing(ref.current!,true,window);e.preventDefault();try{if(e.input!=='touch'&&typeof window.PointerEvent==='function')ref.current?.setPointerCapture?.(e.pointerId);}catch{/* Capture is optional; an active in-board swipe still works. */}if(!anchor)show(drag.current.cells);}
  const at=performance.now();requestAnimationFrame(()=>track('input_feedback',performance.now()-at));
 };
 const advance=(d:Drag,x:number,y:number,release=false)=>{
  const rect=d.rect,point:Cell=[(y-rect.top)/rect.height*rows,(x-rect.left)/rect.width*columns],step=advanceGesture(d.start,d.current,d.axis,point,shape,release,d.downContact);
  d.axis=step.axis;if(same(d.current,step.cell))return false;d.current=step.cell;d.cells=surfaceLine(d.start,d.current,shape);if(!same(d.start,step.cell))d.moved=true;return true;
 };
 const move=(e:BoardPointer)=>{
  const d=drag.current;
  if(!d||d.id!==e.pointerId||d.source!==(e.input??'pointer'))return;
  if(disabled.current)return clear();
  if(d.tapOnly){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>12)d.pan=true;return;}
  const changed=advance(d,e.clientX,e.clientY);
  if(changed&&d.moved){
   setAnchor(null);
   const end=earlyTargets&&earlyWordEnd(board,earlyTargets,strokes,d.start,d.current);
   if(end){commit(d.start,end);return;}
  }
  const point:Cell=[(e.clientY-d.rect.top)/d.rect.height*rows,(e.clientX-d.rect.left)/d.rect.width*columns];
  schedule(d.cells,gestureTip(d.start,d.current,d.axis,point,shape),changed);
 };
 const up=(e:BoardPointer)=>{
  const d=drag.current;
  if(!d||d.id!==e.pointerId||d.source!==(e.input??'pointer'))return;
  const rect=ref.current!.getBoundingClientRect();d.rect=rect;
  const cell=cellAt(e.clientX,e.clientY,rect);
  drag.current=null;pending.current=null;cancelAnimationFrame(frame.current);frame.current=0;releaseContact();
  if(disabled.current)return clear();
  if(d.tapOnly){if(!d.pan&&same(cell,d.start))tap(d.start);return;}
  advance(d,e.clientX,e.clientY,true);
  if(!d.moved){if(same(cell,d.start))tap(d.start);else clear();return;}
  const end=earlyTargets&&earlyWordEnd(board,earlyTargets,strokes,d.start,d.current);
  if(end)return commit(d.start,end);
  if(earlyTargets&&d.type==='touch'){
   const upContact:Cell=[(e.clientY-rect.top)/rect.height*rows,(e.clientX-rect.left)/rect.width*columns];
   const tolerance=Math.min(.12,6/Math.max(rect.width/columns,rect.height/rows));
   const word=touchReleaseWord(board,earlyTargets,strokes,d.start,d.current,d.downContact,upContact,tolerance);
   if(word)return commit(word.a,word.b);
  }
  commit(d.start,d.current);
 };
 const cancel=(e:BoardPointer)=>{if(drag.current?.id===e.pointerId&&drag.current.source===(e.input??'pointer'))clear();};
 const key=(e:KeyboardEvent)=>{if(paused)return;clearRejection();ref.current?.classList.remove('board-entering');const dirs:Record<string,Cell>={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};const dir=dirs[e.key];if(dir){e.preventDefault();const next:Cell=[Math.max(0,Math.min(rows-1,cursor[0]+dir[0])),Math.max(0,Math.min(columns-1,cursor[1]+dir[1]))];setCursor(next);if(anchor&&!disabled.current)show(surfaceLine(anchor,next,shape));}else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!disabled.current)tap(cursor);}else if(e.key==='Escape')clear();};
 const legacyHandlers=useRef({down,move,up,cancel:clear,pan:()=>zoom&&pan||readOnly||blocked});legacyHandlers.current={down,move,up,cancel:clear,pan:()=>zoom&&pan||readOnly||blocked};
 useEffect(()=>{const element=ref.current;if(!element)return;return attachLegacyTouch(element,()=>legacyHandlers.current,window);},[]);
 const line=(a:Cell,b:Cell)=>({x1:a[1]+.5,y1:a[0]+.5,x2:b[1]+.5,y2:b[0]+.5});
 const canResume=paused&&!readOnly&&!blocked&&!!onResume;
 const resume=()=>{if(canResume&&!document.hidden&&gameIsActive()){clear();onResume?.();}};
 const grid=useMemo(()=>board.grid.flatMap((row,r)=>row.map((ch,c)=>{const look=looks?.get(r+','+c);return <span data-cell={`${r},${c}`} data-look={[look?.fall?'fall':'',look?.mark??''].join(' ').trim()||undefined} style={{'--letter-enter-delay':Math.round(150*(r+c)/Math.max(1,rows+columns-2))+'ms',...(look?.fall?{'--fall':look.fall}:{})} as CSSProperties} ref={element=>{letters.current[r*columns+c]=element;}} key={`${r},${c}`+(look?.fall?':'+look.step:'')}>{paused&&ch?'·':ch}</span>;})),[board.grid,paused,rows,columns,looks]);
 return <div className={'board-scroll'+(zoom?' zoomed':'')}><div ref={ref} className={"letter-board"+(strokes.length?" has-found":"")} role="application" aria-busy={busy||undefined} aria-label={paused?'Kelime tahtası duraklatıldı. Hazır olduğunda devam et.':`${readOnly?'Bölüm tamamlandı. İnceleme tahtası. Klavyede oklarla harfleri incele.':blocked?'Kelime tahtası. '+statusText:'Kelime tahtası. Kaydır veya ilk ve son harfe dokun. Klavyede oklar ve Enter ile seç.'} ${focused?`${cursor[0]+1}. satır, ${cursor[1]+1}. sütun: ${board.grid[cursor[0]]?.[cursor[1]]??''}.`:''}`} tabIndex={paused?-1:0} onFocus={()=>setFocused(true)} onBlur={()=>{setFocused(false);clear();}} onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel} onContextMenu={e=>e.preventDefault()} style={{'--n':columns,'--board-rows':rows,width:'100%',background:'var(--board-paper,var(--berrak-surface,#fff))',touchAction:zoom&&pan||readOnly||blocked?'pan-x pan-y':'none'} as CSSProperties}>
  <svg viewBox={`0 0 ${columns} ${rows}`} className="board-ink" aria-hidden="true"><InkPatterns/>{!paused&&strokes.map(s=><g key={s.id} data-stroke={s.id} data-last-stroke={s===strokes.at(-1)||undefined}><line className={'stroke-outline'+(busy&&!confirmedFound.current.has(s.id)?' is-pending':'')} {...line(s.a,s.b)} strokeWidth=".94" strokeLinecap="round"/><line className={'found-stroke'+(busy&&!confirmedFound.current.has(s.id)?' is-pending':!initialFound.current.has(s.id)?' is-new':'')} onAnimationEnd={()=>initialFound.current.add(s.id)} {...line(s.a,s.b)} stroke={inkColor(ink,s.id,earlyTargets?.findIndex(t=>t.id===s.id))} strokeWidth=".84" strokeLinecap="round"/><line className="stroke-pattern" {...line(s.a,s.b)} stroke={`url(#kt-ink-${inkPattern(inkColor(ink,s.id,earlyTargets?.findIndex(t=>t.id===s.id)))})`} strokeWidth=".84" strokeLinecap="round"/><line className="stroke-gloss" {...inkGloss([s.a[0]+.5,s.a[1]+.5],[s.b[0]+.5,s.b[1]+.5])} strokeWidth=".075" strokeLinecap="round"/>{!busy&&!initialFound.current.has(s.id)&&<circle className="word-end-flash" cx={s.b[1]+.5} cy={s.b[0]+.5} r=".38" fill="none" stroke={inkColor(ink,s.id,earlyTargets?.findIndex(t=>t.id===s.id))} strokeWidth=".09"/>}</g>)}<g ref={inkRef} className="active-selection" data-active="false"><line ref={outlineRef} className="active-stroke-outline" x1=".5" y1=".5" x2=".5" y2=".5" strokeWidth="1" strokeLinecap="round"/><line ref={lineRef} className="active-line" x1=".5" y1=".5" x2=".5" y2=".5" stroke="var(--selection)" strokeWidth=".83" strokeLinecap="round"/><line ref={glossRef} className="stroke-gloss" x1=".5" y1=".5" x2=".5" y2=".5" strokeWidth=".09" strokeLinecap="round"/><circle ref={tipRef} className="active-tip" cx=".5" cy=".5" r=".46" strokeWidth=".055"/></g>{hint&&hintEnd&&!paused&&!readOnly&&!blocked&&<line className="hint-guide" {...line(hint,hintEnd)} fill="none" strokeWidth=".16" strokeDasharray=".15 .14" strokeLinecap="round"/>}{hint&&!paused&&!readOnly&&!blocked&&<circle className="hint-ring" cx={hint[1]+.5} cy={hint[0]+.5} r=".42" fill="none" strokeWidth=".075"/>}{focused&&!paused&&<rect className="keyboard-cursor" x={cursor[1]+.07} y={cursor[0]+.07} width=".86" height=".86" rx=".2" fill="none" strokeWidth=".065"/>}</svg>
  <div className="letter-grid" aria-hidden="true">{grid}</div>{overlay}{demonstration&&!paused&&!readOnly&&!blocked&&!busy&&!pan&&<DrawGuide key={demonstration.a.join(',')+':'+demonstration.b.join(',')} size={shape} a={demonstration.a} b={demonstration.b}/>}{paused&&!canResume&&<div className="board-paused"><span>Duraklatıldı</span><small>Hazır olduğunda devam et.</small></div>}
 </div>{!paused&&!readOnly&&!blocked&&<ReaderGrid grid={board.grid} strokes={strokes} anchor={anchor} hint={hint} onTap={tap}/>}{canResume&&<button type="button" className="board-paused absolute inset-0 z-10 grid size-full content-center justify-items-center rounded-[inherit] bg-white/95 text-slate-900" onClick={resume} aria-label="Oyuna devam et"><span>Duraklatıldı</span><small>Devam etmek için tahtaya dokun</small></button>}</div>;
}
