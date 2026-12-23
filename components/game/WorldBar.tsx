/** Progress of a world with more chapters than separate dots can show. */
export function WorldBar({value,total,width=64}:{value:number;total:number;width?:number}){
 return <b className="world-bar" aria-hidden="true" data-value={value} data-total={total} style={{display:'block',flex:'none',width,height:7,borderRadius:4,background:`linear-gradient(90deg,var(--k-gold) ${value/total*100}%,#ffffff80 0)`}}/>;
}
