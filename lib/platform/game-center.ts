import type {CenterRecords} from '@/lib/game/game-center-records';
export interface GameCenterState {configured:boolean;authenticated:boolean;status:string}
export interface GameCenterProofPayload {publicKeyUrl:string;signature:string;salt:string;timestamp:string;teamPlayerID:string;gamePlayerID?:string;bundleId:string}
export interface GameCenterAdapter {status:()=>Promise<GameCenterState>;authenticate:(options?:{interactive:boolean})=>Promise<GameCenterState>;openDashboard:()=>Promise<GameCenterState>;identityProof?:()=>Promise<GameCenterProofPayload>;report?:(options:CenterRecords&{/** One medal just won on this phone: Apple may show its own banner. */banner:boolean})=>Promise<unknown>}
export interface GameCenterLinkDeps {
 post:(body:string)=>Promise<Response>;
 /** True while the player has asked for their data to be erased: never recreate a profile then. */
 erased:()=>boolean;
 /** Session-scoped note telling the account switch to merge this device's progress into the player. */
 markAdopt:(userId:string)=>void;
 /** Asks the game to reload the account after the server switched the session cookie. */
 refresh:()=>void;
}
export const GAME_CENTER_ADOPT_KEY='kt-game-center-adopt';
const unavailable:GameCenterState={configured:false,authenticated:false,status:'notConfigured'};
let adapter:GameCenterAdapter|null=null,linking:Promise<'linked'|'skipped'|'failed'>|null=null,linked=false,linkDeps:GameCenterLinkDeps|null=null;
let sentRecords:Map<string,number>|null=null;const linkedListeners=new Set<()=>void>();
let boundUser:string|null=null,busy:()=>boolean=()=>false,heldRefresh:(()=>void)|null=null;
/** Native-only installation. Apple's signed identity goes only to our own server, which keeps
 * a team-scoped lookup key; it is never shown to other players or sent to Arena. */
export function setGameCenterAdapter(next:GameCenterAdapter|null,deps:GameCenterLinkDeps|null=null){adapter=next;linkDeps=deps;linked=false;linking=null;boundUser=null;heldRefresh=null;sentRecords=null;}
/** Player id this device's Game Center account is bound to, once the server confirmed it this launch. */
export function gameCenterBoundUser(){return boundUser;}
/** While a level is open, an account switch waits; the game calls releaseGameCenterRefresh when play ends. */
export function setGameCenterBusy(check:()=>boolean){busy=check;}
export function releaseGameCenterRefresh(){const run=heldRefresh;heldRefresh=null;run?.();}
/** Lets a guest-creating action wait briefly for the launch link, so two sessions are never minted at once. */
export async function gameCenterSettled(timeoutMs=4000){const pending=linking;if(!pending)return;await Promise.race([pending.catch(()=>undefined),new Promise(resolve=>setTimeout(resolve,timeoutMs))]);}
export async function gameCenterStatus(){try{return await adapter?.status()??unavailable;}catch{return unavailable;}}
export async function openGameCenter(){
 if(!adapter)return unavailable;
 try{
  const state=await adapter.status();if(!state.configured)return state;
  if(!state.authenticated){const next=await adapter.authenticate({interactive:true});if(next.authenticated)void linkGameCenterAccount();return next;}
  return await adapter.openDashboard();
 }
 catch{return {...unavailable,status:'unavailable'};}
}
/** Silent sign-in: verified Game Center player ↔ our player. Offline or failing → play continues locally. */
export function linkGameCenterAccount():Promise<'linked'|'skipped'|'failed'>{
 if(linked)return Promise.resolve('linked');
 return linking??=(async()=>{
  const current=adapter,deps=linkDeps;
  try{
   if(!current?.identityProof||!deps||deps.erased())return 'skipped';
   const state=await current.status();if(!state.configured||!state.authenticated)return 'skipped';
   const proof=await current.identityProof();
   const response=await deps.post(JSON.stringify(proof));
   if(!response.ok)return 'failed';
   const result=await response.json() as {userId?:unknown;changed?:unknown;adoptDevice?:unknown;bound?:unknown};
   if(adapter!==current)return 'skipped';
   // The server kept this device as it is (an e-mail account, or someone else's older profile): nothing to do this launch.
   if(result.changed===false&&result.bound!==true){linked=true;boundUser=null;return 'skipped';}
   if(typeof result.userId!=='string'||!result.userId)return 'failed';
   linked=true;boundUser=result.userId;for(const tell of linkedListeners)tell();
   if(result.changed===true){
    if(result.adoptDevice===true)deps.markAdopt(result.userId);
    if(busy())heldRefresh=deps.refresh;else deps.refresh();
   }
   return 'linked';
  }catch{return 'failed';}
  finally{linking=null;}
 })();
}
/** Reads and clears the adopt note; true only for the player the server named. */
export function takeGameCenterAdopt(userId:string,storage:()=>Pick<Storage,'getItem'|'removeItem'>=()=>sessionStorage){
 try{const store=storage(),value=store.getItem(GAME_CENTER_ADOPT_KEY);if(value===null)return false;store.removeItem(GAME_CENTER_ADOPT_KEY);return value===userId;}catch{return false;}
}
/** Tells the game that this device's Game Center account now has a player here. */
export function onGameCenterLinked(tell:()=>void){linkedListeners.add(tell);return ()=>{linkedListeners.delete(tell);};}
/** Medals and records go to Apple only for the player this Game Center account belongs to: on a shared phone
 * nobody collects someone else's medals. Sends what changed; anything Apple refuses is sent again next time. */
export async function reportToGameCenter(owner:string|undefined,records:CenterRecords):Promise<boolean>{
 const current=adapter;if(!current?.report||!owner||boundUser!==owner)return false;
 const known=sentRecords,fresh=(r:{id:string},value:number)=>value>(known?.get(r.id)??0);
 const medals=records.medals.filter(m=>fresh(m,m.percent)),scores=records.scores.filter(s=>fresh(s,s.value));
 if(!medals.length&&!scores.length)return false;
 try{
  const state=await current.status();if(!state.authenticated)return false;
  // The first report of a launch repeats old medals; only one struck since then deserves a banner.
  await current.report({medals,scores,banner:known!==null&&medals.filter(m=>m.percent===100).length===1});
  if(adapter!==current||boundUser!==owner)return false;
  sentRecords=new Map([...(known??[]),...medals.map(m=>[m.id,m.percent] as const),...scores.map(s=>[s.id,s.value] as const)]);return true;
 }catch{return false;}
}
