import {leaguePoints} from './league-rules.ts';
import {LeagueService} from './league.ts';
import {dailyBoard} from './daily-board.ts';
import {acceptablePlayerName,blockedRoom,safetyFailure} from './player-safety.ts';
import { goldenId, hash, istanbulDay, makePuzzle, match, pointsFor, type Cell, type Puzzle, type Stroke } from './engine.ts';
import { ACTIVE_THEMES as THEMES } from './catalog.ts';
import type {ArenaLanguage} from './arena-languages.ts';
import {FRESH_POOL_LIMIT,freshPool,freshArenaPuzzle,hasFreshRiddles,isTopicRound,topicArenaPuzzle,type WordHistory} from './arena-fresh.ts';
import {nextArenaKind,arenaWordKey,arenaGridKey,type ArenaRoundKind} from './arena-content.ts';

export interface Statement { bind(...values: unknown[]): Statement; first<T=Record<string,unknown>>(): Promise<T|null>; all<T=Record<string,unknown>>(): Promise<{results:T[]}>; run():Promise<{meta:{changes:number}}> }
export interface Database {prepare(sql:string):Statement;batch(statements:Statement[]):Promise<{meta:{changes:number}}[]>}
export class GameError extends Error {constructor(message:string,public status=400,public code?:string){super(message);}}
export interface DuelPlayer { id:string; name:string; ready:boolean; strokes:Stroke[]; score:number; seen:number; lastFind:number; rematch:boolean;left?:boolean;shared?:boolean;react?:ArenaReaction }
/** Four fixed faces and no text, so nothing here needs moderation. `at` is server time. */
export interface ArenaReaction {kind:number;at:number}
export const ARENA_REACTIONS=4;
export type ArenaRoundPolicy='words'|'mixed';
/** The host's board choice. A room without `board` is a shared-board room (older rooms included). */
export type ArenaBoardMode='shared'|'separate';
const boardOf=(room:Room):ArenaBoardMode=>room.board??'shared';
export interface Room {/** Whose words the board is made of; Turkish without it (older rooms included). */language?:ArenaLanguage;roundPolicy?:ArenaRoundPolicy;id:string;code:string;kind:'quick'|'friend';phase:'waiting'|'ready'|'active'|'finished'|'cancelled';themeId:string;level:number;seed:number;starts:number|null;ends:number|null;winner:string|null;reason:string;players:DuelPlayer[];round:number;queuedAt?:number;mode?:'group';protocol?:2;puzzle?:Puzzle;roundKind?:ArenaRoundKind;clues?:Record<string,string>;usedRiddleIds?:string[];contentOrdinal?:number;/** Title of a topic round; another board (a server without topics) leaves it unused. */topic?:{title:string;ordinal:number};/** Whether this room's last word round had a topic. */topical?:boolean;writeToken?:string;ranks?:Record<string,number>;lastResult?:ArenaResult;shared?:boolean;board?:'separate'}
interface RoomRow {id:string;data:string;revision:number;expires:number}
interface Daily {id:string;day:string;starts:number;strokes:Stroke[];hints:number;finished:number|null;duration:number}
interface DailyRow {id:string;data:string;revision:number}
export interface ArenaParticipant {id:string;name:string;ready:boolean;count:number;score:number;online:boolean;rematch:boolean;left:boolean;rank:number;seat?:number;react?:ArenaReaction}
/** Shared board: one word, one owner. `seat` picks the owner's color on every device. */
export interface ArenaClaim extends Stroke {by:string;seat:number}
/** In a shared-board room, 2–4 players who all run a shared-board client play one board; 5+ keep separate boards. */
export const SHARED_BOARD_MAX=4;
export interface ArenaResult {round:number;roundKind?:ArenaRoundKind;winner:string|null;reason:string;players:ArenaParticipant[]}
export interface ArenaSeriesPlayer {id:string;name:string;played:number;wins:number;draws:number;score:number;rank:number;active:boolean}
export interface ArenaSeries {rounds:number;players:ArenaSeriesPlayer[]}
export interface RoomUnchanged {unchanged:true;id:string;revision:number;serverNow:number}
export type RoomPoll=RoomView|RoomUnchanged;
export interface RoomView {/** The language of this room's boards; Turkish without it. */language?:ArenaLanguage;/** What this finished match added to your weekly race. */weekly?:number;shared?:boolean;boardMode?:ArenaBoardMode;claims?:ArenaClaim[];roundPolicy?:ArenaRoundPolicy;roundKind?:ArenaRoundKind;nextRoundKind?:ArenaRoundKind;clues?:Record<string,string>;roundUnavailable?:string;series?:ArenaSeries;lastResult?:ArenaResult;mode?:'group'|'duel';hostId?:string;canStart?:boolean;players?:ArenaParticipant[];contentOrdinal?:number;/** What the words of this round are about; absent in mixed and riddle rounds. */topic?:string;revision:number;id:string;code:string;kind:string;phase:Room['phase'];themeId:string;starts:number|null;ends:number|null;winner:string|null;reason:string;round:number;serverNow:number;board:Omit<Puzzle,'placements'>|null;golden:string|null;you:{id:string;name:string;ready:boolean;strokes:Stroke[];score:number;rematch:boolean};opponent:{name:string;ready:boolean;count:number;score:number;online:boolean;rematch:boolean}|null}
interface ArenaAllocation {poolId:string;from:number;next:number}
export interface DailyView extends Daily {serverNow:number;board:Omit<Puzzle,'placements'>}
export const publicBoard=({placements:_placements,...board}:Puzzle)=>board;
const clampName=(name:unknown)=>typeof name==='string'?name.normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,20):'';
const player=(id:string,name:string,now:number):DuelPlayer=>({id,name,ready:false,strokes:[],score:0,seen:now,lastFind:0,rematch:false});
const code=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
const puzzleCache=new Map<string,Puzzle>();
export const roomPuzzle=(room:Room)=>{if(room.puzzle)return room.puzzle;const key=`${room.themeId}:${room.level}:${room.seed}`;let puzzle=puzzleCache.get(key);if(!puzzle){puzzle=makePuzzle(room.themeId,room.level,room.seed);if(puzzleCache.size>=32)puzzleCache.delete(puzzleCache.keys().next().value!);puzzleCache.set(key,puzzle);}return puzzle;};
export function eloChange(a:number,b:number,result:0|0.5|1){return Math.round(32*(result-1/(1+10**((b-a)/400))));}
export class GameService {
 private seriesCache=new Map<string,Promise<{id:string;name:string;played:number;wins:number;draws:number;score:number;rounds:number}[]>>();
 constructor(private db:Database,private clock:()=>number=Date.now){}
 private q(sql:string,...values:unknown[]){return this.db.prepare(sql).bind(...values);}
 async profile(userId:string){
   await this.q('INSERT OR IGNORE INTO players(id,nickname,created) VALUES(?,?,?)',userId,'Kelimeci '+hash(userId).toString(36).slice(0,4).toUpperCase(),this.clock()).run();
   const p=await this.q('SELECT id,nickname FROM players WHERE id=?',userId).first<{id:string;nickname:string}>();
   if(!p)throw new GameError('Profil hazırlanamadı',503);return p;
 }
 async rename(userId:string,name:unknown){const nickname=clampName(name);if(!acceptablePlayerName(nickname))throw new GameError('Başka bir oyuncu adı seç.');if(await this.q('SELECT 1 FROM player_restrictions WHERE user_id=? AND name_locked=1',userId).first())throw new GameError('Oyuncu adın inceleme nedeniyle değiştirilemiyor.',403);if(nickname.length<2)throw new GameError('Takma ad en az 2 karakter olsun.');await this.profile(userId);await this.db.batch([this.q('UPDATE players SET nickname=? WHERE id=?',nickname,userId),this.q("UPDATE dailies SET nickname=? WHERE user_id=? AND nickname=''",nickname,userId)]);return this.profile(userId);}
 private async row(id:string){const row=await this.q('SELECT id,data,revision,expires FROM rooms WHERE id=?',id).first<RoomRow>();if(!row)throw new GameError('Oda bulunamadı.',404);return row;}
 private parse(row:RoomRow){return JSON.parse(row.data) as Room;}
 private async active(userId:string){
   const read=()=>this.q('SELECT r.id,r.data,r.revision,r.expires FROM rooms r JOIN members m ON m.room_id=r.id WHERE m.user_id=? AND m.active=1',userId).first<RoomRow>();
   const found=await read();
   // The unique active-membership index makes the common path read-only.
   if(!found||found.expires>=this.clock())return found;
   await this.q('UPDATE members SET active=0 WHERE user_id=? AND active=1 AND room_id IN (SELECT id FROM rooms WHERE expires<?)',userId,this.clock()).run();
   return read();
 }
 private async save(row:RoomRow,room:Room,allocation?:ArenaAllocation,actor?:string){
   const now=this.clock(),resultAt=room.ends!==null?Math.min(now,room.ends):now;const next=row.revision+1,token=crypto.randomUUID();room.writeToken=token;
   if(room.phase==='finished'&&!room.ranks)room.ranks=this.ranks(room);
   const lease=actor?" AND expires>=? AND EXISTS(SELECT 1 FROM members WHERE room_id=rooms.id AND user_id=? AND active=1)":'',leaseArgs=actor?[now,actor]:[];
   const guard="EXISTS(SELECT 1 FROM rooms WHERE id=? AND revision=? AND json_extract(data,'$.writeToken')=?)";
   const statements:Statement[]=[];
   if(allocation)statements.push(this.q("UPDATE arena_pool SET next=?,claim=? WHERE id=? AND next=? AND EXISTS(SELECT 1 FROM rooms WHERE id=? AND revision=?"+lease+")",allocation.next,token,allocation.poolId,allocation.from,room.id,row.revision,...leaseArgs));
   const updateIndex=statements.length;statements.push(this.q('UPDATE rooms SET data=?,phase=?,revision=?,updated=?,expires=CASE WHEN expires>=? THEN MAX(expires,?) ELSE expires END WHERE id=? AND revision=?'+lease,JSON.stringify(room),room.phase,next,now,now,now+30*60000,room.id,row.revision,...leaseArgs));
   if(allocation){
    // A failed allocator CAS must not publish a board. The batch rolls back on a receipt conflict.
    statements[updateIndex]=this.q("UPDATE rooms SET data=?,phase=?,revision=?,updated=?,expires=CASE WHEN expires>=? THEN MAX(expires,?) ELSE expires END WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM arena_pool WHERE id=? AND claim=?)"+lease,JSON.stringify(room),room.phase,next,now,now,now+30*60000,room.id,row.revision,allocation.poolId,token,...leaseArgs);
    const board=roomPuzzle(room);for(const p of room.players)statements.push(this.q('INSERT INTO arena_seen(user_id,words_key,grid_key,room_id,round,created) SELECT ?,?,?,?,?,? WHERE '+guard,p.id,arenaWordKey(board),arenaGridKey(board),room.id,room.round,now,room.id,next,token));
   }
   const previous=this.parse(row),finalizing=room.phase==='finished'&&(previous.phase!=='finished'||previous.round!==room.round);
   const removed=previous.players.filter(p=>!room.players.some(current=>current.id===p.id));
   for(const p of [...room.players.filter(p=>p.left),...removed])statements.push(this.q('UPDATE members SET active=0 WHERE room_id=? AND user_id=? AND '+guard,room.id,p.id,room.id,next,token));
   if(finalizing)for(const p of room.players)statements.push(this.q("INSERT OR IGNORE INTO results(room_id,user_id,nickname,score,win,created) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE id=? AND revision=? AND phase='finished' AND json_extract(data,'$.writeToken')=?)",room.id+':'+room.round,p.id,p.name,p.score,room.winner===p.id?1:0,resultAt,room.id,next,token));
   // The weekly race keeps its own receipt, written with the result it belongs to and never twice.
   // It counts in the week it is written: a match over just before Monday was shown to nobody yet.
   const racers:string[]=[];
   if(finalizing)for(const p of room.players){const points=leaguePoints(room,p.score,p.left);if(points)racers.push(p.id);if(points)statements.push(this.q('INSERT OR IGNORE INTO league_points(match_id,user_id,points,created) SELECT ?,?,?,? WHERE '+guard,room.id+':'+room.round,p.id,points,now,room.id,next,token));}
   if(finalizing&&room.kind==='quick'&&!room.mode&&room.players.length===2){
    const [a,b]=room.players as [DuelPlayer,DuelPlayer],ra=await this.rating(a.id),rb=await this.rating(b.id),result=room.winner===null?0.5:room.winner===a.id?1:0;
    const delta=eloChange(ra.value,rb.value,result),event=room.id+':'+room.round;
    for(const [p,value] of [[a,Math.max(100,ra.value+delta)],[b,Math.max(100,rb.value-delta)]] as [DuelPlayer,number][]){
     statements.push(this.q('INSERT OR IGNORE INTO ratings(user_id,value,played,updated) SELECT ?,1000,0,? WHERE NOT EXISTS(SELECT 1 FROM rating_events WHERE room_id=?)',p.id,now,event));
     statements.push(this.q("UPDATE ratings SET value=?,played=played+1,updated=? WHERE user_id=? AND NOT EXISTS(SELECT 1 FROM rating_events WHERE room_id=?) AND EXISTS(SELECT 1 FROM rooms WHERE id=? AND revision=? AND phase='finished' AND json_extract(data,'$.writeToken')=?)",value,now,p.id,event,room.id,next,token));
    }
    statements.push(this.q("INSERT OR IGNORE INTO rating_events(room_id,created) SELECT ?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE id=? AND revision=? AND phase='finished' AND json_extract(data,'$.writeToken')=?)",event,now,room.id,next,token));
   }
   try{
    const result=await this.db.batch(statements),written=result[updateIndex]?.meta.changes===1;
    // A place in the race must never cost the match its result: the race page seats whoever is missing.
    if(written&&racers.length)await new LeagueService(this.db,this.clock).settle(racers).catch(()=>{});
    return written;
   }catch(e){const message=safetyFailure(e);if(message)throw new GameError(message,409);throw e;}
 }
 private settle(room:Room,now:number){if(room.phase==='active'&&room.ends!==null&&now>=room.ends){room.phase='finished';room.reason='Süre doldu';room.winner=this.leader(room);}}
 /** Highest score among players still in the room; a tie at the top is a draw. */
 private leader(room:Room){const eligible=room.players.filter(p=>!p.left).sort((a,b)=>b.score-a.score);return eligible.length&&(!eligible[1]||eligible[0]!.score>eligible[1].score)?eligible[0]!.id:null;}
 private ranks(room:Room){
   const better=(a:DuelPlayer,b:DuelPlayer)=>Number(!!a.left)-Number(!!b.left)||Number(b.id===room.winner)-Number(a.id===room.winner)||b.score-a.score;
   return Object.fromEntries(room.players.map(p=>[p.id,1+room.players.filter(x=>better(x,p)<0).length]));
 }
 /** Every start path goes through here, so the shared-board decision is made once per round. */
 private launch(room:Room,players:DuelPlayer[],delay:number){
   room.players=players;room.phase='active';room.starts=this.clock()+delay;room.ends=room.starts+120000;
   if(boardOf(room)==='shared'&&players.length>=2&&players.length<=SHARED_BOARD_MAX&&players.every(p=>p.shared))room.shared=true;else delete room.shared;
 }
 private starters(room:Room){return room.players.filter(p=>!p.left&&(!(room.kind==='quick'&&room.mode==='group')||this.clock()-p.seen<30000));}
 private view(room:Room,userId:string,revision=0):RoomView {
   const you=room.players.find(p=>p.id===userId);if(!you)throw new GameError('Bu odada değilsin.',403);
   const other=room.players.find(p=>p.id!==userId);const now=this.clock();
   const puzzle=room.phase==='active'||room.phase==='finished'?roomPuzzle(room):null;
   const ranks=room.ranks??this.ranks(room),sorted=[...room.players].sort((a,b)=>ranks[a.id]!-ranks[b.id]!||a.id.localeCompare(b.id));
   const starters=this.starters(room);
   // Lobby of a shared-board group: the seat each starter would take if the match began now
   // (launch keeps this order), so the lobby shows the color the player inks words with. A player
   // readied by an older client (no shared board) means separate boards: then no seat is promised.
   const lobbySeat=['waiting','ready'].includes(room.phase)&&room.mode==='group'&&boardOf(room)==='shared'&&starters.length<=SHARED_BOARD_MAX&&starters.every(p=>!p.ready||p.shared)?(p:DuelPlayer)=>starters.indexOf(p):null;
   const seatOf=(p:DuelPlayer)=>lobbySeat?lobbySeat(p):room.shared?room.players.indexOf(p):-1;
   const participants=sorted.map(p=>({id:p.id,name:p.name,ready:p.ready,count:p.strokes.length,score:p.score,online:!p.left&&now-p.seen<15000,rematch:p.rematch,left:!!p.left,rank:ranks[p.id]!,...(seatOf(p)>=0?{seat:seatOf(p)}:{}),...(p.react&&now-p.react.at<8000?{react:p.react}:{})}));
   const claims:ArenaClaim[]|undefined=room.shared&&puzzle?room.players.flatMap((p,seat)=>p.strokes.map(s=>({...s,by:p.id,seat}))):undefined;
   const roundKind=room.mode==='group'?(room.roundKind??'words'):'words',nextRoundKind=room.mode==='group'&&room.roundPolicy!=='words'?nextArenaKind(roundKind):'words';
   const roundUnavailable=room.mode==='group'&&roundKind==='clue'&&['waiting','ready'].includes(room.phase)&&!hasFreshRiddles(room.usedRiddleIds??[],room.language)?'Bu odadaki yeni bilmeceler tamamlandı. Önceki bilmece yeniden açılmadı.':'',clues=roundKind==='clue'?room.clues:undefined;
   // Older clients already render target.label. Mask answers there too, until confirmed.
   const board=puzzle?{...publicBoard(puzzle),targets:puzzle.targets.map(t=>({...t,label:clues?.[t.text]&&!(claims??you.strokes).some(s=>s.id===t.id)?clues[t.text]!:t.label}))}:null;
   const weekly=room.phase==='finished'?leaguePoints(room,you.score,you.left):0;
   return {...(weekly?{weekly}:{}),...(room.shared?{shared:true,claims}:{}),...(room.mode==='group'?{boardMode:boardOf(room)}:{}),...(room.language?{language:room.language}:{}),roundPolicy:room.roundPolicy,roundKind,nextRoundKind,clues:clues?{...clues}:undefined,roundUnavailable:roundUnavailable||undefined,lastResult:room.lastResult,revision,id:room.id,code:room.code,kind:room.kind,mode:room.mode??'duel',hostId:starters[0]?.id,canStart:!roundUnavailable&&starters.length>=2&&starters.every(p=>p.ready),players:participants,contentOrdinal:room.contentOrdinal,...(puzzle&&room.topic?.ordinal===room.contentOrdinal&&room.topic?{topic:room.topic.title}:{}),phase:room.phase,themeId:room.themeId,starts:room.starts,ends:room.ends,winner:room.winner,reason:room.reason,round:room.round,serverNow:now,board,golden:puzzle&&room.starts!==null?goldenId(puzzle.targets,room.starts,now):null,you:{id:you.id,name:you.name,ready:you.ready,strokes:you.strokes,score:you.score,rematch:you.rematch},opponent:other?{name:other.name,ready:other.ready,count:other.strokes.length,score:other.score,online:!other.left&&now-other.seen<15000,rematch:other.rematch}:null};
 }
 private fence(room:Room,expectedRound?:unknown){if(expectedRound===undefined&&!room.mode&&!room.protocol)return;if(!Number.isSafeInteger(expectedRound)||expectedRound!==room.round)throw new GameError('Maç değişti. Güncel odayı yeniden kontrol et.',409,'ARENA_ROUND_CHANGED');}
 private async publicView(room:Room,userId:string,revision=0):Promise<RoomView>{
   const completed=room.phase==='finished'?room.round:room.round-1,key=room.id+':'+completed+':'+revision;
   let receipt=this.seriesCache.get(key);
   if(!receipt){
    receipt=completed<1?Promise.resolve([]):this.q(`WITH recorded AS (
      SELECT * FROM results WHERE room_id>=? AND room_id<? AND CAST(substr(room_id,?) AS INTEGER) BETWEEN 1 AND ?
     ), rounds AS (SELECT room_id,SUM(win) AS won FROM recorded GROUP BY room_id)
     SELECT r.user_id AS id,COALESCE(MAX(p.nickname),MAX(r.nickname)) AS name,COUNT(*) AS played,SUM(r.win) AS wins,
      SUM(CASE WHEN rounds.won=0 THEN 1 ELSE 0 END) AS draws,SUM(r.score) AS score,(SELECT COUNT(*) FROM rounds) AS rounds
     FROM recorded r JOIN rounds ON rounds.room_id=r.room_id LEFT JOIN players p ON p.id=r.user_id GROUP BY r.user_id`,room.id+':',room.id+';',room.id.length+2,completed).all<{id:string;name:string;played:number;wins:number;draws:number;score:number;rounds:number}>().then(r=>r.results);
    if(this.seriesCache.size>=8)this.seriesCache.delete(this.seriesCache.keys().next().value!);this.seriesCache.set(key,receipt);
    receipt.catch(()=>this.seriesCache.delete(key));
   }
   const receipts=await receipt;
   const ids=[...new Set([...room.players.map(p=>p.id),...(room.lastResult?.players.map(p=>p.id)??[]),...receipts.map(p=>p.id)])];
   const locked=(await this.q('SELECT user_id FROM player_restrictions WHERE name_locked=1 AND user_id IN (SELECT value FROM json_each(?))',JSON.stringify(ids)).all<{user_id:string}>()).results;
   const hiddenNames=new Set(locked.map(p=>p.user_id));
   if(hiddenNames.size){room=structuredClone(room);for(const p of room.players)if(hiddenNames.has(p.id))p.name='Oyuncu';for(const p of room.lastResult?.players??[])if(hiddenNames.has(p.id))p.name='Oyuncu';}
   const view=this.view(room,userId,revision),byId=new Map(receipts.map(p=>[p.id,{...p,name:hiddenNames.has(p.id)?'Oyuncu':p.name,active:false}]));
   for(const p of room.players){const old=byId.get(p.id);byId.set(p.id,{id:p.id,name:p.name,played:old?.played??0,wins:old?.wins??0,draws:old?.draws??0,score:old?.score??0,rounds:old?.rounds??0,active:!p.left});}
   const all=[...byId.values()],players=all.map(({rounds:_rounds,...p})=>({...p,rank:1+all.filter(other=>other.wins>p.wins).length})).sort((a,b)=>a.rank-b.rank||b.score-a.score||a.id.localeCompare(b.id));
   return {...view,series:{rounds:receipts[0]?.rounds??0,players}};
 }
 private async allocate(room:Room){
   const group=room.mode==='group',clue=group&&room.roundKind==='clue',used=room.usedRiddleIds??[],language=room.language,poolId=freshPool({group,clue,language}),limit=FRESH_POOL_LIMIT;
   if(clue&&!hasFreshRiddles(used,language))throw new GameError('Bu odadaki yeni bilmeceler tamamlandı. Önceki bilmece yeniden açılmadı.',409,'ARENA_RIDDLES_EXHAUSTED');
   await this.q('INSERT OR IGNORE INTO arena_pool(id,next,claim) VALUES(?,0,\'\')',poolId).run();
   const cursor=await this.q('SELECT next FROM arena_pool WHERE id=?',poolId).first<{next:number}>();const from=cursor!.next;
   // Old receipts already contain every shown target, even abandoned/unsolved games.
   // Aggregate in SQL; return at most the distinct vocabulary, not all past boards.
   const participants=JSON.stringify(room.players.filter(p=>!p.left).map(p=>p.id));
   const history=(await this.q(`WITH receipts AS (
    SELECT words_key,created,ROW_NUMBER() OVER(PARTITION BY user_id ORDER BY created DESC,room_id DESC,round DESC) AS position
    FROM arena_seen WHERE user_id IN (SELECT value FROM json_each(?))
   ) SELECT j.value AS word,COUNT(*) AS uses,MAX(r.created) AS lastSeen,MAX(CASE WHEN r.position<=12 THEN 1 ELSE 0 END) AS recent
    FROM receipts r,json_each(CASE WHEN json_valid(r.words_key) THEN CASE WHEN json_type(r.words_key)='array' THEN r.words_key ELSE '[]' END ELSE '[]' END) j
    WHERE j.type='text' GROUP BY j.value`,participants).all<WordHistory>()).results;
   for(let ordinal=from;ordinal<Math.min(from+128,limit);ordinal++){
    const options={safety:'wide-v1' as const,group,clue,history,usedRiddleIds:used,variation:ordinal-from,language},topical=!clue&&isTopicRound(ordinal,room.topical)?topicArenaPuzzle(ordinal,options):null;
    const candidate=topical??freshArenaPuzzle(ordinal,options);if(!candidate)continue;
    const riddle=clue?candidate:null;
    const seen=await this.q('SELECT 1 AS seen FROM arena_seen WHERE user_id IN (SELECT value FROM json_each(?)) AND (words_key=? OR grid_key=?) LIMIT 1',participants,candidate.wordsKey,candidate.gridKey).first();
    if(seen)continue;
    if(riddle){room.clues=riddle.clues;room.usedRiddleIds=[...new Set([...used,...riddle.riddleIds])];}else delete room.clues;
    if(!clue)room.topical=!!topical;
    if(topical)room.topic={title:topical.topic,ordinal};else delete room.topic;
    room.puzzle=candidate.board;room.themeId=candidate.themeId;room.seed=candidate.seed;room.contentOrdinal=ordinal;return {poolId,from,next:ordinal+1};
   }
   // A bounded scan must make progress even when every candidate is invalid or previously seen.
   const next=Math.min(from+128,limit);
   await this.q('UPDATE arena_pool SET next=? WHERE id=? AND next=?',next,poolId,from).run();
   if(next>=limit)throw new GameError('Benzersiz Arena havuzu tükendi. Önceki bölüm yeniden açılmadı; yeni içerik hazırlanması gerekiyor.',409,'ARENA_CONTENT_UNAVAILABLE');
   throw new GameError('Yeni içerik seçimi tamamlanamadı. Eski bölüm açılmadı; biraz sonra yeniden dene.',503,'ARENA_CONTENT_UNAVAILABLE');
 }
 private async pairWaiting(row:RoomRow,userId:string):Promise<string>{
   const current=this.parse(row),group=current.mode==='group';
   const lone=(room:Room)=>room.players.filter(p=>!p.left);
   const initialGroup=(room:Room)=>room.kind==='quick'&&room.mode==='group'&&room.phase==='waiting'&&room.round===1&&!room.lastResult&&lone(room).length===1;
   if(current.kind!=='quick'||current.phase!=='waiting'||!lone(current).some(p=>p.id===userId)||group&&!initialGroup(current))return row.id;
   const now=this.clock();
   let candidates:RoomRow[];
   if(group){
    candidates=(await this.q("SELECT id,data,revision,expires FROM rooms WHERE kind='quick' AND json_extract(data,'$.mode')='group' AND json_extract(data,'$.roundPolicy') IS ? AND COALESCE(json_extract(data,'$.board'),'shared')=? AND json_extract(data,'$.language') IS ? AND phase='waiting' AND expires>? AND updated>? ORDER BY id LIMIT 64",current.roundPolicy??null,boardOf(current),current.language??null,now,now-15000).all<RoomRow>()).results.filter(candidate=>{const room=this.parse(candidate);return initialGroup(room)&&boardOf(room)===boardOf(current)&&room.language===current.language&&lone(room)[0]!.seen>now-15000;});
   }else{
    const rating=await this.rating(userId);
    candidates=(await this.q("SELECT r.id,r.data,r.revision,r.expires FROM rooms r LEFT JOIN ratings e ON e.user_id=json_extract(r.data,'$.players[0].id') WHERE r.kind='quick' AND json_extract(r.data,'$.mode') IS NULL AND json_extract(r.data,'$.language') IS ? AND r.phase='waiting' AND r.expires>? AND r.updated>? AND (ABS(COALESCE(e.value,1000)-?)<=200+MAX(0,?-MIN(COALESCE(json_extract(r.data,'$.queuedAt'),r.updated),?))/50 OR MIN(COALESCE(json_extract(r.data,'$.queuedAt'),r.updated),?)<?) ORDER BY r.id LIMIT 64",current.language??null,now,now-15000,rating.value,now,current.queuedAt??now,current.queuedAt??now,now-60000).all<RoomRow>()).results;
   }
   if(!candidates.length)return row.id;
   // Read the bounded candidate block graph once, not once per candidate.
   const memberIds=[...new Set([...lone(current),...candidates.flatMap(c=>lone(this.parse(c)))].map(p=>p.id))];
   const blocks=(await this.q('SELECT user_id,blocked_id FROM player_blocks WHERE user_id IN (SELECT value FROM json_each(?)) AND blocked_id IN (SELECT value FROM json_each(?))',JSON.stringify(memberIds),JSON.stringify(memberIds)).all<{user_id:string;blocked_id:string}>()).results;
   candidates=candidates.filter(candidate=>{const ids=new Set([...lone(current),...lone(this.parse(candidate))].map(p=>p.id));return !blocks.some(b=>ids.has(b.user_id)&&ids.has(b.blocked_id));});
   // Stable pairing prevents concurrent returning players from all claiming one lobby.
   const position=candidates.findIndex(candidate=>candidate.id===row.id);
   const other=position>=0?candidates[position%2===0?position+1:position-1]:candidates[hash(row.id)%Math.max(1,candidates.length)];
   if(!other||other.id===row.id)return row.id;
   const [host,guest]=[row,other].sort((a,b)=>a.id.localeCompare(b.id));if(!host||!guest)return row.id;
   const joined=this.parse(host),retired=this.parse(guest),guestPlayer=lone(retired)[0],hostPlayer=lone(joined)[0];if(!guestPlayer||!hostPlayer)return row.id;
   const token=crypto.randomUUID();joined.players=[...lone(joined),{...guestPlayer,seen:now}];joined.phase='ready';joined.writeToken=token;retired.phase='cancelled';retired.reason='Oyuncular eşleştirildi';retired.writeToken=token;
   const transferred="EXISTS(SELECT 1 FROM rooms WHERE id=? AND revision=? AND phase='cancelled' AND json_extract(data,'$.writeToken')=?)";
   await this.db.batch([
    this.q("UPDATE rooms SET data=?,phase='ready',revision=revision+1,updated=? WHERE id=? AND revision=? AND phase='waiting' AND expires>? AND EXISTS(SELECT 1 FROM rooms WHERE id=? AND revision=? AND phase='waiting' AND expires>?) AND EXISTS(SELECT 1 FROM members WHERE room_id=? AND user_id=? AND active=1) AND EXISTS(SELECT 1 FROM members WHERE room_id=? AND user_id=? AND active=1)",JSON.stringify(joined),now,host.id,host.revision,now,guest.id,guest.revision,now,host.id,hostPlayer.id,guest.id,guestPlayer.id),
    this.q("UPDATE rooms SET data=?,phase='cancelled',revision=revision+1 WHERE id=? AND revision=? AND phase='waiting' AND EXISTS(SELECT 1 FROM rooms WHERE id=? AND revision=? AND json_extract(data,'$.writeToken')=?)",JSON.stringify(retired),guest.id,guest.revision,host.id,host.revision+1,token),
    this.q('UPDATE members SET active=0 WHERE room_id=? AND user_id=? AND active=1 AND '+transferred,guest.id,guestPlayer.id,guest.id,guest.revision+1,token),
    this.q('INSERT INTO members(room_id,user_id,active) SELECT ?,?,1 WHERE '+transferred+' ON CONFLICT(room_id,user_id) DO UPDATE SET active=1',host.id,guestPlayer.id,guest.id,guest.revision+1,token)
   ]);
   const active=await this.active(userId);return active?.id??row.id;
 }
 async state(userId:string,id?:string):Promise<RoomView|null> {
   const active=await this.active(userId);
   return this.stateFromRow(userId,active,active??(id?await this.row(id):null));
 }
 private async stateFromRow(userId:string,active:RoomRow|null,row:RoomRow|null):Promise<RoomView|null>{
   if(!row)return null;
   if(!this.parse(row).players.some(p=>p.id===userId))throw new GameError('Bu odada değilsin.',403);
   const paired=active?await this.pairWaiting(row,userId):row.id;if(paired!==row.id)row=await this.row(paired);
   return this.mutate(userId,row.id,(_room,p)=>{p.seen=this.clock();},true,false);
 }
 /** Optional native protocol; old clients continue receiving full state().
  * No cross-player cache. Presence/moderation is refreshed at every heartbeat. */
 async poll(userId:string,id:string,after:number):Promise<RoomPoll|null>{
   const active=await this.active(userId),row=active??await this.row(id),room=this.parse(row),now=this.clock();
   const you=room.players.find(p=>p.id===userId);if(!you)throw new GameError('Bu odada değilsin.',403);
   if(active&&row.id===id&&row.revision===after&&row.expires>=now&&!you.left&&now-you.seen<5000&&
      (room.phase==='finished'||room.phase==='active'&&room.ends!==null&&now<room.ends)){
    return {unchanged:true,id:row.id,revision:row.revision,serverNow:now};
   }
   return this.stateFromRow(userId,active,row);
 }
 async watch(userId:string,id:string):Promise<{revision:number;view:RoomView}>;
 async watch(userId:string,id:string,after:number):Promise<{revision:number;view:RoomView|null}>;
 async watch(userId:string,id:string,after?:number):Promise<{revision:number;view:RoomView|null}>{
   const row=await this.row(id),room=this.parse(row),now=this.clock();
   if(!room.players.some(p=>p.id===userId))throw new GameError('Bu odada değilsin.',403);
   if(room.phase==='cancelled'&&room.reason==='Oyuncular eşleştirildi'){
    const active=await this.active(userId);if(active&&active.id!==id){const view=await this.state(userId,active.id);if(view)return {revision:view.revision,view};}
   }
   if(row.expires<now||room.phase==='active'&&room.ends!==null&&now>=room.ends){const view=await this.mutate(userId,id,()=>{},false,false);return {revision:view.revision,view};}
   if(after===row.revision)return {revision:row.revision,view:null};
   return {revision:row.revision,view:await this.publicView(room,userId,row.revision)};
 }
 private async mutate(userId:string,id:string,fn:(room:Room,you:DuelPlayer)=>void,heartbeat=false,requireActive=true):Promise<RoomView>{
   for(let tries=0;tries<64;tries++){
     const row=await this.row(id),room=this.parse(row);const you=room.players.find(p=>p.id===userId);if(!you)throw new GameError('Bu odada değilsin.',403);
     const originalPhase=room.phase;const now=this.clock();this.settle(room,now);
     // Commit the terminal result before a next/leave request can change its phase.
     if(originalPhase==='active'&&room.phase==='finished'){if(await this.save(row,room))continue;else continue;}
     if(requireActive&&(row.expires<now||!(await this.q('SELECT 1 AS active FROM members WHERE room_id=? AND user_id=? AND active=1',id,userId).first())))throw new GameError('Bu odanın etkin katılımı sona erdi. Yeni bir oda açabilirsin.',409,'ARENA_MEMBERSHIP_EXPIRED');
     if(!requireActive&&row.expires<now&&room.phase==='finished')return this.publicView(room,userId,row.revision);
     if(row.expires<now&&room.phase!=='finished'){room.phase='cancelled';room.reason='Odanın süresi doldu';}
     const before=JSON.stringify(room);fn(room,you);
     // Re-evaluate after ready votes AND live heartbeats. A departed/stale last
     // unready member must not strand the remaining ready players. Keep the actor
     // in the returned view; a leave triggers this on the next live heartbeat.
     if(room.phase==='ready'&&room.kind==='quick'&&room.mode==='group'&&!you.left){
      const starters=this.starters(room);
      if(starters.some(p=>p.id===userId)&&starters.length>=2&&starters.every(p=>p.ready)){
       this.launch(room,starters,5000);
      }
     }
     if(JSON.stringify(room)===row.data)return this.publicView(room,userId,row.revision);
     // Heartbeats write only every five seconds; countdown and results remain authoritative.
     if(heartbeat&&room.phase===originalPhase&&now-JSON.parse(row.data).players.find((p:DuelPlayer)=>p.id===userId).seen<5000&&before===row.data)return this.publicView(room,userId,row.revision);
     const allocation=originalPhase!=='active'&&room.phase==='active'?await this.allocate(room):undefined;
     if(await this.save(row,room,allocation,requireActive?userId:undefined))return this.publicView(room,userId,row.revision+1);
   }
   throw new GameError('Oda güncelleniyor. Tekrar dene.',409);
 }
 private async joinRow(userId:string,initial:RoomRow){
   const name=(await this.profile(userId)).nickname;
   for(let tries=0;tries<64;tries++){
    const row=tries?await this.row(initial.id):initial,room=this.parse(row);
    if(room.players.some(p=>p.id===userId&&!p.left))return this.publicView(room,userId,row.revision);
    if(!(room.phase==='waiting'||room.mode==='group'&&room.phase==='ready')||(!room.mode&&room.players.length!==1)||row.expires<this.clock())throw new GameError('Maç başladı veya oda kapandı. Sonraki maçın lobisinde katılabilirsin.',409);
    if(await blockedRoom(this.db,[userId,...room.players.filter(p=>!p.left).map(p=>p.id)]))throw new GameError('Bu oyuncuyla aynı oyuna katılamazsın.',409);
    room.players=room.players.filter(p=>p.id!==userId&&!p.left);room.players.push(player(userId,name,this.clock()));room.phase=room.players.length>1?'ready':'waiting';
    // Reserve headroom for every player's nine strokes and the SSE envelope, not an arbitrary seat count.
    if(new TextEncoder().encode(JSON.stringify(room)).length+room.players.length*1200>60000)throw new GameError('Oda bu sunucunun güvenli veri kapasitesine ulaştı. Yeni bir özel oda açabilirsin.',409,'ARENA_ROOM_CAPACITY');
    const rev=row.revision+1,token=crypto.randomUUID();room.writeToken=token;
    try{
     const r=await this.db.batch([
      this.q("UPDATE rooms SET data=?,phase=?,revision=?,updated=? WHERE id=? AND revision=? AND expires>?",JSON.stringify(room),room.phase,rev,this.clock(),room.id,row.revision,this.clock()),
      this.q("INSERT INTO members(room_id,user_id,active) SELECT ?,?,1 WHERE EXISTS(SELECT 1 FROM rooms WHERE id=? AND revision=? AND json_extract(data,'$.writeToken')=?) ON CONFLICT(room_id,user_id) DO UPDATE SET active=1",room.id,userId,room.id,rev,token)
     ]);
     if(r[0]?.meta.changes===1)return this.publicView(room,userId,rev);
    }catch(e){const active=await this.active(userId);if(active)return this.state(userId,active.id);throw new GameError('Odaya katılınamadı. Yeniden dene.',409);}
   }
   throw new GameError('Katılım yoğun. Odayı yeniden kontrol et.',409);
 }
 private async enterQuickGroup(userId:string,roundPolicy:ArenaRoundPolicy,board:ArenaBoardMode,language?:ArenaLanguage){
   const now=this.clock();
   const candidates=(await this.q("SELECT id,data,revision,expires FROM rooms WHERE kind='quick' AND json_extract(data,'$.mode')='group' AND json_extract(data,'$.roundPolicy')=? AND COALESCE(json_extract(data,'$.board'),'shared')=? AND json_extract(data,'$.language') IS ? AND phase IN ('waiting','ready') AND expires>? AND updated>? ORDER BY updated DESC LIMIT 64",roundPolicy,board,language??null,now,now-15000).all<RoomRow>()).results;
   const attempt=async(row:RoomRow)=>{
    const room=this.parse(row),fresh=Math.max(room.queuedAt??0,...room.players.filter(p=>!p.left).map(p=>p.seen));if(room.kind!=='quick'||room.mode!=='group'||room.roundPolicy!==roundPolicy||boardOf(room)!==board||room.language!==language||row.expires<=this.clock()||fresh<this.clock()-15000||!['waiting','ready'].includes(room.phase))return null;
    try{return await this.joinRow(userId,row);}catch(e){if(!(e instanceof GameError)||e.status!==409)throw e;return null;}
   };
   for(const row of candidates){const joined=await attempt(row);if(joined)return joined;}
   for(let slot=0;slot<64;slot++){
    // A shared UUID v8 queue slot makes simultaneous first arrivals converge.
    // The existing room revision + membership transaction owns each real join.
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('kt:quick-group:'+roundPolicy+(board==='separate'?':separate':'')+(language?':'+language:'')+':'+Math.floor(now/60000)+':'+slot))).slice(0,16);
    bytes[6]=(bytes[6]!&15)|128;bytes[8]=(bytes[8]!&63)|128;const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join(''),id=hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
    const room:Room={id,code:code(),kind:'quick',mode:'group',...(language?{language}:{}),roundPolicy,...(board==='separate'?{board}:{}),roundKind:'words',protocol:2,phase:'waiting',themeId:THEMES[hash(id)%THEMES.length]!.id,level:2,seed:hash(id),starts:null,ends:null,winner:null,reason:'',players:[],round:1,queuedAt:now};
    await this.q('INSERT OR IGNORE INTO rooms(id,code,kind,phase,data,revision,expires,updated) VALUES(?,?,?,?,?,0,?,?)',id,room.code,room.kind,room.phase,JSON.stringify(room),now+30*60000,now).run();
    const row=await this.row(id),joined=await attempt(row);if(joined)return joined;
   }
   throw new GameError('Grup lobileri şu an yoğun. Biraz sonra yeniden dene veya özel oda oluştur.',503,'ARENA_QUEUE_BUSY');
 }
 async enter(userId:string,kind:'quick'|'friend',joinCode?:string,group=false,roundPolicy:ArenaRoundPolicy='words',board:ArenaBoardMode='shared',language?:ArenaLanguage){
   if(!(await this.profile(userId)).nickname.trim())throw new GameError('Arena için oyuncu adını seç.',409,'PLAYER_NAME_REQUIRED');
   const active=await this.active(userId);if(active)return this.state(userId,active.id);
   if(joinCode){const row=await this.q("SELECT id,data,revision,expires FROM rooms WHERE code=? AND (kind='friend' OR json_extract(data,'$.mode')='group')",joinCode.trim().toUpperCase()).first<RoomRow>();if(!row)throw new GameError('Bu kodla bir oda bulunamadı.',404);return this.joinRow(userId,row);}
   if(kind==='quick'&&group)return this.enterQuickGroup(userId,roundPolicy,board,language);
   if(kind==='quick'){
     const rating=await this.rating(userId);
     for(let attempt=0;attempt<3;attempt++){
       const row=await this.q("SELECT r.id,r.data,r.revision,r.expires FROM rooms r LEFT JOIN ratings e ON e.user_id=json_extract(r.data,'$.players[0].id') WHERE r.kind='quick' AND json_extract(r.data,'$.mode') IS NULL AND json_extract(r.data,'$.language') IS ? AND r.phase='waiting' AND r.expires>? AND r.updated>? AND (ABS(COALESCE(e.value,1000)-?)<=200+MAX(0,?-COALESCE(json_extract(r.data,'$.queuedAt'),r.updated))/50 OR COALESCE(json_extract(r.data,'$.queuedAt'),r.updated)<?) AND NOT EXISTS(SELECT 1 FROM player_blocks b WHERE (b.user_id=? AND b.blocked_id=json_extract(r.data,'$.players[0].id')) OR (b.blocked_id=? AND b.user_id=json_extract(r.data,'$.players[0].id'))) ORDER BY r.updated LIMIT 1",language??null,this.clock(),this.clock()-15000,rating.value,this.clock(),this.clock()-60000,userId,userId).first<RoomRow>();if(!row)break;
       try{return await this.joinRow(userId,row);}catch(e){if(!(e instanceof GameError)||e.status!==409)throw e;}
     }
   }
   const now=this.clock();const id=crypto.randomUUID();const themeId=THEMES[hash(id)%THEMES.length]!.id;
   const room:Room={protocol:2,...(language?{language}:{}),...(kind==='friend'&&group?{mode:'group' as const,roundPolicy,roundKind:'words' as const,...(board==='separate'?{board}:{})}:{}),id,code:code(),kind,phase:'waiting',themeId,level:2,seed:hash(crypto.randomUUID()),starts:null,ends:null,winner:null,reason:'',players:[player(userId,(await this.profile(userId)).nickname,now)],round:1,queuedAt:now};
   try{await this.db.batch([
     this.q('INSERT INTO rooms(id,code,kind,phase,data,revision,expires,updated) VALUES(?,?,?,?,?,0,?,?)',id,room.code,kind,room.phase,JSON.stringify(room),now+30*60000,now),
     this.q('INSERT INTO members(room_id,user_id,active) VALUES(?,?,1)',id,userId)
   ]);}catch{const existing=await this.active(userId);if(existing)return this.state(userId,existing.id);throw new GameError('Oda hazırlanamadı.',503);}
   return kind==='quick'?this.state(userId,id):this.publicView(room,userId);
 }
 async ready(userId:string,id:string,expectedRound?:unknown,sharedBoard=false){return this.mutate(userId,id,(room,p)=>{
   this.fence(room,expectedRound);if(p.left)throw new GameError('Bu maçtan ayrıldın.',409);
   if(room.phase==='active'&&p.ready)return;
   if(room.phase!=='ready')throw new GameError('Başka bir oyuncu bekleniyor.',409);p.ready=true;p.seen=this.clock();if(sharedBoard)p.shared=true;else delete p.shared;
   if(!room.mode&&room.players.length===2&&room.players.every(x=>x.ready))this.launch(room,room.players,4000);
 });}
 async start(userId:string,id:string,expectedRound:unknown){return this.mutate(userId,id,(room,p)=>{
   this.fence(room,expectedRound);const starters=this.starters(room);if(p.left||starters[0]?.id!==userId)throw new GameError('Maçı oda sahibi başlatabilir.',403);
   if(room.phase==='active')return;
   if(room.mode!=='group'||room.phase!=='ready'||starters.length<2||!starters.every(p=>p.ready))throw new GameError('Başlamak için en az iki oyuncu ve herkesin hazır olması gerekir.',409);
   this.launch(room,starters,4000);
 });}
 async claim(userId:string,id:string,a:unknown,b:unknown,expectedRound?:unknown){return this.mutate(userId,id,(room,p)=>{
   this.fence(room,expectedRound);const now=this.clock();if(p.left||room.phase!=='active'||room.starts===null||room.ends===null||now<room.starts||now>=room.ends)throw new GameError('Bu maçta seçim süresi açık değil.',409);
   const board=roomPuzzle(room);const target=match(board,a,b);if(!target)throw new GameError('Bu seçim listedeki bir kelimeyi oluşturmuyor.');
   if(p.strokes.some(s=>s.id===target.id))return;
   // CAS retries re-run this on the fresh room: of two simultaneous claims exactly one commits.
   const owner=room.shared?room.players.find(x=>x.strokes.some(s=>s.id===target.id)):undefined;
   if(owner)throw new GameError(`Bu kelimeyi ${owner.name} kaptı.`,409,'ARENA_WORD_TAKEN');
   p.strokes.push({id:target.id,a:a as Cell,b:b as Cell});p.score+=pointsFor(target,goldenId(board.targets,room.starts,now)===target.id);p.seen=now;p.lastFind=now;
   if(room.shared){if(room.players.reduce((n,x)=>n+x.strokes.length,0)===board.targets.length){room.phase='finished';room.reason='Tüm kelimeler kapıldı';room.ends=now;room.winner=this.leader(room);}}
   else if(p.strokes.length===board.targets.length){room.phase='finished';room.winner=p.id;room.reason='Tüm kelimeler bulundu';room.ends=now;}
 });}
 /** A small face shown to the others. Sent too soon after the last one, it is quietly dropped. */
 async react(userId:string,id:string,kind:unknown,expectedRound?:unknown){
   if(!Number.isInteger(kind)||Number(kind)<0||Number(kind)>=ARENA_REACTIONS)throw new GameError('Bilinmeyen tepki.');
   return this.mutate(userId,id,(room,p)=>{
    this.fence(room,expectedRound);if(p.left||room.phase!=='active'&&room.phase!=='finished')throw new GameError('Tepki yalnız maçta gönderilir.',409);
    const now=this.clock();if(p.react&&now-p.react.at<1500)return;
    p.react={kind:Number(kind),at:now};p.seen=now;
   });
 }
 /** Players who are standing in a quick-match lobby of this language right now. */
 async waitingPlayers(language?:ArenaLanguage){return (await this.q("SELECT COUNT(*) AS n FROM members m JOIN rooms r ON r.id=m.room_id WHERE m.active=1 AND r.kind='quick' AND json_extract(r.data,'$.mode')='group' AND json_extract(r.data,'$.language') IS ? AND r.phase IN ('waiting','ready') AND r.updated>? AND r.expires>?",language??null,this.clock()-15000,this.clock()).first<{n:number}>())?.n??0;}
 async leave(userId:string,id:string,expectedRound?:unknown,waitingOnly=false){
   await this.mutate(userId,id,(room,p)=>{this.fence(room,expectedRound);
    // Checked again inside every CAS retry: a new opponent must never be forfeited.
    if(waitingOnly&&(room.kind!=='quick'||room.phase!=='waiting'||room.players.some(other=>other.id!==userId&&!other.left)))throw new GameError('Bir oyuncu katıldı. Odayı kontrol ederek devam et.',409);
    if(p.left)return;p.left=true;
    if(room.phase==='active'){const remaining=room.players.filter(x=>!x.left);if(!room.mode||remaining.length<=1){room.phase='finished';room.winner=remaining[0]?.id??null;room.reason='Diğer oyuncular ayrıldı';room.ends=this.clock();}}
    else if(room.phase==='waiting'||room.phase==='ready'){const remaining=room.players.filter(x=>!x.left);if(!room.mode||!remaining.length){room.phase='cancelled';room.reason='Oyuncular ayrıldı';}else room.phase=remaining.length>1?'ready':'waiting';}
   },false,false);return {ok:true};
 }
 /** New clients transition once per completed round. The same room/code survives. */
 async nextGame(userId:string,id:string,expectedRound:unknown){
   return this.mutate(userId,id,(room,p)=>{
    if(!Number.isSafeInteger(expectedRound)||Number(expectedRound)<1)throw new GameError('Maç numarası gerekli.',400);
    if(p.left)throw new GameError('Bu odadan ayrıldın.',409);
    if(room.round>Number(expectedRound))return;
    this.fence(room,expectedRound);if(room.phase!=='finished')throw new GameError('Maç henüz bitmedi.',409);
    room.lastResult={round:room.round,roundKind:room.roundKind??'words',winner:room.winner,reason:room.reason,players:this.view(room,userId).players!};
    if(room.mode==='group')room.roundKind=room.roundPolicy==='words'?'words':nextArenaKind(room.roundKind??'words');delete room.clues;
    room.protocol=2;room.round++;room.starts=null;room.ends=null;room.winner=null;room.reason='';delete room.puzzle;delete room.topic;delete room.contentOrdinal;delete room.ranks;delete room.shared;
    room.players=room.players.filter(x=>!x.left).map(x=>player(x.id,x.name,this.clock()));room.phase=room.players.length>1?'ready':'waiting';
   });
 }
 async rematch(userId:string,id:string,expectedRound?:unknown){
   const active=await this.q('SELECT COUNT(*) AS count FROM members WHERE room_id=? AND active=1',id).first<{count:number}>();
   if(active?.count!==2)throw new GameError('Rakibin odadan ayrıldı. Yeni bir düello başlatabilirsin.',409);
   return this.mutate(userId,id,(room,p)=>{
    this.fence(room,expectedRound);if(room.players.some(x=>x.left))throw new GameError('Bir oyuncu odadan ayrıldı. Yeni bir oda açabilirsin.',409);if(room.mode)throw new GameError('Güncel Yeni oyun oyna eylemini kullan.',409);
    if(room.phase!=='finished')throw new GameError('Düello henüz bitmedi.',409);p.rematch=true;p.seen=this.clock();
    if(room.players.every(x=>x.rematch)){room.lastResult={round:room.round,roundKind:room.roundKind??'words',winner:room.winner,reason:room.reason,players:this.view(room,userId).players!};room.protocol=2;room.round++;room.seed=hash(crypto.randomUUID());room.starts=null;room.ends=null;room.winner=null;room.reason='';room.phase='ready';delete room.puzzle;delete room.topic;delete room.contentOrdinal;delete room.ranks;delete room.shared;room.players=room.players.map(x=>player(x.id,x.name,this.clock()));}
   });
 }
 private dailyView(d:Daily&{hintReceipts?:{id:string;cell:Cell}[]}){const {hintReceipts:_receipts,...view}=d;return {...view,serverNow:this.clock(),board:publicBoard(dailyBoard(d.day))};}
 async dailyState(userId:string,id:string){
   const row=await this.q('SELECT data FROM dailies WHERE id=? AND user_id=?',id,userId).first<{data:string}>();
   if(!row)throw new GameError('Günlük oyun bulunamadı.',404);
   return this.dailyView(JSON.parse(row.data));
 }
 async daily(userId:string){
   const day=istanbulDay(this.clock()),now=this.clock();await this.profile(userId);const id=crypto.randomUUID();
   const data:Daily={id,day,starts:now,strokes:[],hints:0,finished:null,duration:0};
   await this.q('INSERT OR IGNORE INTO dailies(id,user_id,nickname,day,data,created) SELECT ?,id,nickname,?,?,? FROM players WHERE id=?',id,day,JSON.stringify(data),now,userId).run();
   const row=await this.q('SELECT id,data,revision FROM dailies WHERE user_id=? AND day=?',userId,day).first<DailyRow>();if(!row)throw new GameError('Günlük hazırlanamadı.',503);return this.dailyView(JSON.parse(row.data));
 }
 async dailyClaim(userId:string,id:string,a:unknown,b:unknown,hint=false,requestId?:unknown,targetId?:unknown){
   if(hint&&requestId!==undefined&&(typeof requestId!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)))throw new GameError('İpucu işlemi doğrulanamadı.');
   for(let tries=0;tries<8;tries++){
     const row=await this.q('SELECT id,data,revision FROM dailies WHERE id=? AND user_id=?',id,userId).first<DailyRow>();if(!row)throw new GameError('Günlük oyun bulunamadı.',404);
     const d=JSON.parse(row.data) as Daily&{hintReceipts?:{id:string;cell:Cell}[]};
     const receipt=hint&&typeof requestId==='string'?d.hintReceipts?.find(r=>r.id===requestId):undefined;
     if(receipt)return {...this.dailyView(d),hintCell:receipt.cell};
     if(d.finished!==null)return this.dailyView(d);
     if(this.clock()-d.starts>86400000){
       // Fence out a pre-expiry writer before declaring its unknown operation closed.
       const fenced=await this.q('UPDATE dailies SET revision=revision+1 WHERE id=? AND revision=?',id,row.revision).run();
       if(fenced.meta.changes)throw new GameError('Bu günlük oyunun süresi doldu. Yeni güne geçebilirsin.',409,'DAILY_EXPIRED');
       continue;
     }
     const board=dailyBoard(d.day);let hintCell:Cell|null=null;
     if(hint){if(d.hints>=3)throw new GameError('Üç ipucunu da kullandın.',400,'DAILY_HINT_LIMIT');if(targetId!==undefined&&(typeof targetId!=='string'||!board.targets.some(t=>t.id===targetId)))throw new GameError('İpucu hedefi bulunamadı.');if(targetId!==undefined&&d.strokes.some(s=>s.id===targetId))throw new GameError('Bu kelime zaten bulundu. Yeni bir hedef seç.',409,'DAILY_HINT_TARGET_FOUND');const target=targetId??board.targets.find(t=>!d.strokes.some(s=>s.id===t.id))?.id,remaining=board.placements.find(t=>t.id===target);if(remaining){d.hints++;hintCell=remaining.a;if(typeof requestId==='string')d.hintReceipts=[...(d.hintReceipts??[]),{id:requestId,cell:hintCell}].slice(-3);}}
     else{const target=match(board,a,b);if(!target)throw new GameError('Bu seçim listedeki bir kelimeyi oluşturmuyor.');if(!d.strokes.some(s=>s.id===target.id))d.strokes.push({id:target.id,a:a as Cell,b:b as Cell});}
     if(d.strokes.length===board.targets.length){d.finished=this.clock();d.duration=Math.max(1,d.finished-d.starts)+d.hints*15000;}
     const r=await this.q('UPDATE dailies SET data=?,revision=revision+1,completed=?,duration=? WHERE id=? AND revision=?',JSON.stringify(d),d.finished!==null?1:0,d.duration,id,row.revision).run();
     if(r.meta.changes)return {...this.dailyView(d),hintCell};
   }
   throw new GameError('Günlük oyun güncelleniyor.',409);
 }
 async rankings(){
   const day=istanbulDay(this.clock());
   const daily=(await this.q('SELECT nickname,duration FROM dailies WHERE day=? AND completed=1 AND length(trim(nickname))>0 ORDER BY duration,created LIMIT 20',day).all<{nickname:string;duration:number}>()).results;
   const arena=(await this.q('SELECT p.nickname,e.played,e.value AS rating,COALESCE((SELECT SUM(r.win) FROM results r JOIN rating_events re ON re.room_id=r.room_id WHERE r.user_id=p.id),0) AS wins,COALESCE((SELECT SUM(r.score) FROM results r JOIN rating_events re ON re.room_id=r.room_id WHERE r.user_id=p.id),0) AS score FROM ratings e JOIN players p ON p.id=e.user_id WHERE e.played>0 ORDER BY e.value DESC,e.played DESC LIMIT 20').all<{nickname:string;played:number;wins:number;score:number;rating:number}>()).results;
   return {day,daily,arena};
 }
 async stats(userId:string){return this.q('SELECT COUNT(*) AS played,COALESCE(SUM(win),0) AS wins,COALESCE(SUM(score),0) AS score FROM results WHERE user_id=?',userId).first<{played:number;wins:number;score:number}>();}
 async rating(userId:string){return await this.q('SELECT value,played FROM ratings WHERE user_id=?',userId).first<{value:number;played:number}>()??{value:1000,played:0};}
}
