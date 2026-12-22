/** Turns the anonymous daily counters into the three answers the owner needs. Pure, so the page and the test share it. */
export interface MetricRow {day:string;event:string;bucket:string;count:number}
export interface ChapterStop {chapter:number;starts:number;finishes:number;lost:number;rate:number}
export interface MetricReport {from:string|null;to:string|null;opens:number;joined:number;day1:number;day7:number;day1Rate:number|null;day7Rate:number|null;errors:number;errorDays:{day:string;count:number}[];firstWord:{label:string;count:number}[];stops:ChapterStop[];chapters:ChapterStop[]}
const FIRST_WORD=[['under15s','15 sn’den kısa'],['under30s','15–30 sn'],['under60s','30–60 sn'],['over60s','1 dakikadan uzun']] as const;
/** Fewer starts than this say nothing about a chapter. */
export const ENOUGH_STARTS=5;
export function metricReport(rows:readonly MetricRow[]):MetricReport{
 const sum=(event:string,bucket?:string)=>rows.reduce((n,r)=>n+(r.event===event&&(bucket===undefined||r.bucket===bucket)?r.count:0),0);
 const days=rows.map(r=>r.day).sort(),chapters=new Map<number,{starts:number;finishes:number}>(),errorDays=new Map<string,number>();
 for(const r of rows){
  if(r.event==='client_error')errorDays.set(r.day,(errorDays.get(r.day)??0)+r.count);
  const chapter=r.event==='chapter_start'||r.event==='chapter_finish'?Number(/^n(\d{1,3})$/.exec(r.bucket)?.[1]):NaN;
  if(!Number.isInteger(chapter))continue;
  const entry=chapters.get(chapter)??{starts:0,finishes:0};entry[r.event==='chapter_start'?'starts':'finishes']+=r.count;chapters.set(chapter,entry);
 }
 // A chapter can be finished again or finished after the range began: more finishes than starts is not a gain.
 const list=[...chapters].map(([chapter,{starts,finishes}])=>{const lost=Math.max(0,starts-finishes);return {chapter,starts,finishes,lost,rate:starts?Math.min(1,finishes/starts):1};}).sort((a,b)=>a.chapter-b.chapter);
 const joined=sum('cohort_start'),day1=sum('retention_day1'),day7=sum('retention_day7');
 return {from:days[0]??null,to:days.at(-1)??null,opens:sum('app_open'),joined,day1,day7,day1Rate:joined?Math.min(1,day1/joined):null,day7Rate:joined?Math.min(1,day7/joined):null,errors:sum('client_error'),
  errorDays:[...errorDays].map(([day,count])=>({day,count})).sort((a,b)=>a.day.localeCompare(b.day)),
  firstWord:FIRST_WORD.map(([bucket,label])=>({label,count:sum('first_word',bucket)})),
  chapters:list,stops:list.filter(c=>c.starts>=ENOUGH_STARTS&&c.lost>0).sort((a,b)=>b.lost-a.lost||a.rate-b.rate).slice(0,10)};
}
