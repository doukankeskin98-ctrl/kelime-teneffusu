import {env} from 'cloudflare:workers';
import {authJson,boundedJson,requireSameOrigin} from '@/lib/auth/server';
import {digest,rateLimit} from '@/lib/game/security';
import {istanbulDay} from '@/lib/game/engine';
import {validMetric} from '@/lib/game/metric-validation';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{
 requireSameOrigin(request);if(!env.DB)return authJson({},503);
 const ip=request.headers.get('cf-connecting-ip')??'shared';await rateLimit(env.DB,'metrics:'+await digest(ip),300);
 const data=await boundedJson(request,300);if(!validMetric(data['event'],data['bucket']))return authJson({},400);
 await env.DB.prepare('INSERT INTO metrics(day,event,bucket,count) VALUES(?,?,?,1) ON CONFLICT(day,event,bucket) DO UPDATE SET count=count+1').bind(istanbulDay(),data['event'],data['bucket']).run();return authJson({ok:true});
 }catch{return authJson({},400);}}
