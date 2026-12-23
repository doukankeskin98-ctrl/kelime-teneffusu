import {AUTHORED_JOURNEY} from '../../../lib/game/authored-journey.ts';
import {puan} from '../araclar/zorluk-tablosu.mjs';
/** Yayındaki bir bölümün zorluk puanı, verilen gizli kelime sayısıyla. Üretici ve test aynı hesabı kullanır. */
export function bolumPuani(id:string,hidden:number){
 const level=AUTHORED_JOURNEY[id]!,met=new Map<string,number>();let diag=0,rev=0;
 for(const [text,r,c,y,x] of level.placements){
  const dr=Math.sign(y-r),dc=Math.sign(x-c);if(dr&&dc)diag++;if(dr<0||dr===0&&dc<0)rev++;
  for(let i=0;i<[...text].length;i++){const cell=(r+dr*i)+','+(c+dc*i);met.set(cell,(met.get(cell)??0)+1);}
 }
 const words=level.placements.map(p=>[...p[0]].length);
 return puan({words:words.length,letters:words.reduce((a,b)=>a+b,0),diag,rev,crossings:[...met.values()].filter(n=>n>1).length,
  R:level.grid.length,C:level.grid[0]!.length,long:words.filter(n=>n>=8).length,hidden}) as number;
}
