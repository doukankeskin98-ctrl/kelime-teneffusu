import {LEAGUE_GROUP,LEAGUE_OPENS_AT,LEAGUE_WEEK_MS,TOP_TIER,leagueWeek,promotedPlaces,type LeagueView} from './league-rules.ts';
import type {Database} from './server.ts';

type Seat={week:number;tier:number;bracket:number};
type Standing={id:string;name:string;points:number};
const NAME="CASE WHEN EXISTS(SELECT 1 FROM player_restrictions x WHERE x.user_id=p.id AND x.name_locked=1) OR EXISTS(SELECT 1 FROM player_blocks b WHERE b.user_id=? AND b.blocked_id=p.id) THEN 'Oyuncu' ELSE p.nickname END";

/** Players seated by one request. On the opening day nobody has a past to look up, so a full crowd fits in a few queries. */
const SEATS_PER_LOOK=12,SEATS_ON_OPENING=60;
/** No scheduled job: a week closes by itself, and a player takes a seat when their first counted match of the week ends. */
export class LeagueService {
 constructor(private db:Database,private clock:()=>number=Date.now,private opensAt=LEAGUE_OPENS_AT){}
 private q(sql:string,...values:unknown[]){return this.db.prepare(sql).bind(...values);}

 /** One league group in one week, best first. Whoever reached a score first keeps the higher place. */
 private async standings(seat:Seat,viewer=''){
  return (await this.q(`SELECT s.user_id AS id,${NAME} AS name,COALESCE(SUM(l.points),0) AS points FROM league_seats s JOIN players p ON p.id=s.user_id
   LEFT JOIN league_points l ON l.user_id=s.user_id AND l.created>=? AND l.created<?
   WHERE s.week=? AND s.tier=? AND s.bracket=? GROUP BY s.user_id ORDER BY points DESC,MAX(l.created),s.user_id`,viewer,seat.week,seat.week+LEAGUE_WEEK_MS,seat.week,seat.tier,seat.bracket).all<Standing>()).results;
 }
 private async result(userId:string,seat:Seat,cache:Map<string,Promise<Standing[]>>){
  const key=`${seat.week}:${seat.tier}:${seat.bracket}`;let list=cache.get(key);
  if(!list){list=this.standings(seat);cache.set(key,list);}
  const table=await list,rank=table.findIndex(p=>p.id===userId)+1,points=table[rank-1]?.points??0;
  return {week:seat.week,tier:seat.tier,rank,promoted:rank>0&&points>0&&rank<=promotedPlaces(table.length,seat.tier)};
 }
 private previousSeat(userId:string,week:number){return this.q('SELECT week,tier,bracket FROM league_seats WHERE user_id=? AND week<? ORDER BY week DESC LIMIT 1',userId,week).first<Seat>();}

