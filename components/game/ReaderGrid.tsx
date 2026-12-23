'use client';
import {useState,type CSSProperties} from 'react';
import {surfaceLine} from '@/lib/game/board-projection';
import type {Cell,Stroke} from '@/lib/game/engine';
import {usePhoneComfort} from '@/lib/platform/comfort';

/**
 * The board as VoiceOver reads it: one button per letter, laid over the drawn board only while the
 * reader is on. A word is its first letter, then its last; the drag surface underneath stays as it is.
 */
export function ReaderGrid({grid,strokes,anchor,hint,onTap}:{grid:string[][];strokes:readonly Stroke[];anchor:Cell|null;hint?:Cell|null;onTap:(cell:Cell)=>void}){
 const {reader}=usePhoneComfort(),[said,setSaid]=useState('');
 // A balloon board: say once that letters have moved. Open sky itself is not read.
 const sky=grid.reduce((sum,row)=>sum+row.filter(letter=>!letter).length,0),[seen,setSeen]=useState(sky);
 if(sky!==seen){setSeen(sky);if(sky>seen)setSaid('Kelime uçtu. Üstündeki harfler aşağı indi.');}
 if(!reader)return null;
 const shape={rows:grid.length,columns:grid[0]?.length??0},found=new Set(strokes.flatMap(s=>surfaceLine(s.a,s.b,shape).map(String)));
 const tap=(cell:Cell,letter:string)=>{
  if(!anchor)setSaid(letter+' seçildi. Kelimenin son harfine dokun.');
  else if(String(anchor)===String(cell))setSaid('Seçim kaldırıldı.');
  else setSaid(`${surfaceLine(anchor,cell,shape).map(([r,c])=>grid[r]![c]).join('')} okundu.`);
  onTap(cell);
 };
 return <div className="reader-grid" role="group" aria-label="Harfler" style={{'--n':shape.columns} as CSSProperties}>
  {grid.map((row,r)=>row.map((letter,c)=>!letter?<span key={r+','+c} aria-hidden="true"/>:<button type="button" key={r+','+c} aria-pressed={!!anchor&&anchor[0]===r&&anchor[1]===c}
   aria-label={`${letter}, ${r+1}. satır, ${c+1}. sütun${found.has(r+','+c)?', bulundu':''}${hint&&hint[0]===r&&hint[1]===c?', ipucu':''}`} onClick={()=>tap([r,c],letter)}/>))}
  <span className="sr-only" role="status">{said}</span>
 </div>;
}
