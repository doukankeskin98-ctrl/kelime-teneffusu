/** Existing numeric groups retain their color. Bonus paths use the stable target order. */
export function strokeColor(id:string,index?:number){
 const group=Number(id.split('.')[0]);
 const fallback=index!==undefined&&index>=0?index:Array.from(id).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
 return `var(--word-${Math.abs(Number.isFinite(group)?group:fallback)%8})`;
}
