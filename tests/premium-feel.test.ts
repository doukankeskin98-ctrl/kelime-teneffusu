import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {describe,it} from 'node:test';
import {fingerWordPlace,inkGloss} from '../lib/game/finger-word.ts';
import {AIR_PATHS,MAX_AIR_PIECES,airPieces,airPose,worldAir} from '../lib/game/world-air.ts';
import {EXPEDITIONS,expeditionTheme} from '../lib/game/discovery.ts';
import {sceneFocus,sceneForRoute} from '../lib/game/scene.ts';
import {stickerImage,stickerSlug} from '../lib/game/stickers.ts';
import {NOTED_WORLDS,stickerNote} from '../lib/game/sticker-notes.ts';
import {earnedMask,firstSeen,freshPieces,parseSeen} from '../lib/game/album-seen.ts';
import type {Cell} from '../lib/game/engine.ts';

describe('bubble over the drawing finger',()=>{
 const columns=9,rows=9,cell=[41,46] as const,board=columns*cell[0];
 it('stays on the board and, going up, never covers a letter still to come on the ray',()=>{
  let up=0;
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++)for(const dr of [-1,0,1])for(const dc of [-1,0,1])for(let n=2;n<=9;n++){
   if(!dr&&!dc)continue;
   const end:Cell=[r+dr*(n-1),c+dc*(n-1)];if(end[0]<0||end[1]<0||end[0]>=rows||end[1]>=columns)continue;
   const place=fingerWordPlace({letters:n,start:[r,c],end,tip:[end[0]+.5,end[1]+.5],cell,columns,over:64});
   assert(place.x>=0&&place.x+place.width<=board+.5,`tahta dışı: ${[r,c]} ${end}`);assert(place.y>=-64);
   if(dr>=0)continue;
   up++;
   for(let k=1;;k++){
    const next:Cell=[end[0]+dr*k,end[1]+dc*k];if(next[0]<0||next[1]<0||next[1]>=columns)break;
    const x=(next[1]+.5)*cell[0],y=(next[0]+.5)*cell[1];
    const hidden=x+9>place.x&&x-9<place.x+place.width&&y+9>place.y&&y-9<place.y+place.height;
    assert(!hidden,`sıradaki harfi örtüyor: ${[r,c]} → ${end}, ${n} harf, ${next}`);
   }
  }
  assert(up>100);
 });
 it('floats above the fingertip in every other direction',()=>{
  const place=fingerWordPlace({letters:4,start:[4,1],end:[4,4],tip:[4.5,4.5],cell,columns});
  assert(place.y+place.height<4.5*46-20);assert(Math.abs(place.x+place.width/2-4.5*41)<1);
 });
 it('keeps the light on the upper edge of a bar',()=>{
  for(const [a,b] of [[[.5,.5],[.5,4.5]],[[.5,4.5],[.5,.5]],[[.5,.5],[4.5,4.5]],[[4.5,.5],[.5,4.5]]] as const){const g=inkGloss(a,b);assert(g.y1<a[0]&&g.y2<b[0]);}
  const v=inkGloss([.5,.5],[3.5,.5]);assert(v.x1<.5);
 });
});
describe('air of each world',()=>{
 it('every world has its own particles, crop and a scene behind them',()=>{
  const shapes=new Set<string>();
  for(const world of EXPEDITIONS){const scene=sceneForRoute(world.id,expeditionTheme(world)),air=worldAir(scene);shapes.add(air.shape);assert(AIR_PATHS[air.shape]);assert(air.colors.length>=2);assert(existsSync(`public/art/scenes/${scene}-v1.webp`));assert(sceneFocus(scene)>=0&&sceneFocus(scene)<=100);}
  assert(shapes.size>=10,'dünyalar birbirinden ayrılıyor: '+shapes.size);
 });
 it('is bounded, repeatable, always finite and always ends',()=>{
  const cells=[[40,300],[90,300],[140,300]] as const;
  for(const scene of ['alps','coral','sahara','amsterdam','london','cappadocia'] as const){
   const air=worldAir(scene),job={cells,cell:44,air,count:99,seed:'k'},pieces=airPieces(job);
   assert.equal(pieces.length,MAX_AIR_PIECES);assert.deepEqual(pieces,airPieces(job));
   for(const piece of pieces){for(let ms=0;ms<1800;ms+=60){const pose=airPose(piece,air,ms,44);if(pose)for(const n of Object.values(pose))assert(Number.isFinite(n));}assert.equal(airPose(piece,air,1800,44),null);}
  }
  assert.deepEqual(airPieces({cells:[],cell:44,air:worldAir('alps'),count:9,seed:'k'}),[]);assert.deepEqual(airPieces({cells,cell:0,air:worldAir('alps'),count:9,seed:'k'}),[]);
 });
});
describe('album stickers',()=>{
 it('every one of the pieces has its own painted sticker on disk, and one name is one picture',()=>{
  const names=new Map<string,string>();
  for(const world of EXPEDITIONS)world.pieces.forEach((piece,i)=>{
   const file=stickerImage(world.id,i)!;assert(existsSync('public'+file),`${world.id}: ${piece} → ${file}`);
   const slug=stickerSlug(piece);assert.match(slug,/^[a-z0-9]+(-[a-z0-9]+)*$/,piece);assert.equal(names.get(slug)??piece,piece);names.set(slug,piece);
  });
  assert.equal(stickerSlug('Işıklı İğne Şöleni'),'isikli-igne-soleni');assert.equal(stickerImage('uzay',9),null);assert.equal(stickerImage('yok',0),null);
 });
 it('every sticker of every world has its own short, true note',()=>{
  const real=EXPEDITIONS.map(w=>w.id),all=real.flatMap(id=>[0,1,2,3,4,5].map(i=>stickerNote(id,i)));assert.deepEqual([...NOTED_WORLDS].sort(),[...real].sort());assert.equal(new Set(all).size,all.length);
  for(const id of real)for(let i=0;i<6;i++){const note=stickerNote(id,i)!;assert(note.length>=20&&note.length<=92,`${id} ${i}: ${note.length}`);assert.match(note,/[.]$/);assert.doesNotMatch(note,/['"]/);}
  assert.equal(stickerNote('yok',0),null);assert.equal(stickerNote(real[0]!,6),null);
 });
 it('marks only stickers earned since the album was last opened, and never a wall of old ones',()=>{
  const earned=[true,true,false,true,false,false];assert.equal(earnedMask(earned),11);
  const start=firstSeen([{id:'a',earned},{id:'b',earned:[false,false,false,false,false,false]}]);assert.deepEqual(start,{a:11});
  assert.deepEqual(freshPieces(start,'a',[true,true,true,true,false,false]),[false,false,true,false,false,false]);
  assert.deepEqual(freshPieces(start,'b',[true,false,false,false,false,false]),[true,false,false,false,false,false]);
  assert.deepEqual(freshPieces(null,'a',earned),earned.map(()=>false));
  for(const bad of ['','{','[]','3','null'])assert.equal(parseSeen(bad),null);assert.deepEqual(parseSeen('{"a":3,"b":-1,"c":99,"d":"x"}'),{a:3});
 });
});
