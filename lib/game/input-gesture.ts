import {match,type Cell,type Puzzle,type Stroke,type Target} from './engine.ts';
import {dimensions,gridShape,type BoardShape} from './board-projection.ts';
/** Extra center tolerance between cells; on-ray cell interiors are also valid. */
export const CELL_HIT_RADIUS=.47;
export type GestureStep={cell:Cell;axis:Cell|null};
function isInsideCell(point:Cell,cell:Cell){
 return point[0]>=cell[0]&&point[0]<cell[0]+1&&point[1]>=cell[1]&&point[1]<cell[1]+1;
}
// A captured finger can drift just over the frame while following its outer
// row or column. Only the perpendicular coordinate in this small outside band
// is projected back onto the ray. Interior neighbours and diagonals stay exact.
function edgeContact(start:Cell,direction:Cell,point:Cell,size:BoardShape):Cell{
 const fixed=direction[0]===0?0:direction[1]===0?1:null;
 if(fixed===null)return point;
 const value=point[fixed],index=start[fixed],limit= fixed===0?dimensions(size).rows:dimensions(size).columns;
 const outsideFirst=index===0&&value>=-.45&&value<0;
 const outsideLast=index===limit-1&&value>=limit&&value<=limit+.45;
 if(!outsideFirst&&!outsideLast)return point;
 return fixed===0?[index+.5,point[1]]:[point[0],index+.5];
}
/** Search the sampled ray, including endpoints skipped by a fast swipe.
 * Ambiguous prefixes wait for release so the longer target stays selectable.
 * Only caller-supplied unlocked targets are eligible; no placements are needed.
 */
export function earlyWordEnd(board:Pick<Puzzle,'grid'|'size'>,targets:Target[],strokes:Stroke[],start:Cell,end:Cell):Cell|null{
 const dy=end[0]-start[0],dx=end[1]-start[1],length=Math.max(Math.abs(dy),Math.abs(dx))+1;
 if(length<2||dy&&dx&&Math.abs(dy)!==Math.abs(dx))return null;
 const dr=Math.sign(dy),dc=Math.sign(dx),found=new Set(strokes.map(s=>s.id));
 const words=targets.filter(t=>!found.has(t.id)).flatMap(t=>[t.text,[...t.text].reverse().join('')]);
 let ray='';const {rows,columns}=gridShape(board.grid);
 for(let r=start[0],c=start[1];r>=0&&c>=0&&r<rows&&c<columns;r+=dr,c+=dc)ray+=board.grid[r]![c];
 const candidates=words.filter(word=>ray.startsWith(word));
 const word=candidates.filter(word=>word.length>=2&&word.length<=length&&!candidates.some(long=>long.length>word.length&&long.startsWith(word))).sort((a,b)=>a.length-b.length)[0];
 return word?[start[0]+dr*(word.length-1),start[1]+dc*(word.length-1)]:null;
}
// A finger can straddle the boundary between two letters. On lift, allow only
// endpoints physically within that small contact margin on the established ray.
// An exact match takes priority; two plausible words must never award either.
export function touchReleaseWord(board:Pick<Puzzle,'grid'|'size'>,targets:Target[],found:Stroke[],
 start:Cell,end:Cell,down:Cell,up:Cell,margin:number):{a:Cell;b:Cell}|null {
 const dy=end[0]-start[0],dx=end[1]-start[1],steps=Math.max(Math.abs(dy),Math.abs(dx));
 if(steps<2||!targets.length||margin<=0||!Number.isFinite(margin))return null;
 if(dy&&dx&&Math.abs(dy)!==Math.abs(dx))return null;
 const puzzle={...board,targets};
 if(match(puzzle,start,end))return null;
 const dr=Math.sign(dy),dc=Math.sign(dx);
 const within=(p:Cell,c:Cell)=>Math.hypot(
  Math.max(c[0]-p[0],0,p[0]-c[0]-1),Math.max(c[1]-p[1],0,p[1]-c[1]-1)
 )<=Math.min(margin,.12);
 let result:{a:Cell;b:Cell}|null=null;
 for(const deltaA of [0,-1,1]){
  const a:Cell=[start[0]+deltaA*dr,start[1]+deltaA*dc];
  if(!within(down,a))continue;
  for(const deltaB of [0,1,-1]){
   if(deltaA===0&&deltaB===0)continue;
   const b:Cell=[end[0]+deltaB*dr,end[1]+deltaB*dc];
   if(!within(up,b))continue;
   const target=match(puzzle,a,b);
   if(!target||target.text.length<4||found.some(s=>s.id===target.id))continue;
   if(result)return null;
   result={a,b};
  }
 }
 return result;
}
/** How far (in cells) a moving finger may drift sideways off a ray and still extend it.
 * It widens with distance from the anchor because a thumb arcs on long words. Straight
 * rays stop short of the next row's centre; diagonal neighbours sit 0.71 off the ray,
 * so a diagonal never reaches them. */
