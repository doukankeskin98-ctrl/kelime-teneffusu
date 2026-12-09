import assert from 'node:assert/strict';
import {it} from 'node:test';
import {gameCenterStatus,openGameCenter,setGameCenterAdapter} from '../lib/platform/game-center.ts';
it('keeps web and unconfigured native builds silent, with no authentication or dashboard requests',async()=>{
 setGameCenterAdapter(null);assert.equal((await gameCenterStatus()).configured,false);
 let calls=0;setGameCenterAdapter({status:async()=>({configured:false,authenticated:false,status:'notConfigured'}),authenticate:async()=>{calls++;throw Error();},openDashboard:async()=>{calls++;throw Error();}});
 assert.equal((await openGameCenter()).status,'notConfigured');assert.equal(calls,0);setGameCenterAdapter(null);
});
it('distinguishes explicit sign-in from opening an authenticated dashboard and safely handles platform failure',async()=>{
 let signed=false;const calls:string[]=[];
 setGameCenterAdapter({status:async()=>({configured:true,authenticated:signed,status:signed?'authenticated':'signedOut'}),authenticate:async options=>{assert.equal(options?.interactive,true);calls.push('auth');signed=true;return {configured:true,authenticated:true,status:'authenticated'};},openDashboard:async()=>{calls.push('dashboard');return {configured:true,authenticated:true,status:'opened'};}});
 assert.equal((await openGameCenter()).status,'authenticated');assert.equal((await openGameCenter()).status,'opened');assert.deepEqual(calls,['auth','dashboard']);
 setGameCenterAdapter({status:async()=>{throw Error('offline');},authenticate:async()=>{throw Error();},openDashboard:async()=>{throw Error();}});
 assert.equal((await openGameCenter()).status,'unavailable');setGameCenterAdapter(null);
});
import {linkGameCenterAccount,takeGameCenterAdopt,gameCenterBoundUser,setGameCenterBusy,releaseGameCenterRefresh,gameCenterSettled,GAME_CENTER_ADOPT_KEY,type GameCenterAdapter,type GameCenterLinkDeps} from '../lib/platform/game-center.ts';
const proof={publicKeyUrl:'https://static.gc.apple.com/public-key/gc-prod-12.cer',signature:'AAAA',salt:'AAAA',timestamp:'1800000000000',teamPlayerID:'T:_abc123def456',gamePlayerID:'A:_zzz987654',bundleId:'com.kelimeteneffusu.game'};
function harness(reply:()=>Response|Promise<Response>,opts:{signed?:boolean;erased?:boolean}={}){
 const log:string[]=[];
 const adapter:GameCenterAdapter={status:async()=>({configured:true,authenticated:opts.signed??true,status:'x'}),authenticate:async()=>({configured:true,authenticated:true,status:'authenticated'}),openDashboard:async()=>({configured:true,authenticated:true,status:'opened'}),identityProof:async()=>{log.push('proof');return proof;}};
 const deps:GameCenterLinkDeps={post:async body=>{log.push('post:'+JSON.parse(body).teamPlayerID);return reply();},erased:()=>!!opts.erased,markAdopt:id=>log.push('adopt:'+id),refresh:()=>log.push('refresh')};
 setGameCenterAdapter(adapter,deps);return log;
}
it('links silently, refreshes only when the server switched the player, and adopts device progress only when told',async()=>{
 let log=harness(()=>Response.json({userId:'g1',changed:false,adoptDevice:false,bound:true}));
 assert.equal(await linkGameCenterAccount(),'linked');assert.deepEqual(log,['proof','post:T:_abc123def456']);
 assert.equal(await linkGameCenterAccount(),'linked');assert.equal(log.length,2,'linked once per launch');
 log=harness(()=>Response.json({userId:'g2',changed:true,adoptDevice:true}));
 assert.equal(await linkGameCenterAccount(),'linked');assert.deepEqual(log.slice(2),['adopt:g2','refresh']);
 log=harness(()=>Response.json({userId:'g3',changed:true,adoptDevice:false}));
 await linkGameCenterAccount();assert.deepEqual(log.slice(2),['refresh']);
 setGameCenterAdapter(null);
});
it('never links when signed out, erased, offline or answered with garbage, and retries later',async()=>{
 let log=harness(()=>Response.json({userId:'g'}),{signed:false});assert.equal(await linkGameCenterAccount(),'skipped');assert.deepEqual(log,[]);
 log=harness(()=>Response.json({userId:'g'}),{erased:true});assert.equal(await linkGameCenterAccount(),'skipped');assert.deepEqual(log,[]);
 log=harness(()=>{throw new Error('offline');});assert.equal(await linkGameCenterAccount(),'failed');
 log=harness(()=>Response.json({error:'x'},{status:400}));assert.equal(await linkGameCenterAccount(),'failed');assert.ok(!log.includes('refresh'));
 log=harness(()=>Response.json({userId:5,changed:true}));assert.equal(await linkGameCenterAccount(),'failed');assert.ok(!log.includes('refresh'));
 assert.equal(await linkGameCenterAccount(),'failed','a failure is retried, not cached');
 setGameCenterAdapter(null);
});
it('concurrent link requests share one proof',async()=>{
 const log=harness(()=>Response.json({userId:'g',changed:false}));
 await Promise.all([linkGameCenterAccount(),linkGameCenterAccount(),linkGameCenterAccount()]);
 assert.equal(log.filter(x=>x==='proof').length,1);setGameCenterAdapter(null);
});
it('the adopt note is consumed once and only matches the named player',()=>{
 const store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,removeItem:(k:string)=>{store.delete(k);}};
 store.set(GAME_CENTER_ADOPT_KEY,'p1');assert.equal(takeGameCenterAdopt('p2',()=>storage),false);assert.equal(store.size,0);
 store.set(GAME_CENTER_ADOPT_KEY,'p1');assert.equal(takeGameCenterAdopt('p1',()=>storage),true);assert.equal(takeGameCenterAdopt('p1',()=>storage),false);
 assert.equal(takeGameCenterAdopt('p1',()=>{throw new ReferenceError('sessionStorage is not defined');}),false,'missing storage never breaks the account switch');
});

