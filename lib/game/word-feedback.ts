import {snapLine,type Puzzle,type Stroke,type Target} from './engine.ts';
import {gridShape} from './board-projection.ts';
import {viewCell} from './board-view.ts';

export const WORD_FLIGHT_MS=720,WORD_LANDING_MS=180,WORD_RESULT_DELAY_MS=1040;
export const RESULT_EXIT_MS=170;
/** A hard chapter's board breaks after its words do; the result waits this much longer to show it. */
export const BOARD_FINALE_EXTRA_MS=220;
type FlightRect={left:number;top:number;width:number;height:number};

/** A confirmed part travels from its real (possibly turned) stroke to its rack slot. */
export function wordFlightPlan(board:Pick<Puzzle,'size'|'grid'>,stroke:Stroke,target:Target,turned:boolean,rect:FlightRect,root:Pick<FlightRect,'left'|'top'>,dest:FlightRect){
 const shape=gridShape(board.grid);
 const cells=snapLine(stroke.a,stroke.b,board.size);
 if(cells.length<2||cells.length>16)return null;
 const text=cells.map(([r,c])=>board.grid[r]?.[c]??'').join('');
 if(text!==target.text&&[...text].reverse().join('')!==target.text)return null;
 const [r1,c1]=viewCell(stroke.a,shape,turned),[r2,c2]=viewCell(stroke.b,shape,turned);
 return {text:target.text,x:rect.left-root.left+(c1+c2+1)*rect.width/(2*shape.columns),
  y:rect.top-root.top+(r1+r2+1)*rect.height/(2*shape.rows),
  tx:dest.left-root.left+dest.width/2,ty:dest.top-root.top+dest.height/2};
}

/** Separate lift, travel and landing; linear timeline keeps the lift from being rushed. */
export function wordFlightFrames(tile:{x:number;y:number;tx:number;ty:number},scale:number){
 const {x,y,tx,ty}=tile,pose=(px:number,py:number,s:number)=>`translate(${px}px,${py}px) translate(-50%,-50%) scale(${s})`;
 return [
  {transform:pose(x,y,1),opacity:1,offset:0,easing:'cubic-bezier(.2,.7,.3,1)'},
  {transform:pose(x,y-14,1.12),opacity:1,offset:.23,easing:'cubic-bezier(.42,0,.24,1)'},
  {transform:pose(tx,ty,scale*1.08),opacity:1,offset:.88,easing:'ease-out'},
  {transform:pose(tx,ty,scale),opacity:1,offset:.96},
  {transform:pose(tx,ty,scale),opacity:0,offset:1},
 ];
}

/** Presentation-only acknowledgement. Never grants a word, points or rewards. */
export function wordFeedbackLedger(scope:string,ids:readonly string[]){
 let current=scope,seen=new Set(ids),local=new Set<string>(),previewed:string|undefined;
 return {
  consume(nextScope:string,confirmed:readonly string[],visible=true,preview?:string):string[]{
   if(current!==nextScope){current=nextScope;seen=new Set(confirmed);local.clear();previewed=undefined;return [];}
   const fresh=confirmed.filter(id=>!seen.has(id)&&!local.has(id));
   // Consume before animation; cancelled/reduced/hidden effects must not replay.
   for(const id of confirmed)seen.add(id);
   // A local match can start the decoration before the server round trip.
   // ACK consumes it silently; withdrawal permits a fresh retry of the same word.
   if(preview&&!seen.has(preview)&&preview!==previewed){fresh.push(preview);local.add(preview);}
   previewed=preview&&!seen.has(preview)?preview:undefined;
   return visible?[...new Set(fresh)]:[];
  },
 };
}
