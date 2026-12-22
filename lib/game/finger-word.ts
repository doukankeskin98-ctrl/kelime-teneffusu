import type {Cell} from './engine.ts';

/** Where the letters gathered so far float while a finger draws. Presentation only.
 * Drawing down or sideways, the bubble hovers above the fingertip. Drawing up, the letters still
 * to come lie above the finger, so the bubble steps aside: next to the ray, never on it. */
export interface FingerWordPlace {x:number;y:number;tile:number;width:number;height:number}
export const FINGER_TILE_MIN=15,FINGER_TILE_MAX=27,FINGER_TILE_GAP=3,FINGER_WORD_PAD=7;
const EDGE=4;
export function fingerWordPlace({letters,start,end,tip,cell,columns,over=0}:{letters:number;start:Cell;end:Cell;/** Ink end in cells, [row, column]. */tip:Cell;/** One square, pixels. */cell:readonly [number,number];columns:number;/** Room above the board that the bubble may use, pixels. */over?:number}):FingerWordPlace{
 const n=Math.max(1,letters),[cw,ch]=cell,board=cw*columns,up=end[0]<start[0],side=Math.sign(end[1]-start[1]);
 const tx=tip[1]*cw,ty=tip[0]*ch,clear=cw*.62;
 // Beside an upward ray: on the side the ray is leaving, or on the roomier side of a straight one.
 const left=side?side>0:tx>=board/2,room=up?(left?tx-clear:board-tx-clear)-EDGE:board-2*EDGE;
 const fit=(space:number)=>(space-2*FINGER_WORD_PAD-(n-1)*FINGER_TILE_GAP)/n;
 const tile=Math.max(FINGER_TILE_MIN,Math.min(FINGER_TILE_MAX,Math.floor(fit(room))));
 const width=n*tile+(n-1)*FINGER_TILE_GAP+2*FINGER_WORD_PAD,height=Math.round(tile*1.18)+2*FINGER_WORD_PAD;
 const free=up?(left?tx-clear-width:tx+clear):tx-width/2;
 const x=Math.max(EDGE,Math.min(board-width-EDGE,free));
 const y=Math.max(-over,ty-(up?ch*.35:ch*.95)-height);
 return {x:Math.round(x*2)/2,y:Math.round(y*2)/2,tile,width,height};
}
/** The light that runs along an ink bar, on its upper edge. */
export function inkGloss(a:readonly [number,number],b:readonly [number,number]){
 const dx=b[1]-a[1],dy=b[0]-a[0],length=Math.hypot(dx,dy)||1;let nx=dy/length,ny=-dx/length;
 if(ny>0||ny===0&&nx>0){nx=-nx;ny=-ny;}
 return {x1:a[1]+nx*.25,y1:a[0]+ny*.25,x2:b[1]+nx*.25,y2:b[0]+ny*.25};
}
