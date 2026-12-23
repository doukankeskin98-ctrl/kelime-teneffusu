import type {Cell} from '@/lib/game/engine';
import {Bird} from './GameArt';

export interface HintLine {title:string;detail:string;rest:string}
/** The swallow looks through its spyglass and the light falls on the letter. Decoration over an
 * unchanged board: it takes no touch, and the first stroke of the player puts it away. */
export function HintMoment({cell,end,rows,columns,title,detail,rest}:HintLine&{cell:Cell;end?:Cell|null;rows:number;columns:number}){
 // The bird stands on the side away from the letter, so it never covers what it is showing.
 const left=cell[1]+.5>columns/2,x=cell[1]+.5,y=cell[0]+.5;
 const eye:[number,number]=[left?columns*.31:columns*.69,rows-columns*.087],length=Math.hypot(x-eye[0],y-eye[1])||1;
 const side:[number,number]=[-(y-eye[1])/length*.78,(x-eye[0])/length*.78];
 const beam=`M${eye[0]} ${eye[1]}L${x+side[0]} ${y+side[1]}L${x-side[0]} ${y-side[1]}z`;
 return <div className={'hint-moment'+(left?' is-left':'')} aria-hidden="true">
  <svg viewBox={`0 0 ${columns} ${rows}`}>
   <defs><mask id="hint-dark" maskUnits="userSpaceOnUse" x="-3" y="-3" width={columns+6} height={rows+6}><rect x="-3" y="-3" width={columns+6} height={rows+6} fill="white"/><circle cx={x} cy={y} r=".86" fill="black"/>{end&&<line x1={x} y1={y} x2={end[1]+.5} y2={end[0]+.5} stroke="black" strokeWidth="1.1" strokeLinecap="round"/>}</mask>
    <linearGradient id="hint-beam" gradientUnits="userSpaceOnUse" x1={eye[0]} y1={eye[1]} x2={x} y2={y}><stop offset="0" stopColor="var(--gold)" stopOpacity=".9"/><stop offset="1" stopColor="var(--gold)" stopOpacity=".25"/></linearGradient></defs>
   <g className="hint-dark"><rect x="-3" y="-3" width={columns+6} height={rows+6} mask="url(#hint-dark)"/></g>
   <path className="hint-beam" d={beam} fill="url(#hint-beam)"/>
   <circle className="hint-light" cx={x} cy={y} r=".62" fill="none" strokeWidth=".12"/>
  </svg>
  <Bird pose="spyglass"/>
  <p><b>{title}</b><span className="hint-how">{detail}</span><span>{rest}</span></p>
 </div>;
}