it('an account switch waits while a level is open and runs once play ends',async()=>{
 let open=true;const log=harness(()=>Response.json({userId:'g9',changed:true,adoptDevice:false,bound:true}));
 setGameCenterBusy(()=>open);
 assert.equal(await linkGameCenterAccount(),'linked');assert.ok(!log.includes('refresh'),'no switch mid-level');
 open=false;releaseGameCenterRefresh();assert.deepEqual(log.filter(x=>x==='refresh'),['refresh']);
 releaseGameCenterRefresh();assert.deepEqual(log.filter(x=>x==='refresh'),['refresh'],'held refresh runs once');
 assert.equal(gameCenterBoundUser(),'g9');
 setGameCenterBusy(()=>false);setGameCenterAdapter(null);
});
it('a device the server keeps as it is (e-mail account, older shared profile) is left alone for this launch',async()=>{
 const log=harness(()=>Response.json({userId:'other',changed:false,adoptDevice:false,bound:false}));
 assert.equal(await linkGameCenterAccount(),'skipped');assert.equal(gameCenterBoundUser(),null);
 assert.equal(await linkGameCenterAccount(),'linked','not retried on every resume');assert.equal(log.filter(x=>x.startsWith('post')).length,1);
 const none=harness(()=>Response.json({userId:null,changed:false,adoptDevice:false,bound:false}));
 assert.equal(await linkGameCenterAccount(),'skipped');assert.ok(!none.includes('refresh'));
 setGameCenterAdapter(null);
});
it('a guest-creating action waits for an in-flight link, but never longer than its limit',async()=>{
 let answer:(r:Response)=>void=()=>{};harness(()=>new Promise<Response>(resolve=>{answer=resolve;}));
 const link=linkGameCenterAccount();let settled=false;const wait=gameCenterSettled(1000).then(()=>{settled=true;});
 await new Promise(r=>setTimeout(r,20));assert.equal(settled,false,'still waiting for the link');
 answer(Response.json({userId:'g5',changed:false,adoptDevice:false,bound:true}));await link;await wait;assert.equal(settled,true);
 const started=Date.now();harness(()=>new Promise<Response>(()=>{}));void linkGameCenterAccount();await gameCenterSettled(50);assert.ok(Date.now()-started<500,'bounded wait');
 setGameCenterAdapter(null);await gameCenterSettled(10);
});
