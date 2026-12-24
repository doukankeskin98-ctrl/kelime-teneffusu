import {env} from 'cloudflare:workers';
import {authJson,boundedJson,gameMember,requireSameOrigin} from '@/lib/auth/server';
import {IdentityError} from '@/lib/auth/verify';
import {arenaLanguage,type ArenaLanguage} from '@/lib/game/arena-languages';
import {LanguageSaves} from '@/lib/game/language-saves';
import {PROGRESS_REQUEST_MAX_BYTES} from '@/lib/game/progress-limits';
import {rateLimit} from '@/lib/game/security';
import {GameError} from '@/lib/game/server';
import {recordOperationalFault} from '@/lib/studio/health';
export const dynamic='force-dynamic';
async function context(request:Request){
 if(!env.DB)throw new GameError('İlerleme bağlantısı kurulamadı.',503);
 const member=await gameMember(request);if(!member)throw new GameError('Önce giriş yap.',401);
 return {store:new LanguageSaves(env.DB),userId:member.userId};
}
function wanted(value:unknown):ArenaLanguage{const language=arenaLanguage(value);if(!language)throw new GameError('Bilinmeyen işlem.',400);return language;}
export async function GET(request:Request){try{
 const {store,userId}=await context(request),query=new URL(request.url).searchParams;if(query.get('expectedOwnerId')!==userId)return ownerChanged();
 const language=wanted(query.get('language'));return authJson({language,...await store.read(userId,language)});
}catch(e){return failure(e);}}
export async function PUT(request:Request){try{
 requireSameOrigin(request);const {store,userId}=await context(request);await rateLimit(env.DB!,'progress:'+userId,30);
 const data=await boundedJson(request,PROGRESS_REQUEST_MAX_BYTES);if(data['expectedOwnerId']!==userId)return ownerChanged();
 const language=wanted(data['language']),result=await store.save(userId,language,data['progress'],data['revision']);
 // Only a refused write carries the save back: an accepted one is what the phone has just sent.
 return result.saved?authJson({language,revision:result.revision}):authJson({language,data:result.data,revision:result.revision,code:'PROGRESS_STALE'},409);
}catch(e){return failure(e);}}
async function failure(e:unknown){const known=e instanceof GameError||e instanceof IdentityError,status=known?e.status:503;if(status>=500)await recordOperationalFault(env.DB,'progress');return authJson({error:known?e.message:'İlerlemen şu an eşitlenemedi.'},status);}
function ownerChanged(){return authJson({error:'Hesap değişti. Bu oturumun bulut eşitlemesi durduruldu.',code:'PROGRESS_OWNER_CHANGED'},409);}
