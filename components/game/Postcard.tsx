'use client';
import {useId,useState} from 'react';
import {Share} from '@/components/ui/icons';
import {postcardLines,postmarkDay,postmarkName} from '@/lib/game/postcards';
import {expeditionById,expeditionTheme} from '@/lib/game/discovery';
import {sceneFocus,sceneForRoute,sceneImage} from '@/lib/game/scene';
import {sharePostcard} from '@/lib/platform/postcard-image';
import {Button} from '../ui/GameUI';
import {birdImage} from './GameArt';
import {POSTCARD_INK as INK} from '../ui/art-palette';

/** Drawn in one 360×312 box. The share picture is painted from these very shapes, so what is sent
 * is what was on the screen. The photo sits under a paper frame with a hole in it. */
export const CARD={width:360,height:312,photo:{x:12,y:12,width:336,height:200}} as const;
export function PostcardArt({worldId,chapters,words,day,className=''}:{worldId:string;chapters:number;words:number;day?:string;className?:string}){
 const id=useId(),world=expeditionById(worldId);if(!world)return null;
 const scene=sceneForRoute(world.id,expeditionTheme(world)),lines=postcardLines(world.title),longest=Math.max(...lines.map(l=>l.length)),size=Math.min(40,540/longest),name=postmarkName(world.id,world.title);
 const {photo}=CARD,tall=photo.width*1.5;
 return <svg className={'postcard '+className} viewBox={`0 0 ${CARD.width} ${CARD.height}`} role="img" aria-label={`${world.title} kartpostalı. ${chapters} bölüm, ${words} kelime, 6 çıkartma.`}>
  <svg x={photo.x} y={photo.y} width={photo.width} height={photo.height} viewBox={`0 0 ${photo.width} ${photo.height}`} data-photo><image href={sceneImage(scene)} width={photo.width} height={tall} y={-(tall-photo.height)*sceneFocus(scene)/100} preserveAspectRatio="none"/></svg>
  <linearGradient id={id+'g'} x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stopColor={INK.shade} stopOpacity="0"/><stop offset="1" stopColor={INK.shade} stopOpacity=".62"/></linearGradient>
  <rect x={photo.x} y={photo.y} width={photo.width} height={photo.height} fill={`url(#${id}g)`}/>
  <path fillRule="evenodd" fill={INK.paper} d={`M8 0H352a8 8 0 0 1 8 8V304a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8ZM${photo.x+4} ${photo.y}a4 4 0 0 0-4 4V${photo.y+photo.height-4}a4 4 0 0 0 4 4H${photo.x+photo.width-4}a4 4 0 0 0 4-4V${photo.y+4}a4 4 0 0 0-4-4Z`}/>
  <g className="postcard-title" fill={INK.title} stroke={INK.outline} strokeWidth={size*.2} strokeLinejoin="round" paintOrder="stroke" fontSize={size} fontWeight="900">{lines.map((line,i)=><text key={line} x={photo.x+16} y={photo.y+photo.height-18-(lines.length-1-i)*size*1.02}>{line}</text>)}</g>
  <g className="postcard-note" fill={INK.note} fontSize="17" fontWeight="700"><text x="20" y="243">{chapters} bölüm, {words} kelime,</text><text x="20" y="265">6 çıkartma.</text><text x="20" y="292" fontWeight="900" fontSize="19">Buradaydım!</text></g>
  <g data-stamp><path fill={INK.stamp} d={perforated(276,222,66,78)}/><rect x="282" y="228" width="54" height="66" fill={INK.sky}/><image href={birdImage('fly')} x="282" y="234" width="54" height="54"/></g>
  <g className="postcard-mark" fill="none" stroke={INK.mark} strokeWidth="2.4" opacity=".88"><g transform="rotate(-11 246 262)">
   <circle cx="246" cy="262" r="44"/><circle cx="246" cy="262" r="40" strokeWidth="1.2"/>
   <path id={id+'t'} d="M216 262a30 30 0 0 1 60 0" stroke="none"/><path id={id+'b'} d="M210.5 262a35.5 35.5 0 0 0 71 0" stroke="none"/>
   <g fill={INK.mark} stroke="none" fontWeight="900" textAnchor="middle"><text fontSize={Math.min(11,100/name.length)} letterSpacing=".04em"><textPath href={`#${id}t`} startOffset="50%">{name}</textPath></text>
    <text x="246" y="268" fontSize="16">{postmarkDay(day)}</text>
    {day&&<text fontSize="9" letterSpacing=".12em"><textPath href={`#${id}b`} startOffset="50%">TAMAM</textPath></text>}</g>
  </g></g>
 </svg>;
}
/** The toothed edge of a stamp. */
function perforated(x:number,y:number,w:number,h:number){
 const r=3,nx=Math.round(w/(r*3)),ny=Math.round(h/(r*3)),sx=w/nx,sy=h/ny;let d=`M${x} ${y}`;
 const side=(n:number,dx:number,dy:number)=>{for(let i=0;i<n;i++){const gap=(Math.hypot(dx,dy)-r*2)/2/Math.hypot(dx,dy);d+=`l${dx*gap} ${dy*gap}a${r} ${r} 0 0 0 ${dx/Math.hypot(dx,dy)*r*2} ${dy/Math.hypot(dx,dy)*r*2}l${dx*gap} ${dy*gap}`;}};
 side(nx,sx,0);side(ny,0,sy);side(nx,-sx,0);side(ny,0,-sy);
 return d+'Z';
}

/** Sends the postcard that is on the same window. The label itself says what happened. */
export function SharePostcard({title,wide=false}:{title:string;wide?:boolean}){
 const [label,setLabel]=useState('Gönder');
 const send=async(button:HTMLElement)=>{
  const card=button.closest('dialog')?.querySelector<SVGSVGElement>('svg.postcard');if(!card)return;
  setLabel('Hazırlanıyor…');const result=await sharePostcard(card,`${title} kartpostalım`);
  setLabel(result==='failed'?'Tekrar dene':result==='saved'?'İndirildi':'Gönder');
 };
 if(wide)return <Button kind="primary" aria-busy={label==='Hazırlanıyor…'} onClick={event=>{if(label!=='Hazırlanıyor…')void send(event.currentTarget);}}><Share size={20} aria-hidden="true"/><span role="status">{label==='Gönder'?'Kartpostalı gönder':label}</span></Button>;
 return <button type="button" aria-label="Kartpostalı gönder" aria-busy={label==='Hazırlanıyor…'} onClick={event=>{if(label!=='Hazırlanıyor…')void send(event.currentTarget);}}><Share aria-hidden="true"/><small role="status">{label}</small></button>;
}
