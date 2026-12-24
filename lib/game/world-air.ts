import type {SceneKind} from './scene.ts';
import {seededRandom,type Point} from './shatter.ts';
/** What moves in the air of each world: tulip petals in Amsterdam, bubbles over the reef, snow in
 * the Alps. The same shapes drift behind the home screen and fly up when a word is found.
 * Presentation only: no word, point, star or reward depends on it. */
export type AirShape='petal'|'leaf'|'maple'|'snow'|'star'|'bubble'|'confetti'|'spark'|'note'|'feather'|'drop'|'plane'|'balloon';
/** fall: down with a sway · rise: up with a wobble · float: hangs and twinkles. */
export type AirMotion='fall'|'rise'|'float';
export interface WorldAir {shape:AirShape;motion:AirMotion;colors:readonly string[]}
const flake=[0,60,120].map(deg=>{
 const a=deg*Math.PI/180,at=(x:number,y:number)=>`${(12+x*Math.cos(a)-y*Math.sin(a)).toFixed(2)} ${(12+x*Math.sin(a)+y*Math.cos(a)).toFixed(2)}`;
 const bar=(x0:number,y0:number,x1:number,y1:number)=>`M${at(x0,y0)}L${at(x1,y0)}L${at(x1,y1)}L${at(x0,y1)}Z`;
 return bar(-1.05,-11,1.05,11)+bar(-3.4,-7.6,3.4,-5.9)+bar(-3.4,5.9,3.4,7.6);
}).join('');
/** One path per shape in a 24×24 box, drawn by SVG at home and by Path2D over the board. */
export const AIR_PATHS:Record<AirShape,string>={
 petal:'M12 1.5C18.4 6.4 19.6 15 12 22.5 4.4 15 5.6 6.4 12 1.5Z',
 leaf:'M20.5 2.5C10 2.6 3.4 8 4 17.2L2.4 21l1.7.7L6 18.3C15.4 19.4 21 13 20.5 2.5Z',
 maple:'M12 1l2.2 4.6 3.4-1.4-.8 4.6 5-.4-3 3.6 3 2-5.4 1.8.6 3-4-1.2.2 5.4h-2.4l.2-5.4-4 1.2.6-3L2.2 14l3-2-3-3.6 5 .4-.8-4.6 3.4 1.4Z',
 snow:flake,
 star:'M12 1c1.2 6.6 4.2 9.8 11 11-6.8 1.2-9.8 4.4-11 11-1.2-6.6-4.2-9.8-11-11C7.8 10.8 10.8 7.6 12 1Z',
 bubble:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16ZM8.4 6.2A6.6 6.6 0 0 0 5.8 10l1.9.5a4.6 4.6 0 0 1 1.9-2.7Z',
 confetti:'M7 3h10v18H7Z',
 spark:'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z',
 note:'M9 3.4 20 1.2v14.4a3.5 3.1 0 1 1-2-2.8V6.4l-7 1.4v10.4a3.5 3.1 0 1 1-2-2.8Z',
 feather:'M21 2C10.4 2.4 4.6 8 4.4 16.6L2 22l1.7.7 2.2-4.5C15.4 17.6 20.8 12.4 21 2Zm-4.6 4.4L7.6 15.2l1-4.4Z',
 drop:'M12 2c4 6 7 9.4 7 13a7 7 0 0 1-14 0c0-3.6 3-7 7-13Z',
 plane:'M2 12.4 22 3l-5.6 18-4-6.6Zm10.4 2 6.4-8.2-8 7.4Z',
 balloon:'M12 1a8 8 0 0 0-8 8c0 4 3.4 6.6 5.6 9h4.8C16.6 15.6 20 13 20 9a8 8 0 0 0-8-8Zm-2.2 18.2h4.4V23H9.8Z',
};
const air=(shape:AirShape,motion:AirMotion,...colors:string[]):WorldAir=>({shape,motion,colors});
const SCENE_AIR:Record<SceneKind,WorldAir>={
 'kiyi-liman':air('feather','fall','#ffffff','#ffe3cf','#d3e8f2'),'kiyi-carsi':air('spark','float','#ffd98a','#ff9a5c','#fff1cf'),
 'kiyi-patika':air('leaf','fall','#7fbf6a','#b9dc84','#e9f2c4'),'kiyi-fener':air('spark','float','#ffd76a','#fff3c4','#a9c4ff'),
 'doga-bahce':air('petal','fall','#ffc4d6','#ffffff','#ffe27a'),'doga-dere':air('drop','fall','#cdeee2','#ffffff','#a9dccb'),
 'doga-kamp':air('spark','rise','#ffa04a','#ffd27a','#ff7a4a'),'doga-gozlem':air('star','float','#ffffff','#a9c8ff','#ffe9a0'),
 'renkler-bahce':air('leaf','fall','#e2553f','#f2b63f','#8fbf52'),'renkler-mutfak':air('bubble','rise','#ffffff','#fff0d2','#ffe0b0'),
 'renkler-atolye':air('confetti','fall','#f2738c','#5cb8c4','#f5c451','#8f7fe0'),'renkler-muzik':air('note','rise','#ffd166','#ff8f7a','#ffffff'),
 'kesif-zanaat':air('spark','rise','#ff9a3c','#ffd98a','#d9703a'),'kesif-kitap':air('feather','fall','#f7ead0','#e2cfa6','#ffffff'),
 'kesif-yolculuk':air('plane','fall','#ffffff','#ffd58a','#a8d6ee'),'kesif-zaman':air('spark','float','#e8c06a','#fff0c9','#c99a4a'),
 'ufuk-orman':air('leaf','fall','#4fa05c','#8fcf6a','#c9e58a'),'ufuk-gol':air('feather','fall','#ffffff','#cfe9ea','#a9d3d8'),
 'ufuk-yagmur':air('drop','fall','#d7ecff','#ffffff','#b9d4f5'),'ufuk-kamp':air('maple','fall','#e8842f','#f2b13c','#c9512f'),
 'ufuk-ada':air('bubble','rise','#ffffff','#c4f3f0','#9fe0e8'),'ufuk-kent':air('balloon','rise','#ff7a6a','#ffd15c','#7ab8f2'),
 'ufuk-pazar':air('confetti','fall','#6fbf5c','#f2603f','#ffc93f'),'ufuk-firin':air('spark','fall','#fff6e2','#f7dcae','#ffffff'),
 'ufuk-sofra':air('petal','fall','#fff3c4','#ffffff','#ffd873'),'ufuk-ev':air('snow','fall','#ffffff','#e6dcff','#d2ecff'),
 'ufuk-bahcivan':air('petal','fall','#ff9a5c','#ffd15c','#ffe9ef'),'ufuk-fotograf':air('star','float','#ffffff','#ffe6ae','#ffc97a'),
 'ufuk-sahne':air('confetti','fall','#e8485c','#ffd166','#fff1cf'),'ufuk-desen':air('drop','fall','#ff6f8e','#4fb7d9','#ffd23b','#8f7af0'),
 'ufuk-dokuma':air('feather','fall','#f2d9b0','#d97a5c','#7fa6b8'),'ufuk-deney':air('bubble','rise','#9ff0d8','#ffffff','#b9d8ff'),
 'ufuk-gok':air('star','fall','#ffffff','#ffd98a','#b9b4ff'),'ufuk-yol':air('leaf','fall','#e8b13a','#c9792c','#f7dc9a'),
 observatory:air('star','float','#ffe38a','#ffffff','#b9c8ff'),bosphorus:air('feather','fall','#ffffff','#e6eef8','#cfdcec'),
 school:air('plane','fall','#ffffff','#ffe08a','#bfe3ff'),garden:air('petal','fall','#ff9ec0','#fff0f5','#ffd166'),
 bakery:air('spark','float','#fff3d6','#ffe0a8','#ffffff'),courtyard:air('note','rise','#ffffff','#ffd166','#c9b8ff'),
 harbor:air('feather','fall','#ffffff','#e9f3ff','#d8e6f4'),valley:air('leaf','fall','#a7dd7a','#6fc46b','#e4f08a'),
 workshop:air('spark','rise','#ffb03a','#ff7a3a','#ffe08a'),cassette:air('note','rise','#ff9ad2','#8fe0ff','#ffe08a'),
 stadium:air('confetti','fall','#ff5d7a','#ffd166','#5ad1ff','#8be28b'),court:air('confetti','fall','#ff9440','#ffffff','#ffd166'),
 cinema:air('star','float','#ffd166','#fff1c4','#ffb03a'),neighborhood:air('petal','fall','#ff7fb6','#ffb3d4','#ffffff'),
 square:air('feather','fall','#ffffff','#e7e1f5','#d9e4f2'),temple:air('leaf','fall','#b9c98a','#dbe3b0','#8fa86a'),
 farmstead:air('leaf','fall','#f0c95a','#e6a63f','#fff0b8'),'winter-room':air('snow','fall','#ffffff','#e6f3ff','#cfe6ff'),
 amsterdam:air('petal','fall','#ff5d7a','#ffd15c','#ff8a5c','#ffb3c1'),serengeti:air('spark','float','#ffd98a','#ffb85c','#fff0c8'),
 tuscany:air('leaf','fall','#9cc26a','#e2b34f','#c96f4a'),iceland:air('star','float','#9dffd8','#d8fff2','#a9d8ff'),
 sahara:air('star','float','#ffe38a','#ffffff','#ffc86b'),amazon:air('leaf','fall','#5fd07a','#a6e85c','#2fae83'),
 bali:air('petal','fall','#ffffff','#ffe79a','#ffc3d6'),london:air('drop','fall','#d9ecff','#b4d6f7','#ffffff'),
 rio:air('confetti','fall','#ffd93b','#2fd07e','#ff5da2','#3fb7ff'),alps:air('snow','fall','#ffffff','#dcefff','#ffffff'),
 istanbul:air('petal','fall','#e06bb4','#f3a3d3','#ffd9ee'),kyoto:air('maple','fall','#ff6a3d','#ff9a3d','#e0432f','#ffc45c'),
 nile:air('spark','float','#ffd97a','#fff0bd','#ffb457'),newyork:air('snow','fall','#ffffff','#ffe9a8','#d6e6ff'),
 paris:air('petal','fall','#ffb0a8','#ffe3dd','#ff8c98'),cappadocia:air('balloon','rise','#ff8a5c','#ffd166','#ff6f8e','#8fc8ff'),
 coral:air('bubble','rise','#ffffff','#c9f7ff','#9ee9ff'),jaipur:air('spark','fall','#ff4f9a','#ffd23b','#36c9c0','#a06bff'),
 andalusia:air('petal','fall','#ff7a3d','#ffb35c','#ffe3b0'),peru:air('feather','fall','#ff6f5e','#ffd23b','#3fc7b5','#b07bff'),
 orbit:air('star','float','#ffffff','#a9d0ff','#ffe9a8'),rize:air('drop','fall','#dff6e6','#bfe8f2','#ffffff'),
 norway:air('snow','fall','#ffffff','#c8f7df','#cfe0ff'),santorini:air('petal','fall','#ff8fc0','#ffd3e6','#b9c4ff'),
 madagascar:air('leaf','fall','#8fc46a','#e2a55a','#c9e08a'),mongolia:air('feather','fall','#ffffff','#e6f0c8','#d9ecff'),
 mexico:air('petal','rise','#ff9a2e','#ffb84a','#ff7a1f'),antarctica:air('snow','fall','#ffffff','#dff4ff','#ffffff'),edirne:air('petal','fall','#ff7fa6','#ffc2d4','#ffe08a'),
};
export const worldAir=(scene:SceneKind):WorldAir=>SCENE_AIR[scene]??SCENE_AIR.garden;
export interface AirPiece {x:number;y:number;vx:number;vy:number;size:number;angle:number;spin:number;sway:number;phase:number;color:string;life:number}
export const MAX_AIR_PIECES=34;
/** Pieces of the world leaving a found word. `cells` are letter centres, `cell` one square's width. */
export function airPieces({cells,cell,air,count,seed}:{cells:readonly Point[];cell:number;air:WorldAir;count:number;seed:string}):AirPiece[]{
 if(!cells.length||!(cell>0)||!(count>0))return [];
 const next=seededRandom(seed+':hava'),n=Math.min(MAX_AIR_PIECES,Math.floor(count));
 return Array.from({length:n},(_,i)=>{
  const [cx,cy]=cells[Math.floor(i*cells.length/n)]!,wide=(next()-.5)*2,up=next();
  return {x:cx+(next()-.5)*cell*.7,y:cy+(next()-.5)*cell*.5,
   vx:wide*cell*(air.motion==='float'?2.4:3.6),vy:-cell*(air.motion==='rise'?1.6+up*2.4:air.motion==='float'?.8+up*2.2:3.4+up*3.2),
   size:cell*(.34+next()*.3),angle:next()*Math.PI*2,spin:(next()-.5)*(air.shape==='balloon'||air.shape==='note'?.6:5),
   sway:cell*(.18+next()*.3),phase:next()*Math.PI*2,color:air.colors[i%air.colors.length]!,life:1050+next()*750};
 });
}
/** Where a piece is `ms` after the word broke. Pure, so a dropped frame never moves it. */
export function airPose(piece:AirPiece,air:WorldAir,ms:number,cell:number){
 if(ms<0||ms>=piece.life)return null;
 const t=ms/1000,drag=2.4,slide=(1-Math.exp(-drag*t))/drag,left=1-ms/piece.life;
 // Falling pieces settle to a slow, even drift instead of accelerating like glass.
 const pull=air.motion==='fall'?cell*(air.shape==='drop'||air.shape==='confetti'?5.4:3.3)*t*t/(1+t*.55):air.motion==='rise'?-cell*1.5*t*t/(1+t):0;
 const upright=air.shape==='balloon'||air.shape==='note'||air.shape==='bubble'||air.shape==='drop';
 return {x:piece.x+piece.vx*slide+Math.sin(piece.phase+t*4.2)*piece.sway*Math.min(1,t*3),y:piece.y+piece.vy*slide+pull,
  angle:upright?Math.sin(piece.phase+t*3)*.22:piece.angle+piece.spin*t,
  scale:Math.min(1,ms/110)*(air.motion==='float'?.75+.25*Math.sin(piece.phase+t*9):1),alpha:Math.min(1,left*2.6)};
}
