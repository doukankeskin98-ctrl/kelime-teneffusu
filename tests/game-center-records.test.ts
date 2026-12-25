import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describe,it} from 'node:test';
import {gameCenterRecords,MEDAL_POINTS,medalRecordId,SCOREBOARDS,type CenterRecords} from '../lib/game/game-center-records.ts';
import {MEDALS} from '../lib/game/medals.ts';
import {emptyProgress} from '../lib/game/progress.ts';
import {linkGameCenterAccount,onGameCenterLinked,reportToGameCenter,setGameCenterAdapter} from '../lib/platform/game-center.ts';

const proof={publicKeyUrl:'https://static.gc.apple.com/public-key/gc-prod-12.cer',signature:'AAAA',salt:'AAAA',timestamp:'1800000000000',teamPlayerID:'T:_abc123def456',bundleId:'com.kelimeteneffusu.game'};
type Sent=CenterRecords&{banner:boolean};
async function linkedAs(userId:string|null,report?:(options:Sent)=>Promise<unknown>){
 const sent:Sent[]=[],on={configured:true,authenticated:true,status:'authenticated'};
 setGameCenterAdapter({status:async()=>on,authenticate:async()=>on,openDashboard:async()=>on,identityProof:async()=>proof,report:report??(async o=>{sent.push(o);})},
  {post:async()=>Response.json(userId?{userId,changed:false,bound:true}:{userId:'x',changed:false,bound:false}),erased:()=>false,markAdopt:()=>{},refresh:()=>{}});
 let told=0;const stop=onGameCenterLinked(()=>told++);await linkGameCenterAccount();stop();return {sent,told};
}
const records=(percent:number,stars=10):CenterRecords=>({medals:[{id:'kt.medal.kasif.1',percent}],scores:[{id:'kt.board.yildiz',value:stars}]});

describe('medals and records in Apple\'s words',()=>{
 it('keep within Apple\'s limits and stay unique',()=>{
  const ids=MEDALS.flatMap(m=>[1,2,3].map(t=>medalRecordId(m.id,t as 1|2|3)));
  assert.equal(new Set(ids).size,18);for(const id of [...ids,...SCOREBOARDS.map(b=>b.id)])assert.match(id,/^[a-z0-9.]{3,100}$/);
  assert(MEDALS.length*MEDAL_POINTS.reduce((a,b)=>a+b,0)<=1000);assert(MEDAL_POINTS.every(p=>p<=100));
 });
 it('come from the save itself: nothing for a new player, half a medal for half the way',()=>{
  assert.deepEqual(gameCenterRecords(emptyProgress(),0),{medals:[],scores:[]});
  const weekly={...emptyProgress(),weekly:{earned:['2026-W50','2026-W51']}} as unknown as ReturnType<typeof emptyProgress>;
  const {medals,scores}=gameCenterRecords(weekly,740);
  assert.deepEqual(medals.filter(m=>m.id.startsWith('kt.medal.hafta')),[{id:'kt.medal.hafta.1',percent:100},{id:'kt.medal.hafta.2',percent:40},{id:'kt.medal.hafta.3',percent:10}]);
  assert.deepEqual(scores,[{id:'kt.board.tur',value:740}]);
 });
});
describe('reporting to Game Center',()=>{
 it('sends what changed, once, and saves the banner for a medal won just now',async()=>{
  const {sent,told}=await linkedAs('ben');assert.equal(told,1);
  assert.equal(await reportToGameCenter('ben',records(100)),true);assert.equal(sent[0]!.banner,false,'old medals arrive quietly');
  assert.equal(await reportToGameCenter('ben',records(100)),false);assert.equal(await reportToGameCenter('ben',records(80,9)),false,'an older copy never lowers a record');
  assert.equal(await reportToGameCenter('ben',{medals:[...records(100).medals,{id:'kt.medal.kasif.2',percent:100}],scores:[]}),true);
  assert.deepEqual(sent[1],{medals:[{id:'kt.medal.kasif.2',percent:100}],scores:[],banner:true});setGameCenterAdapter(null);
 });
 it('never gives one player\'s medals to another account on the same phone',async()=>{
  let {sent}=await linkedAs('ben');assert.equal(await reportToGameCenter('kardeşim',records(100)),false);assert.equal(await reportToGameCenter(undefined,records(100)),false);assert.equal(sent.length,0);
  ({sent}=await linkedAs(null));assert.equal(await reportToGameCenter('x',records(100)),false);assert.equal(sent.length,0);setGameCenterAdapter(null);
 });
 it('tries again after Apple refuses',async()=>{
  let refuse=true,count=0;await linkedAs('ben',async()=>{count++;if(refuse)throw Error('offline');});
  assert.equal(await reportToGameCenter('ben',records(100)),false);refuse=false;assert.equal(await reportToGameCenter('ben',records(100)),true);assert.equal(count,2);setGameCenterAdapter(null);
 });
 it('answers a tap in seconds and keeps the sign-in sheet Apple hands over once',()=>{
  const swift=readFileSync(new URL('../ios/App/App/GameCenterPlugin.swift',import.meta.url),'utf8');
  assert(swift.includes('interactive ? 8 : 60'));assert(swift.includes('guard pending != nil, asked else { signInSheet = controller;'));assert(swift.includes('if interactive, let sheet = self.signInSheet'));
 });
 it('uses the prefixes the phone accepts',()=>{
  const swift=readFileSync(new URL('../ios/App/App/GameCenterPlugin.swift',import.meta.url),'utf8');
  assert(swift.includes('hasPrefix("kt.medal.")')&&medalRecordId('kasif',1).startsWith('kt.medal.'));assert(swift.includes('hasPrefix("kt.board.")')&&SCOREBOARDS.every(b=>b.id.startsWith('kt.board.')));
 });
});