export function rayDrift(direction:Cell,along:number,release=false){
 const diagonal=direction[0]!==0&&direction[1]!==0,distance=Math.abs(along);
 const extra=release?.04:0;
 return diagonal?Math.min(.7,.45+.05*distance+extra):Math.min(.75,.5+.08*distance)+extra;
}
function sideways(start:Cell,direction:Cell,point:Cell){
 const [dr,dc]=direction;
 return Math.abs((point[0]-start[0]-.5)*dc-(point[1]-start[1]-.5)*dr)/Math.hypot(dr,dc);
}
function followsRay(start:Cell,direction:Cell,contact:Cell,projection:number,length:number,outside:boolean,release:boolean){
 // The anchor's neighbours and samples beyond the frame keep the exact letter tests.
 // Midway between two letters along the ray is ambiguous: drift waits for the next one.
 if(length<2||outside)return false;
 if(Math.abs(projection-length)>.4||sideways(start,direction,contact)>rayDrift(direction,projection,release))return false;
 // Drift lies on an off-ray letter: a finger resting near that letter's centre is on it,
 // not drifting, so the ray waits instead of taking the next letter.
 const own:Cell=[Math.floor(contact[0]),Math.floor(contact[1])];
 const onRay=(own[0]-start[0])*direction[1]===(own[1]-start[1])*direction[0];
 return onRay||Math.hypot(contact[0]-own[0]-.5,contact[1]-own[1]-.5)>=.35;
}
export function advanceGesture(start:Cell,current:Cell,axis:Cell|null,point:Cell,size:BoardShape,release=false,downContact?:Cell):GestureStep{
 const unchanged={cell:current,axis},shape=dimensions(size),limits=[shape.rows,shape.columns];
 if(!point.every(Number.isFinite)||limits.some(n=>!Number.isInteger(n)||n<1))return unchanged;
 // Pointer capture may carry a fast swipe beyond the board. Limit that grace to
 // two cells: ordinary finger overshoot is accepted, remote/corrupt samples are not.
 if(point.some((value,i)=>value< -2||value>limits[i]!+2))return unchanged;
 // Close to the anchor, its centre can be almost half a cell away from the
 // contact. Trust the finger's heading when it agrees with the neighbour it hit.
 if(downContact){
  const row=Math.floor(point[0]),col=Math.floor(point[1]),dr=row-start[0],dc=col-start[1];
  if(row>=0&&row<shape.rows&&col>=0&&col<shape.columns&&Math.max(Math.abs(dr),Math.abs(dc))===1){
   const y=point[0]-downContact[0],x=point[1]-downContact[1];
   const angle=Math.round(Math.atan2(y,x)/(Math.PI/4))*Math.PI/4;
   if(Math.hypot(y,x)>=.5&&Math.round(Math.sin(angle))===dr&&Math.round(Math.cos(angle))===dc){
    return {cell:[row,col],axis:[dr,dc]};
   }
  }
 }
 const dy=point[0]-start[0]-.5,dx=point[1]-start[1]-.5;
 if(Math.hypot(dy,dx)<.5&&!axis)return unchanged;
 // The first letter is the anchor, not the first direction. Re-evaluate the ray
 // from the current contact so a player can pivot without lifting or backtracking.
 // Entering an on-ray cell selects it. Between rays the last selection is retained.
 const angle=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4;
 const direction:Cell=[Math.round(Math.sin(angle))||0,Math.round(Math.cos(angle))||0];
 const [dr,dc]=direction,projection=(dy*dr+dx*dc)/(dr*dr+dc*dc),step=Math.round(projection);
 let low=-Infinity,high=Infinity;
 // Constant-time bounds, even if a captured pointer reports far outside the board.
 for(let i=0;i<2;i++){const d=direction[i]!,origin=start[i]!;if(d){const a=-origin/d,b=(limits[i]!-1-origin)/d;low=Math.max(low,Math.min(a,b));high=Math.min(high,Math.max(a,b));}}
 const length=Math.max(low,Math.min(high,step));
 const cell:Cell=[start[0]+dr*length,start[1]+dc*length];
 const outside=point.some((value,i)=>value<=0||value>=limits[i]!);
 const excess=outside?projection-Math.max(low,Math.min(high,projection)):0;
 const contact=edgeContact(start,direction,point,size);
 const distance=Math.hypot(contact[0]-dr*excess-cell[0]-.5,contact[1]-dc*excess-cell[1]-.5);
 // A finger inside this on-ray letter must select it, including its corners.
 // The old circular gate rejected diagonal corners while the ink already covered
 // the final glyph. Do not clamp here: outside capture keeps its bounded drift test.
 // Center tolerance still absorbs small gaps and a last-sample direction change.
 // Between letters a thumb drifts and arcs off the ray; while it stays within the
 // ray's drift band the selection keeps following instead of freezing.
 if(!isInsideCell(contact,cell)&&distance>(release?.65:CELL_HIT_RADIUS)&&!followsRay(start,direction,contact,projection,length,outside,release))return unchanged;
 return {cell,axis:direction};
}

