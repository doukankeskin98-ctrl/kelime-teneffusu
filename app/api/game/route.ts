import {renewGuest} from '@/lib/auth/guest';
import {safetyFailure} from '@/lib/game/player-safety';
import { env } from 'cloudflare:workers';
import {accountStore,boundedJson,currentPrincipal,gameMember} from '@/lib/auth/server';
import {rateLimit} from '@/lib/game/security';
import {IdentityError} from '@/lib/auth/verify';
import {arenaLanguage} from '@/lib/game/arena-languages';
import { GameService, GameError } from '@/lib/game/server';
import {LeagueService} from '@/lib/game/league';
import {recordOperationalFault} from '@/lib/studio/health';
export const dynamic='force-dynamic';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function service(){if(!env.DB)throw new GameError('Oyun sunucusu hazırlanıyor. Birazdan yeniden dene.',503);return new GameService(env.DB);}
export async function GET(request:Request){try{
 const url=new URL(request.url),action=url.searchParams.get('action');
 const game=await service();if(action==='rankings')return json(await game.rankings());
 if(action==='dailyState'){
  const member=await gameMember(request);if(!member)throw new GameError('Devam etmek için giriş yap.',401);
  if(url.searchParams.get('expectedOwnerId')!==member.userId)return json({error:'Günlük oyunun hesabı değişti.',code:'DAILY_OWNER_CHANGED'},409);
  await rateLimit(env.DB!,'game:'+member.userId,180);
  return json(await game.dailyState(member.userId,url.searchParams.get('id')??''));
 }
 const principal=await currentPrincipal(request);
 if(principal&&!principal.verified)return json({authenticated:false,needsVerification:true});
 if(principal&&!await accountStore().find(principal))return json({authenticated:false,needsUsername:true});
 const member=await gameMember(request);if(!member)return json({authenticated:false});
 if(action==='league'){await rateLimit(env.DB!,'game:'+member.userId,180);const [league,waiting]=await Promise.all([new LeagueService(env.DB!).view(member.userId),game.waitingPlayers(arenaLanguage(url.searchParams.get('language')))]);return json({...league,waiting});}
 if(action==='room'){
  const id=url.searchParams.get('id'),after=url.searchParams.get('after');
  if(id&&after!==null&&/^(0|[1-9]\d{0,14})$/.test(after))return json(await game.poll(member.userId,id,Number(after)));
  return json(await game.state(member.userId,id??undefined));
 }
 const response=json({authenticated:true,nativeSession:!!request.headers.get('oai-authenticated-user-id'),kind:member.kind,username:member.username,email:member.email,profile:await game.profile(member.userId),stats:await game.stats(member.userId),rating:await game.rating(member.userId)});if(member.kind==='guest'){const cookie=await renewGuest(env.DB!,request,member.userId);if(cookie)response.headers.set('Set-Cookie',cookie);}return response;
}catch(e){return failure(e);}}
export async function POST(request:Request){try{
 const origin=request.headers.get('origin');if(origin!==new URL(request.url).origin)throw new GameError('İstek kaynağı doğrulanamadı.',403);
 const user=await gameMember(request);if(!user)throw new GameError('Devam etmek için giriş yap.',401);
 const data=await boundedJson(request,4096),game=await service(),id=typeof data['id']==='string'?data['id']:'';
 if((data['action']==='daily'||data['action']==='dailyClaim'||data['action']==='dailyHint')&&Object.hasOwn(data,'expectedOwnerId')&&data['expectedOwnerId']!==user.userId)return json({error:'Günlük oyunun hesabı değişti.',code:'DAILY_OWNER_CHANGED'},409);
 if(['enter','ready','start','claim','leave','next','rematch','react'].includes(String(data['action']))&&Object.hasOwn(data,'expectedOwnerId')&&data['expectedOwnerId']!==user.userId)return json({error:'Arena hesabın değişti. Güncel profilini kontrol et.',code:'ARENA_OWNER_CHANGED'},409);
 if(data['action']==='rename'&&Object.hasOwn(data,'expectedOwnerId')&&data['expectedOwnerId']!==user.userId)return json({error:'Oyuncu hesabı değişti. Güncel profilini kontrol et.',code:'PROFILE_OWNER_CHANGED'},409);
 await rateLimit(env.DB!,'game:'+user.userId,180);
 switch(data['action']){
  case 'rename':return json(await game.rename(user.userId,data['name']));
  case 'enter':if(data['roundPolicy']!==undefined&&!['words','mixed'].includes(String(data['roundPolicy'])))throw new GameError('Tur tercihi geçersiz.');if(data['boardMode']!==undefined&&!['shared','separate'].includes(String(data['boardMode'])))throw new GameError('Tahta tercihi geçersiz.');return json(await game.enter(user.userId,data['kind']==='friend'?'friend':'quick',typeof data['code']==='string'?data['code']:undefined,data['mode']==='group',data['roundPolicy']==='mixed'?'mixed':'words',data['boardMode']==='separate'?'separate':'shared',arenaLanguage(data['language'])));
  case 'ready':return json(await game.ready(user.userId,id,data['round'],data['board']==='shared'));
  case 'start':return json(await game.start(user.userId,id,data['round']));
  case 'next':return json(await game.nextGame(user.userId,id,data['round']));
  case 'claim':return json(await game.claim(user.userId,id,data['a'],data['b'],data['round']));
  case 'react':return json(await game.react(user.userId,id,data['kind'],data['round']));
  case 'leave':return json(await game.leave(user.userId,id,data['round'],data['waitingOnly']===true));
  case 'rematch':return json(await game.rematch(user.userId,id,data['round']));
  case 'daily':return json(await game.daily(user.userId));
  case 'dailyClaim':return json(await game.dailyClaim(user.userId,id,data['a'],data['b']));
  case 'dailyHint':return json(await game.dailyClaim(user.userId,id,null,null,true,data['requestId'],data['targetId']));
  default:throw new GameError('Bilinmeyen işlem.');
 }
}catch(e){return failure(e);}}
async function failure(e:unknown){const message=safetyFailure(e);if(message)return json({error:message},409);if(e instanceof GameError||e instanceof IdentityError){if(e.status>=500)await recordOperationalFault(env.DB,'game');return json({error:e.message,...(e instanceof GameError&&e.code?{code:e.code}:{})},e.status);}if(e instanceof SyntaxError)return json({error:'İstek okunamadı.'},400);await recordOperationalFault(env.DB,'game');return json({error:'Bağlantı kurulamadı. Tekrar dene.'},503);}
