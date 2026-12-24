import {medalValues,OFFICIAL_MEDALS} from './medals.ts';
import {collectionStats,foundWordCount,type Progress} from './progress.ts';

/** Our medals and three tables, in Apple's words. Ids are permanent once they exist in App Store Connect. */
export const medalRecordId=(family:string,tier:1|2|3)=>`kt.medal.${family}.${tier}`;
/** Apple allows 1000 points in one game; six medals struck three times use 900. */
export const MEDAL_POINTS=[20,50,80] as const;
export const SCOREBOARDS=[
 {id:'kt.board.tur',title:'Hızlı tur rekoru',unit:'puan',/** Friends can challenge each other on this one. */challenge:true},
 {id:'kt.board.yildiz',title:'En çok yıldız',unit:'yıldız',challenge:false},
 {id:'kt.board.kelime',title:'En çok kelime',unit:'kelime',challenge:false},
] as const;
export interface CenterRecords {medals:{id:string;percent:number}[];scores:{id:string;value:number}[]}
/** Read from the saves that already exist, so nothing is lost if Game Center is opened months later. */
export function gameCenterRecords(progress:Progress,sprintBest:number):CenterRecords{
 const values=medalValues(progress);
 return {
  medals:OFFICIAL_MEDALS.flatMap(({id,at})=>at.map((need,i)=>({id:medalRecordId(id,(i+1) as 1|2|3),percent:Math.min(100,Math.floor((values[id]??0)/need*100))}))).filter(m=>m.percent>0),
  scores:[{id:SCOREBOARDS[0].id,value:sprintBest},{id:SCOREBOARDS[1].id,value:collectionStats(progress).stars},{id:SCOREBOARDS[2].id,value:foundWordCount(progress)}].filter(s=>s.value>0),
 };
}