/** Continuous ink in board coordinates; never used to accept a letter or a word. */
export function gestureTip(start:Cell,current:Cell,axis:Cell|null,point:Cell,size:BoardShape):Cell{
 const origin:Cell=[start[0]+.5,start[1]+.5],shape=dimensions(size),limits=[shape.rows,shape.columns];
 if(!point.every(Number.isFinite)||limits.some(n=>n<1))return origin;
 const dy=point[0]-origin[0],dx=point[1]-origin[1];
 const angle=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4;
 const direction=axis??[Math.round(Math.sin(angle))||0,Math.round(Math.cos(angle))||0];
 const [dr,dc]=direction;
 const projection=(dy*dr+dx*dc)/(dr*dr+dc*dc);
 // Follow the finger freely within the selected letter. A sample in an adjacent
 // cell can project onto the next letter even though the word still ends here.
 const selectedLength=Math.max(Math.abs(current[0]-start[0]),Math.abs(current[1]-start[1]));
 const contact=edgeContact(start,direction,point,size);
 // Within the drift band the ink reaches the selected letter's far edge, so it keeps
 // moving with the finger up to the point where the next letter is taken.
 let limit=isInsideCell(contact,current)?Infinity:selectedLength>=2&&sideways(start,direction,contact)<=rayDrift(direction,projection)?selectedLength+.5:selectedLength;
 for(let i=0;i<2;i++){
  const delta=direction[i]!;
  if(delta>0)limit=Math.min(limit,limits[i]!-1-start[i]!);
  else if(delta<0)limit=Math.min(limit,start[i]!);
 }
 const step=Math.max(0,Math.min(limit,projection));
 return [origin[0]+dr*step,origin[1]+dc*step];
}
