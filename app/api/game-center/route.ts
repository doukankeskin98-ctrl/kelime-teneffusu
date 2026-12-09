import {env} from 'cloudflare:workers';
import {authJson,boundedJson,gameMember,requireSameOrigin} from '@/lib/auth/server';
import {sessionCookie} from '@/lib/auth/guest';
import {readProof,verifyGameCenterProof,GameCenterProofError} from '@/lib/auth/game-center';
import {linkGameCenter} from '@/lib/auth/game-center-link';
import {GAME_CENTER_BUNDLE_IDS} from '@/lib/platform/app-identity';
import {IdentityError} from '@/lib/auth/verify';
import {digest,rateLimit} from '@/lib/game/security';
import {GameError} from '@/lib/game/server';
import {recordOperationalFault} from '@/lib/studio/health';
export const dynamic='force-dynamic';

/** Verifies an Apple-signed Game Center identity and binds it to our own player id. */
export async function POST(request:Request){try{
 requireSameOrigin(request);if(!env.DB)throw new GameError('Bağlantı kurulamadı.',503);
 const ip=request.headers.get('cf-connecting-ip')??request.headers.get('x-real-ip');
 // One link per app launch; a whole classroom behind one school IP must still fit.
 await rateLimit(env.DB,'game-center:'+(ip?await digest(ip):'shared'),ip?120:600,Date.now(),600000);
 const proof=readProof(await boundedJson(request,4096));
 const player=await verifyGameCenterProof(proof,{bundleIds:GAME_CENTER_BUNDLE_IDS});
 let current:Awaited<ReturnType<typeof gameMember>>=null;
 try{current=await gameMember(request);}catch(e){if(!(e instanceof IdentityError))throw e;/* Deleted or expired session: start clean. */}
 const result=await linkGameCenter(env.DB,player,current&&{userId:current.userId,kind:current.kind},Date.now());
 const response=authJson({userId:result.userId,changed:result.changed,adoptDevice:result.adoptDevice,bound:result.bound});
 if(result.token)response.headers.set('Set-Cookie',sessionCookie(result.token));
 return response;
}catch(e){
 if(e instanceof GameCenterProofError)return authJson({error:e.message,code:'GAME_CENTER_PROOF'},400);
 if(e instanceof GameError||e instanceof IdentityError)return authJson({error:e.message},e.status);
 await recordOperationalFault(env.DB,'account');
 return authJson({error:'Game Center bağlantısı şu an kurulamadı. Oyuna devam edebilirsin.'},503);
}}
