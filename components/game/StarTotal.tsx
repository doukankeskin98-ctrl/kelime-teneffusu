'use client';
import {useLayoutEffect,useRef} from 'react';
import {Star} from '@/components/ui/icons';
/** Presentation-only counter; saved progress and the accessible total stay authoritative. */
export function StarTotal({total,gain=0}:{total:number;gain?:number}){
 const value=useRef<HTMLSpanElement>(null);
 useLayoutEffect(()=>{
  const number=value.current;if(!number)return;
  number.textContent=String(total);
  let frame=0;
  if(gain>0&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset['reduceMotion']!=='true'){
   const start=performance.now(),from=Math.max(0,total-gain);number.textContent=String(from);
   const tick=(now:number)=>{const t=Math.min(1,(now-start)/440);number.textContent=String(Math.round(from+(total-from)*(1-(1-t)**3)));if(t<1)frame=requestAnimationFrame(tick);};
   frame=requestAnimationFrame(tick);
  }
  return()=>{cancelAnimationFrame(frame);};
 },[total,gain]);
 return <span className="berrak-stars result-stars-total" data-star-total={total} aria-label={`${total} yıldız`}><Star aria-hidden="true" fill="currentColor"/><span ref={value} data-star-value aria-hidden="true">{total}</span></span>;
}
