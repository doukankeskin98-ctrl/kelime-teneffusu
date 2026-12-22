import {PROGRESS_REQUEST_MAX_BYTES} from '@/lib/game/progress-limits';
import {env} from 'cloudflare:workers';
import {gameMember,authJson,boundedJson,requireSameOrigin} from '@/lib/auth/server';
import {encodeProgress} from '@/lib/game/progress-codec';
import {CloudProgress,ProgressUpgradeRequired} from '@/lib/game/cloud';
import {LAST_WORLD,worldReach} from '@/lib/game/progress-catalogue';
import {GameError} from '@/lib/game/server';
import {IdentityError} from '@/lib/auth/verify';
import {rateLimit} from '@/lib/game/security';
import {recordOperationalFault} from '@/lib/studio/health';
export const dynamic='force-dynamic';
async function context(request:Request){if(!env.DB)throw new GameError('İlerleme bağlantısı kurulamadı.',503);const member=await gameMember(request);if(!member)throw new GameError('Önce giriş yap.',401);return {store:new CloudProgress(env.DB),userId:member.userId};}
export async function GET(request:Request){try{const {store,userId}=await context(request),query=new URL(request.url).searchParams;if(query.has('expectedOwnerId')&&query.get('expectedOwnerId')!==userId)return ownerChanged();const format=query.get('format')==='3'?3:2,result=await store.read(userId,format,query.get('catalogue')==='2'?2:1,worldReach(query.get('worlds')==='1',query.get('lastWorld')));return authJson({...result,capabilities:{progress:3,catalogue:2,worlds:1,lastWorld:LAST_WORLD},progress:JSON.parse(encodeProgress(result.progress,format))});}catch(e){return failure(e);}}
export async function PUT(request:Request){try{requireSameOrigin(request);const {store,userId}=await context(request);await rateLimit(env.DB!,'progress:'+userId,30);const data=await boundedJson(request,PROGRESS_REQUEST_MAX_BYTES);if('expectedOwnerId' in data&&data['expectedOwnerId']!==userId)return ownerChanged();const format=data['format']===3?3:2,result=await store.save(userId,data['progress'],format,data['catalogue']===2?2:1,worldReach(data['worlds']===1,data['lastWorld']));return authJson({...result,capabilities:{progress:3,catalogue:2,worlds:1,lastWorld:LAST_WORLD},progress:JSON.parse(encodeProgress(result.progress,format))});}catch(e){return failure(e);}}
async function failure(e:unknown){const known=e instanceof GameError||e instanceof IdentityError,status=known?e.status:503;if(status>=500)await recordOperationalFault(env.DB,'progress');return authJson({error:known?e.message:'İlerlemen şu an eşitlenemedi.',...(e instanceof ProgressUpgradeRequired?{code:'PROGRESS_UPGRADE_REQUIRED'}:{})},status);}

function ownerChanged(){return authJson({error:'Hesap değişti. Bu oturumun bulut eşitlemesi durduruldu.',code:'PROGRESS_OWNER_CHANGED'},409);}
