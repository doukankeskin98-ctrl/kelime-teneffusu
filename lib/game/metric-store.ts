import type {Database} from './server.ts';
/** A day keeps at most this many different fault places; the rest only add to the plain total. */
export const ERROR_PLACES_PER_DAY=200;
export async function recordMetric(db:Pick<Database,'prepare'>,day:string,event:string,bucket:string){
 let kept=bucket;
 if(event==='client_error'&&bucket!=='count'){
  const row=await db.prepare("SELECT COUNT(*) AS places,COALESCE(SUM(bucket=?),0) AS known FROM metrics WHERE day=? AND event='client_error'").bind(bucket,day).first<{places:number;known:number}>();
  if(row&&!row.known&&row.places>=ERROR_PLACES_PER_DAY)kept='count';
 }
 await db.prepare('INSERT INTO metrics(day,event,bucket,count) VALUES(?,?,?,1) ON CONFLICT(day,event,bucket) DO UPDATE SET count=count+1').bind(day,event,kept).run();
}
