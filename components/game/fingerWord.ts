import type {Cell} from '@/lib/game/engine';
import {fingerWordPlace} from '@/lib/game/finger-word';

/** The bubble that follows a drawing finger. One node, written straight to the DOM: React never
 * renders while a finger moves. The topic band keeps the same letters for everything but touch. */
export function fingerWord(board:HTMLElement){
 let bubble:HTMLElement|undefined,letters:HTMLElement[]=[],shown='',tile=0,screen:Element|null=null;
 const open=()=>{
  if(bubble)return bubble;
  bubble=document.createElement('div');bubble.className='finger-word';bubble.setAttribute('aria-hidden','true');bubble.hidden=true;
  board.appendChild(bubble);screen=board.closest('.play-screen');return bubble;
 };
 return {
  show(word:string,start:Cell,end:Cell,tip:Cell,rect:{width:number;height:number;top:number},rows:number,columns:number){
   const node=open(),text=[...word],place=fingerWordPlace({letters:text.length,start,end,tip,cell:[rect.width/columns,rect.height/rows],columns,over:Math.min(64,Math.max(0,rect.top-8))});
   if(shown!==word){
    while(letters.length<text.length){const letter=document.createElement('b');node.appendChild(letter);letters.push(letter);}
    letters.forEach((letter,i)=>{const value=text[i]??'',was=letter.hidden||letter.textContent!==value;letter.hidden=!value;if(was)letter.textContent=value;letter.classList.toggle('is-last',i===text.length-1);});
    shown=word;
   }
   if(tile!==place.tile){tile=place.tile;node.style.setProperty('--tile',tile+'px');}
   node.style.transform=`translate3d(${place.x}px,${place.y}px,0)`;
   if(node.hidden){node.hidden=false;screen?.setAttribute('data-finger-word','');}
  },
  hide(){if(!bubble||bubble.hidden)return;bubble.hidden=true;shown='';screen?.removeAttribute('data-finger-word');},
  remove(){this.hide();bubble?.remove();bubble=undefined;letters=[];tile=0;},
 };
}