 private async started(){return !!await this.q('SELECT 1 AS yes FROM league_seats LIMIT 1').first();}
 private async scored(userId:string,week:number){return !!await this.q('SELECT 1 AS yes FROM league_points WHERE user_id=? AND created>=? AND created<? LIMIT 1',userId,week,week+LEAGUE_WEEK_MS).first();}
 /** Called when a counted match ends, so a player who never opens the race still has a place in it. */
 async settle(userIds:readonly string[]){
  if(!userIds.length||!await this.started())return;
  const week=leagueWeek(this.clock()),seated=(await this.q('SELECT s.user_id AS id FROM json_each(?) j JOIN league_seats s ON s.user_id=j.value AND s.week=?',JSON.stringify(userIds),week).all<{id:string}>()).results.map(r=>r.id);
  await this.place(week,userIds.filter(id=>!seated.includes(id)));
 }
 /** The viewer first, then whoever scored earliest. This reads the whole week, so it runs only for a viewer without a seat. */
 private async seat(week:number,viewer:string,limit:number){
  await this.place(week,(await this.q(`SELECT l.user_id AS id FROM league_points l JOIN players p ON p.id=l.user_id
   WHERE l.created>=? AND l.created<? AND NOT EXISTS(SELECT 1 FROM league_seats s WHERE s.week=? AND s.user_id=l.user_id)
   GROUP BY l.user_id ORDER BY l.user_id=? DESC,MIN(l.created),l.user_id LIMIT ?`,week,week+LEAGUE_WEEK_MS,week,viewer,limit).all<{id:string}>()).results.map(r=>r.id));
 }
 private async place(week:number,waiting:readonly string[]){
  if(!waiting.length)return;
  const past=new Map((await this.q(`SELECT s.user_id AS id,s.week,s.tier,s.bracket FROM json_each(?) j JOIN league_seats s ON s.user_id=j.value
   WHERE s.week=(SELECT MAX(x.week) FROM league_seats x WHERE x.user_id=s.user_id AND x.week<?)`,JSON.stringify(waiting),week).all<Seat&{id:string}>()).results.map(({id,...seat})=>[id,seat] as const));
  const cache=new Map<string,Promise<Standing[]>>(),filled=new Map<string,number>();
  for(const row of (await this.q('SELECT tier,bracket,COUNT(*) AS n FROM league_seats WHERE week=? GROUP BY tier,bracket',week).all<{tier:number;bracket:number;n:number}>()).results)filled.set(row.tier+':'+row.bracket,row.n);
  const rows:{id:string;tier:number;bracket:number;before:number}[]=[];
  for(const id of waiting){
   const seat=past.get(id),last=seat?await this.result(id,seat,cache):null;
   const tier=last?Math.min(TOP_TIER,last.tier+Number(last.promoted)):0;
   let bracket=0;while((filled.get(tier+':'+bracket)??0)>=LEAGUE_GROUP)bracket++;
   const before=filled.get(tier+':'+bracket)??0;filled.set(tier+':'+bracket,before+1);rows.push({id,tier,bracket,before});
  }
  // The first writer decides: two simultaneous looks never move a seated player, and a group that
  // grew meanwhile takes nobody from the older plan. Whoever is left out is seated by the next look.
  await this.q(`INSERT OR IGNORE INTO league_seats(week,user_id,tier,bracket)
   SELECT ?1,p.id,json_extract(j.value,'$.tier'),json_extract(j.value,'$.bracket') FROM json_each(?2) j JOIN players p ON p.id=json_extract(j.value,'$.id')
   WHERE (SELECT COUNT(*) FROM league_seats s WHERE s.week=?1 AND s.tier=json_extract(j.value,'$.tier') AND s.bracket=json_extract(j.value,'$.bracket'))<=json_extract(j.value,'$.before')`,week,JSON.stringify(rows)).run();
 }

 async view(userId:string):Promise<LeagueView>{
  const now=this.clock(),week=leagueWeek(now),ends=week+LEAGUE_WEEK_MS,frame={week,ends,serverNow:now};
  const started=await this.started();
  const active=started?0:(await this.q('SELECT COUNT(DISTINCT user_id) AS n FROM league_points WHERE created>=? AND created<?',week,ends).first<{n:number}>())?.n??0;
  if(!started&&active<this.opensAt){
   const list=(await this.q(`SELECT p.id AS id,${NAME} AS name,SUM(l.points) AS points FROM league_points l JOIN players p ON p.id=l.user_id
    WHERE l.created>=? AND l.created<? GROUP BY p.id ORDER BY points DESC,MAX(l.created),p.id LIMIT ?`,userId,week,ends,LEAGUE_GROUP).all<Standing>()).results;
   return {open:false,active,opensAt:this.opensAt,tier:0,promotes:0,...frame,...this.present(list,userId),last:null};
  }
  const mine=()=>this.q('SELECT week,tier,bracket FROM league_seats WHERE week=? AND user_id=?',week,userId).first<Seat>();
  let own=await mine();
  if(!own&&(!started||await this.scored(userId,week))){await this.seat(week,userId,started?SEATS_PER_LOOK:SEATS_ON_OPENING);own=await mine();}
  const before=await this.previousSeat(userId,week),last=before?await this.result(userId,before,new Map()):null;
  // The seat already taken decides: a rival who deleted their account later must not hand out a promotion.
  if(last&&own)last.promoted=own.tier>last.tier;
  // Not seated yet: show the league this player will join, so there is somebody to race.
  const seat=own??{week,tier:last?Math.min(TOP_TIER,last.tier+Number(last.promoted)):0,bracket:0};
  const list=await this.standings(seat,userId);
  return {open:true,tier:seat.tier,promotes:promotedPlaces(list.length,seat.tier),...frame,...this.present(list,userId),last:last&&last.rank>0&&last.week===week-LEAGUE_WEEK_MS?last:null};
 }
 private present(list:Standing[],userId:string){
  const players=list.map((p,i)=>({name:p.name,points:p.points,rank:i+1,you:p.id===userId})),me=players.find(p=>p.you);
  return {players,me:me?{rank:me.rank,points:me.points}:null};
 }
}
