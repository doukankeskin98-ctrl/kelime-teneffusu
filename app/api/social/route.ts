import {challengeCatalogue,challengeReach} from '@/lib/game/challenge-content';
import {arenaLanguage} from '@/lib/game/arena-languages';
import {safetyFailure} from '@/lib/game/player-safety';
import {env} from 'cloudflare:workers';
import {authJson,boundedJson,gameMember,requireSameOrigin} from '@/lib/auth/server';
import {IdentityError} from '@/lib/auth/verify';
import {GameError,GameService} from '@/lib/game/server';
import {SocialService} from '@/lib/game/social';
import {rateLimit} from '@/lib/game/security';
import {recordOperationalFault} from '@/lib/studio/health';
export const dynamic='force-dynamic';
function service(){if(!env.DB)throw new GameError('Oyun bağlantısı kurulamadı.',503);return new SocialService(env.DB);}
export async function GET(request:Request){try{
 const url=new URL(request.url),game=service(),code=url.searchParams.get('code')?.toUpperCase()??'',action=url.searchParams.get('action');
 if(action==='catalogue')return authJson({chapters:await challengeCatalogue(env.DB!,Date.now(),url.searchParams.get('frame')==='1',challengeReach(url.searchParams.get('lastWorld')),arenaLanguage(url.searchParams.get('language')))});
 if(action==='preview')return authJson(await game.preview(code));
 if(action==='invitation'){const {nickname}=await game.invitation(code);return authJson({nickname});}
 const member=await gameMember(request);if(!member)throw new GameError('Bir oyuncu profiliyle devam et.',401);
 if(action==='challenge')return authJson(await game.state(member.userId,code));
 return authJson(await game.overview(member.userId));
 }catch(e){return failure(e);}}
export async function POST(request:Request){try{
 requireSameOrigin(request);const game=service(),member=await gameMember(request);if(!member)throw new GameError('Bir oyuncu profiliyle devam et.',401);
 await rateLimit(env.DB!,'social:'+member.userId,100);
 const data=await boundedJson(request,4096),code=typeof data['code']==='string'?data['code'].toUpperCase():'';
 if(['create','start','invite','accept'].includes(String(data['action']))&&!(await new GameService(env.DB!).profile(member.userId)).nickname.trim())throw new GameError('Arkadaşlarınla oynamak için oyuncu adını seç.',409,'PLAYER_NAME_REQUIRED');
 switch(data['action']){
  case 'create':return authJson(await game.create(member.userId,data['chapterId']??data['themeId'],arenaLanguage(data['language'])));
  case 'start':return authJson(await game.start(member.userId,code));
  case 'claim':return authJson(await game.claim(member.userId,code,data['a'],data['b']));
  case 'invite':return authJson(await game.invite(member.userId));
  case 'accept':return authJson(await game.accept(member.userId,code));
  case 'remove':return authJson(await game.remove(member.userId,typeof data['friendId']==='string'?data['friendId']:''));
  default:throw new GameError('Bu işlem bulunamadı.');
 }
 }catch(e){return failure(e);}}
async function failure(e:unknown){const message=safetyFailure(e);if(message)return authJson({error:message},409);const known=e instanceof GameError||e instanceof IdentityError,status=known?e.status:503;if(status>=500)await recordOperationalFault(env.DB,'social');return authJson({error:known?e.message:'Bağlantı kurulamadı. Tekrar dene.'},status);}
