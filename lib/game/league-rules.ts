/** Weekly Arena league: the rules both the server and the screens read. A league gives a badge, never a hint. */
export const LEAGUE_TIERS=[
 {id:'bronz',name:'Bronz lig',short:'Bronz',to:'Bronz lige'},{id:'gumus',name:'Gümüş lig',short:'Gümüş',to:'Gümüş lige'},{id:'altin',name:'Altın lig',short:'Altın',to:'Altın lige'},
 {id:'zumrut',name:'Zümrüt lig',short:'Zümrüt',to:'Zümrüt lige'},{id:'yakut',name:'Yakut lig',short:'Yakut',to:'Yakut lige'},{id:'elmas',name:'Elmas lig',short:'Elmas',to:'Elmas lige'},
] as const;
export const TOP_TIER=LEAGUE_TIERS.length-1;
/** Players who race against each other in one week. */
export const LEAGUE_GROUP=30;
/** With fewer players a week the badges would describe an empty room, so one plain weekly list is shown. */
export const LEAGUE_OPENS_AT=30;
export const leagueArt=(tier:number)=>`/art/league/${LEAGUE_TIERS[Math.max(0,Math.min(TOP_TIER,tier))]!.id}-v1.webp`;
/** The best three move up; a small group promotes at most half of its players, and the top league nobody. */
export const promotedPlaces=(size:number,tier:number)=>tier>=TOP_TIER?0:Math.min(3,Math.floor(size/2));

const DAY=86400000,ISTANBUL=3*3600000;
/** Monday 00:00 in Istanbul, independent of where the server or the phone is. */
export function leagueWeek(now:number){
 const local=new Date(now+ISTANBUL),weekday=(local.getUTCDay()+6)%7;
 return Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate()-weekday)-ISTANBUL;
}
export const LEAGUE_WEEK_MS=7*DAY;
/** A ranked duel counts in full and a quick group match by half. A private room never counts: friends could hand each other points. */
export function leaguePoints(room:{kind:'quick'|'friend';mode?:'group'},score:number,left=false){
 return room.kind!=='quick'||left||score<=0?0:room.mode==='group'?Math.round(score/2):score;
}
/** "2 gün 6 saat", "5 saat", "40 dakika"; the short form keeps the first part only. */
export function timeLeft(ms:number,short=false){
 const minutes=Math.max(1,Math.ceil(ms/60000)),days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
 return days?`${days} gün${hours&&!short?` ${hours} saat`:''}`:hours?`${hours} saat`:`${minutes} dakika`;
}

export interface LeaguePlayer {name:string;points:number;rank:number;you:boolean}
export interface LeagueView {
 /** Players standing in a quick-match lobby right now. */
 waiting?:number;
 /** false: too few players this week, one plain list without leagues. */
 open:boolean;active?:number;opensAt?:number;tier:number;promotes:number;week:number;ends:number;serverNow:number;
 players:LeaguePlayer[];me:{rank:number;points:number}|null;
 /** Last week's own result, for the welcome after a promotion. */
 last:{week:number;tier:number;rank:number;promoted:boolean}|null;
}
/** An older server or an ended session answers 200 with something else: that is a failed read, never a league. */
export const isLeagueView=(value:unknown):value is LeagueView=>!!value&&typeof value==='object'&&Array.isArray((value as {players?:unknown}).players);
/** The rows around you: the one ahead, you, the one behind. Without a score yet, the first three. */
export function nearbyPlayers(players:readonly LeaguePlayer[],size=3){
 const at=players.findIndex(p=>p.you);
 if(at<0)return players.slice(0,size);
 const from=Math.max(0,Math.min(at-1,players.length-size));
 return players.slice(from,from+size);
}
/** What still separates you from the next place up; null when nobody is ahead or you have no points yet. */
export function toNextPlace(players:readonly LeaguePlayer[]){
 const me=players.find(p=>p.you);if(!me)return null;
 const ahead=players.filter(p=>p.rank<me.rank).at(-1);
 return ahead?{rank:ahead.rank,points:ahead.points-me.points+1}:null;
}
