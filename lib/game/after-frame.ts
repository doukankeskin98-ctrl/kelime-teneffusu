/** Work that may wait for the frame the player is looking at: it runs right after the next painted frame.
 * A hidden page paints no frames, so it never waits longer than `limit`. Returns a cancel. */
export function afterFrame(run:()=>void,limit=150):()=>void {
 let open=true,frame=0;
 const go=()=>{if(!open)return;stop();run();};
 const late=setTimeout(go,limit);let next:ReturnType<typeof setTimeout>|undefined;
 const stop=()=>{open=false;clearTimeout(late);clearTimeout(next);if(frame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(frame);};
 if(typeof requestAnimationFrame==='function')frame=requestAnimationFrame(()=>{frame=0;if(open)next=setTimeout(go,0);});
 return stop;
}

/** Several effects answer the same found word, and each one measures the screen before it draws. Taking turns
 * made the browser lay the whole screen out again for every one of them. Here each measures at once and hands
 * over its drawing; all of it is written together, still before the frame is painted. */
const writes:(()=>void)[]=[];
export function writeTogether(write:()=>void){
 if(writes.push(write)===1)queueMicrotask(()=>{for(const job of writes.splice(0))try{job();}catch(error){setTimeout(()=>{throw error;},0);}});
}
