import type {ArenaParticipant,RoomView} from './server.ts';
import type {Cell} from './engine.ts';

/** The four faces a player can send during a match, in the order the server counts them. */
export const REACTIONS=[{id:'alkis',name:'Alkışla'},{id:'saskin',name:'Şaşır'},{id:'ates',name:'Ateş gönder'},{id:'gulme',name:'Gül'}] as const;
export const reactionImage=(kind:number)=>`/art/reactions/${(REACTIONS[kind]??REACTIONS[0]).id}-v1.webp`;
export const REACTION_REST_MS=1600;
/** Some players want a quiet match: the choice stays on this device. */
export const REACTIONS_KEY='kt-arena-reactions-v1';

/** How the bar between two scores leans. It never empties a side: a match can always turn. */
export function tugShare(mine:number,theirs:number){
 const total=mine+theirs;return total<=0?50:Math.round(Math.max(12,Math.min(88,mine/total*100)));
}
/** The other face at the top: your opponent, or in a bigger room the best of the others still playing. */
export function facedRival(people:readonly ArenaParticipant[],you:string){
 const others=people.filter(p=>p.id!==you),here=others.filter(p=>!p.left);
 return [...(here.length?here:others)].sort((a,b)=>a.rank-b.rank||b.score-a.score||a.id.localeCompare(b.id))[0];
}
export interface ScoreGain {id:string;points:number;key:string}
export interface TakenWord {name:string;points:number;seat:number;a:Cell;b:Cell;key:string}
/** What changed for the others between two views of the same round: who scored, and which word they took from a shared board. */
export function matchNews(old:RoomView|null,next:RoomView):{gains:ScoreGain[];taken:TakenWord|null}{
 if(!old||old.id!==next.id||old.round!==next.round||old.phase!=='active')return {gains:[],taken:null};
 const before=new Map((old.players??[]).map(p=>[p.id,p.score])),gains:ScoreGain[]=[];
 for(const p of next.players??[]){const points=p.score-(before.get(p.id)??p.score);if(points>0)gains.push({id:p.id,points,key:p.id+':'+p.score});}
 const known=new Set((old.claims??[]).map(c=>c.id)),fresh=(next.claims??[]).filter(c=>c.by!==next.you.id&&!known.has(c.id)),last=fresh.at(-1);
 if(!last)return {gains,taken:null};
 const alone=fresh.filter(c=>c.by===last.by).length===1,gain=gains.find(g=>g.id===last.by);
 return {gains,taken:{name:next.players?.find(p=>p.id===last.by)?.name??'Rakibin',points:alone?gain?.points??0:0,seat:last.seat,a:last.a,b:last.b,key:last.by+':'+last.id}};
}
