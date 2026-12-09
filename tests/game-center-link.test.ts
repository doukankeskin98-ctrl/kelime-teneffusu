import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixtures.ts';
import {linkGameCenter} from '../lib/auth/game-center-link.ts';
import {createGuest} from '../lib/auth/guest.ts';

let n=0;
const proofOf=(team:string)=>({teamPlayerID:team,signatureDigest:String(++n).padStart(64,'0')});
const guest=(userId:string)=>({userId,kind:'guest' as const});

test('first launch without a session creates a nameless player linked to Game Center',async()=>{
 const {db,sqlite}=fixture();
 const r=await linkGameCenter(db,proofOf('T:_alice0001'),null);
 assert.ok(r.token&&r.changed&&r.adoptDevice);
 assert.equal((sqlite.prepare('SELECT user_id FROM game_center_links WHERE team_player_id=?').get('T:_alice0001') as {user_id:string}).user_id,r.userId);
 assert.equal((sqlite.prepare('SELECT nickname FROM players WHERE id=?').get(r.userId) as {nickname:string}).nickname,'');
});

test('an existing guest is linked in place, keeping its id and progress',async()=>{
 const {db}=fixture();
 const g=await createGuest(db,'Deniz');
 const r=await linkGameCenter(db,proofOf('T:_alice0001'),guest(g.userId));
 assert.deepEqual(r,{userId:g.userId,changed:false,adoptDevice:false,bound:true});
});

test('reinstall: same Game Center player gets the old player back and merges device progress',async()=>{
 const {db}=fixture();
 const original=await linkGameCenter(db,proofOf('T:_alice0001'),null);
 const reinstall=await linkGameCenter(db,proofOf('T:_alice0001'),null);
 assert.equal(reinstall.userId,original.userId);
 assert.ok(reinstall.token&&reinstall.changed&&reinstall.adoptDevice);
 const tempGuest=await createGuest(db,'Geçici');
 const later=await linkGameCenter(db,proofOf('T:_alice0001'),guest(tempGuest.userId));
 assert.equal(later.userId,original.userId);
 assert.equal(later.adoptDevice,true,'an unlinked guest on this device is the same person');
});

test('another Apple ID on the same device never takes over or merges the first player',async()=>{
 const {db}=fixture();
 const alice=await linkGameCenter(db,proofOf('T:_alice0001'),null);
 const bob=await linkGameCenter(db,proofOf('T:_bobbb0001'),guest(alice.userId!));
 assert.notEqual(bob.userId,alice.userId);
 assert.equal(bob.adoptDevice,false);
 const aliceAgain=await linkGameCenter(db,proofOf('T:_alice0001'),guest(bob.userId!));
 assert.equal(aliceAgain.userId,alice.userId);
 assert.equal(aliceAgain.adoptDevice,false);
});

test('an e-mail account is never replaced by Game Center',async()=>{
 const {db}=fixture();
 const alice=await linkGameCenter(db,proofOf('T:_alice0001'),null);
 const r=await linkGameCenter(db,proofOf('T:_alice0001'),{userId:'member:1',kind:'email'});
 assert.deepEqual(r,{userId:'member:1',changed:false,adoptDevice:false,bound:false});
 assert.notEqual(r.userId,alice.userId);
});

test('a captured proof cannot be replayed',async()=>{
 const {db}=fixture();
 const proof=proofOf('T:_alice0001');
 await linkGameCenter(db,proof,null);
 await assert.rejects(linkGameCenter(db,proof,null),/zaten kullanıldı/);
});

test('a deleted player is not revived by Game Center',async()=>{
 const {db,sqlite}=fixture();
 const alice=await linkGameCenter(db,proofOf('T:_alice0001'),null);
 sqlite.prepare("INSERT INTO deleted_players(user_id,provider_id,receipt_hash,provider_done,created) VALUES(?,NULL,'h',1,0)").run(alice.userId);
 const again=await linkGameCenter(db,proofOf('T:_alice0001'),null);
 assert.notEqual(again.userId,alice.userId);
 assert.ok(again.token&&again.changed);
 assert.equal((sqlite.prepare('SELECT user_id FROM game_center_links WHERE team_player_id=?').get('T:_alice0001') as {user_id:string}).user_id,again.userId);
});

test('end to end: progress saved on one install comes back after reinstall through Game Center',async()=>{
 const {CloudProgress}=await import('../lib/game/cloud.ts');
 const {emptyProgress}=await import('../lib/game/progress.ts');
 const {guestMember}=await import('../lib/auth/guest.ts');
 const {db}=fixture();
 const cookieFor=(token:string)=>new Request('https://x/',{headers:{cookie:'__Host-kt-player='+token}});
 const first=await linkGameCenter(db,proofOf('T:_alice0001'),null);
 assert.equal((await guestMember(db,cookieFor(first.token!)))?.userId,first.userId,'issued cookie is a working session');
 const played=emptyProgress();played.days=['2026-12-01','2026-12-02'];
 const cloud=new CloudProgress(db);await cloud.save(first.userId!,played);
 // App deleted: no cookie, fresh anonymous device.
 const second=await linkGameCenter(db,proofOf('T:_alice0001'),null);
 const member=await guestMember(db,cookieFor(second.token!));
 assert.equal(member?.userId,first.userId);
 assert.deepEqual((await cloud.read(member!.userId)).progress.days,['2026-12-01','2026-12-02']);
});

test('shared device: an older unlinked guest is neither merged into nor replaced by a known Game Center player',async()=>{
 const {db,sqlite}=fixture();
 const parent=await linkGameCenter(db,proofOf('T:_parent001'),null);
 const DAY=24*60*60*1000,now=Date.now();
 const kid=await createGuest(db,'Kuzey',now-3*DAY);
 const r=await linkGameCenter(db,proofOf('T:_parent001'),guest(kid.userId),now);
 assert.deepEqual(r,{userId:kid.userId,changed:false,adoptDevice:false,bound:false});
 assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM game_center_links WHERE user_id=?').get(kid.userId)?.['n'],0,'the kid is not linked to the parent');
 assert.notEqual(r.userId,parent.userId);
});

test('a guest that was upgraded to an e-mail account is treated as the account, even on a cookie session',async()=>{
 const {db,sqlite}=fixture();
 const g=await createGuest(db,'Ece');
 sqlite.prepare("INSERT INTO accounts(provider_id,game_user_id,username,created) VALUES('firebase:ece',?,'ece',0)").run(g.userId);
 const r=await linkGameCenter(db,proofOf('T:_ece000001'),guest(g.userId));
 assert.deepEqual(r,{userId:g.userId,changed:false,adoptDevice:false,bound:false});
 assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM game_center_links').get()?.['n'],0,'e-mail accounts are not linked');
});

test('Game Center never mints a session for an e-mail-owned player',async()=>{
 const {db,sqlite}=fixture();
 const linked=await linkGameCenter(db,proofOf('T:_mert00001'),null);
 sqlite.prepare("INSERT INTO accounts(provider_id,game_user_id,username,created) VALUES('firebase:mert',?,'mert',0)").run(linked.userId);
 const reinstall=await linkGameCenter(db,proofOf('T:_mert00001'),null);
 assert.deepEqual(reinstall,{userId:null,changed:false,adoptDevice:false,bound:false});
 const before=sqlite.prepare('SELECT COUNT(*) AS n FROM game_sessions WHERE user_id=?').get(linked.userId)?.['n'];
 await linkGameCenter(db,proofOf('T:_mert00001'),null);
 assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM game_sessions WHERE user_id=?').get(linked.userId)?.['n'],before);
});
