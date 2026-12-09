import {createGuest} from './guest.ts';
import {digest} from '../game/security.ts';
import {GameError,type Database} from '../game/server.ts';
import type {VerifiedGameCenterPlayer} from './game-center.ts';

const SESSION_AGE_MS=60*60*24*90*1000,PROOF_TTL_MS=15*60*1000;
/** A guest this young on a device whose Game Center is already known is the same person who reinstalled and played before the link finished. */
export const FRESH_GUEST_MS=24*60*60*1000;

export interface CurrentMember {userId:string;kind:'guest'|'email'|'native'}
export interface GameCenterLinkResult {
 userId:string|null;
 /** New guest-session token to set as cookie (absent when the device keeps its current session). */
 token?:string;
 /** The device now plays as a different player than before this call. */
 changed:boolean;
 /** Progress kept on this device belongs to the same person and may be merged into the player. */
 adoptDevice:boolean;
 /** The device's player is the one bound to this Game Center account. */
 bound:boolean;
}

async function newSession(db:Database,userId:string,now:number){
 const token=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');
 await db.prepare('INSERT INTO game_sessions(token_hash,user_id,created,expires) VALUES(?,?,?,?)').bind(await digest(token),userId,now,now+SESSION_AGE_MS).run();
 return token;
}

/** Account-owned players sign in with their provider; Game Center never mints sessions for them or links to them. */
async function owned(db:Database,userId:string){
 return !!await db.prepare('SELECT 1 AS x FROM accounts WHERE game_user_id=?').bind(userId).first();
}

interface Device {member:CurrentMember;owned:boolean;link:string|null;fresh:boolean}
async function describe(db:Database,current:CurrentMember|null,now:number):Promise<Device|null>{
 if(!current)return null;
 const link=await db.prepare('SELECT team_player_id FROM game_center_links WHERE user_id=?').bind(current.userId).first<{team_player_id:string}>();
 const player=await db.prepare('SELECT created FROM players WHERE id=?').bind(current.userId).first<{created:number}>();
 return {member:current,owned:current.kind!=='guest'||await owned(db,current.userId),link:link?.team_player_id??null,fresh:!!player&&now-player.created<FRESH_GUEST_MS};
}

const keep=(device:Device|null):GameCenterLinkResult=>({userId:device?.member.userId??null,changed:false,adoptDevice:false,bound:false});

/** Game Center player already belongs to `linkedUser`. Decide whether this device switches to it. */
async function toKnown(db:Database,linkedUser:string,device:Device|null,now:number):Promise<GameCenterLinkResult>{
 if(device?.member.userId===linkedUser)return {userId:linkedUser,changed:false,adoptDevice:false,bound:true};
 if(device?.owned||await owned(db,linkedUser))return keep(device);
 // An unlinked guest with its own history is someone else on a shared device: never merge or replace it.
 if(device&&!device.link&&!device.fresh)return keep(device);
 const token=await newSession(db,linkedUser,now);
 // No session (reinstall) or a guest made minutes before the link: the device's progress is this person's.
 // A guest linked to another Apple ID is the other person's: switch without merging.
 return {userId:linkedUser,token,changed:true,adoptDevice:!device||!device.link,bound:true};
}

async function linkedUser(db:Database,teamPlayerID:string){
 return (await db.prepare('SELECT l.user_id FROM game_center_links l WHERE l.team_player_id=? AND NOT EXISTS(SELECT 1 FROM deleted_players d WHERE d.user_id=l.user_id)').bind(teamPlayerID).first<{user_id:string}>())?.user_id??null;
}

async function insertLink(db:Database,teamPlayerID:string,userId:string,now:number){
 // A user id already linked to another Game Center player also lands here (UNIQUE user_id): treated as a lost race.
 const inserted=await db.prepare('INSERT OR IGNORE INTO game_center_links(team_player_id,user_id,created,last_seen) VALUES(?,?,?,?)').bind(teamPlayerID,userId,now,now).run();
 return !!inserted.meta.changes;
}

/**
 * Binds a verified Game Center player to our own player id. The device's Game Center account is the person:
 * - Known Game Center player, no session (reinstall / new phone) → that player's session; cloud sync restores progress.
 * - Unknown Game Center player → the device's unlinked guest is linked in place, or a new nameless guest is made.
 * - E-mail accounts are never replaced, linked or impersonated through Game Center.
 * - An older unlinked guest on the device is never merged into or replaced by another person's player.
 */
export async function linkGameCenter(db:Database,player:VerifiedGameCenterPlayer,current:CurrentMember|null,now=Date.now()):Promise<GameCenterLinkResult>{
 const fresh=await db.batch([
  db.prepare('DELETE FROM game_center_proofs WHERE expires<?').bind(now),
  db.prepare('INSERT OR IGNORE INTO game_center_proofs(signature_digest,expires) VALUES(?,?)').bind(player.signatureDigest,now+PROOF_TTL_MS),
 ]);
 if(!fresh[1]?.meta.changes)throw new GameError('Bu Game Center kanıtı zaten kullanıldı.',409);

 const device=await describe(db,current,now);
 const known=await linkedUser(db,player.teamPlayerID);
 if(known){
  await db.prepare('UPDATE game_center_links SET last_seen=? WHERE team_player_id=?').bind(now,player.teamPlayerID).run();
  return toKnown(db,known,device,now);
 }

 // Unknown Game Center player (or one whose player was deleted: that link is released).
 await db.prepare('DELETE FROM game_center_links WHERE team_player_id=? AND user_id IN (SELECT user_id FROM deleted_players)').bind(player.teamPlayerID).run();
 if(device?.owned)return keep(device);
 if(device&&!device.link){
  if(await insertLink(db,player.teamPlayerID,device.member.userId,now))return {userId:device.member.userId,changed:false,adoptDevice:false,bound:true};
  return afterRace(db,player,device,now);
 }
 // No session, or the session belongs to another Apple ID's player: this Apple ID gets its own nameless player.
 const created=await createGuest(db,undefined,now);
 if(!await insertLink(db,player.teamPlayerID,created.userId,now))return afterRace(db,player,device,now);
 return {userId:created.userId,token:created.token,changed:true,adoptDevice:!device,bound:true};
}

/** Another request linked the same Game Center player first: follow exactly the known-player rules. */
async function afterRace(db:Database,player:VerifiedGameCenterPlayer,device:Device|null,now:number){
 const known=await linkedUser(db,player.teamPlayerID);
 if(!known)throw new GameError('Game Center bağlantısı kurulamadı. Birazdan yeniden deneyeceğiz.',503);
 return toKnown(db,known,device,now);
}
