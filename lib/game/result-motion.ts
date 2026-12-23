import {observeGameActivity} from '../platform/activity.ts';
import {gameIsActive} from '../platform/runtime';
import {animate, type AnimationSequence} from 'motion';

/** A disposable presentation. Nothing here writes progress or delays navigation. */
export function playResultSequence(root:HTMLElement,traceBoard=false){
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const reduced=()=>motion.matches||document.documentElement.dataset['reduceMotion']==='true';
 if(reduced()||document.hidden||!gameIsActive())return ()=>{};
 const piece=root.querySelector<SVGCircleElement>('.world-piece.just-earned');
 const dialog=root.closest?.('dialog');
 const landing=traceBoard&&piece&&dialog ? .42 : 0;
 const sequence:AnimationSequence=[];
 if(landing&&dialog){
  for(const node of dialog.querySelectorAll<HTMLElement>('.modal-head h2,.modal-actions,.result-subtitle')){
   sequence.push([node,{opacity:[0,1]},{at:landing,duration:.18}]);
  }
 }
 root.querySelectorAll<HTMLElement>('.result-star.earned').forEach((star,index)=>{
  sequence.push([star,{transform:['scale(.62) rotate(-12deg)','scale(1.08) rotate(2deg)','scale(1) rotate(0deg)'],opacity:[0,1,1]},{at:landing+index*.085,duration:.32,ease:[.16,1,.3,1]}]);
 });
 const portrait=root.querySelector<HTMLElement>('.result-world-art');
 if(portrait)sequence.push([portrait,{transform:['scale(.88)','scale(1)'],opacity:[.45,1]},{at:.18,duration:.38,ease:[.16,1,.3,1]}]);
 // A new album sticker spins in over the ring, then its copy travels down to its own slot.
 const sticker=root.querySelector<HTMLElement>('.result-sticker'),slot=root.querySelector<HTMLElement>('.result-slot.is-new'),copy=slot?.firstElementChild;
 if(sticker)sequence.push([sticker,{transform:['perspective(700px) scale(.2) rotateY(-200deg)','perspective(700px) scale(1.12) rotateY(12deg)','perspective(700px) scale(1) rotateY(0deg)'],opacity:[0,1,1]},{at:landing+.16,duration:.62,ease:[.16,1,.3,1]}]);
 // A finished world: the card drops on the table, then the postmark comes down on it.
 const card=root.querySelector<SVGElement>('svg.postcard'),mark=root.querySelector<SVGElement>('.postcard-mark'),courier=root.querySelector<HTMLElement>('.postcard-courier');
 if(card)sequence.push([card,{transform:['translateY(-46px) rotate(7deg) scale(1.14)','translateY(0) rotate(-2.6deg) scale(1)'],opacity:[0,1]},{at:.24,duration:.42,ease:[.16,1,.3,1]}]);
 if(mark)sequence.push([mark,{transform:['scale(1.7)','scale(.96)','scale(1)'],opacity:[0,1,.88]},{at:.86,duration:.26,ease:'easeIn'}]);
 if(courier)sequence.push([courier,{transform:['translate(-90px,-60px) rotate(-14deg)','translate(0,0) rotate(0deg)'],opacity:[0,1]},{at:1.02,duration:.5,ease:[.16,1,.3,1]}]);
 if(piece)sequence.push([piece,{opacity:[0,1]},{at:landing||.5,duration:.08}]);
 const stamp=root.querySelector<HTMLElement>('.result-world-count');
 if(stamp)sequence.push([stamp,{transform:['translateX(-50%) translateY(8px) scale(.85)','translateX(-50%) translateY(0) scale(1)'],opacity:[0,1]},{at:.52,duration:.26,ease:[.16,1,.3,1]}]);
 const caption=root.querySelector<HTMLElement>('.result-world-caption');
 if(caption)sequence.push([caption,{opacity:[0,1]},{at:.62,duration:.16}]);
 if(!sequence.length)return ()=>{};
 const playback=animate(sequence);
 // CSS is the final state: cancellation immediately restores it, even mid-flight.
 let trace:SVGSVGElement|undefined,frame=0,drop=0;const drops:Animation[]=[];
 if(sticker&&slot&&copy&&dialog)drop=requestAnimationFrame(()=>{
  const from=sticker.getBoundingClientRect(),to=copy.getBoundingClientRect();
  if(!dialog.open||!to.width||reduced()||!gameIsActive())return;
  const dx=from.x+from.width/2-to.x-to.width/2,dy=from.y+from.height/2-to.y-to.height/2,delay=(landing+.86)*1000;
  drops.push(copy.animate([{transform:`translate(${dx}px,${dy}px) scale(${from.width/to.width})`,opacity:0},{opacity:1,offset:.2},{transform:'none',opacity:1}],{delay,duration:520,easing:'cubic-bezier(.5,0,.2,1)',fill:'backwards'}),
   slot.animate([{transform:'none'},{transform:'scale(1.2)'},{transform:'none'}],{delay:delay+480,duration:280,easing:'ease-out'}));
 });
 if(landing&&piece&&dialog)frame=requestAnimationFrame(()=>{
  const line=document.querySelector<SVGLineElement>('.chapter-play.is-celebrating [data-last-stroke] .found-stroke');
  const ink=line?.getScreenCTM(),ring=piece.ownerSVGElement,sector=piece.getScreenCTM();
  if(!dialog.open||!line||!ink||!ring||!sector||reduced()||!gameIsActive())return;
  const start=new DOMPoint(line.x2.baseVal.value,line.y2.baseVal.value).matrixTransform(ink);
  // One arc per chapter. Fly the awarded arc to its own midpoint.
  const end=piece.getPointAtLength(piece.getTotalLength()*(Number(piece.dataset['arc'])||51)/2/360).matrixTransform(sector);
  const dest=ring.getBoundingClientRect(),layer=ring.cloneNode(false) as SVGSVGElement;
  const arc=piece.cloneNode(false) as SVGCircleElement;
  arc.removeAttribute('style');layer.appendChild(arc);
  layer.setAttribute('class','reward-light');layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{left:dest.left+'px',top:dest.top+'px',width:dest.width+'px',height:dest.height+'px',transformOrigin:(end.x-dest.x)+'px '+(end.y-dest.y)+'px'});
  dialog.appendChild(layer);trace=layer;
  const flight=layer.animate([
   {transform:`translate(${start.x-end.x}px,${start.y-end.y}px) scale(.4)`},
   {transform:'translate(0,0) scale(1)'}
  ],{duration:landing*1000,easing:'cubic-bezier(.3,.12,.34,1)',fill:'both'});
  flight.onfinish=()=>layer.remove();
 });
 const cancel=()=>{if(frame)cancelAnimationFrame(frame);if(drop)cancelAnimationFrame(drop);for(const run of drops)run.cancel();trace?.remove();playback.cancel();};
 const settle=(event:Event)=>{if(!(event.target as Element).closest('button,summary,a'))cancel();};
 dialog?.addEventListener('pointerdown',settle);
 const stopActivity=observeGameActivity(document,window,gameIsActive,active=>{if(!active)cancel();});
 const preference=()=>{if(reduced())cancel();};
 const observer=new MutationObserver(preference);
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-reduce-motion']});
 window.addEventListener('blur',cancel);
 motion.addEventListener('change',preference);
 return()=>{cancel();dialog?.removeEventListener('pointerdown',settle);observer.disconnect();stopActivity();window.removeEventListener('blur',cancel);motion.removeEventListener('change',preference);};
}
