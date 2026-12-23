import type {ChainTier} from '@/lib/game/play-praise';
import {CRACK_GROW_MS,FLASH_MS,RING_MS,crackLines,shardPose,sheetPieces,seededRandom,wordShards,MAX_WORD_SHARDS,type Point,type Shard} from '@/lib/game/shatter';
import {AIR_PATHS,airPieces,airPose,type WorldAir} from '@/lib/game/world-air';

/** One canvas over the play screen for every breaking effect. It draws only while something is
 * breaking, never takes a touch, and is emptied at once when the caller stops. */
export interface WordBreak {
 /** Letter centres relative to the screen, in reading order, and the width of one square. */
 cells:readonly Point[];cell:number;color:string;seed:string;special?:boolean;limit?:number;
 /** performance.now() of the first letter, ms between letters, and ms from the first letter to the break. */
 start:number;step:number;breakAfter:number;
 /** Read at the moment of the break: the chain chip is updated after the word is confirmed. */
 tier?:()=>ChainTier;
 onBreak?:()=>void;
}
export interface SheetBreak {x:number;y:number;width:number;height:number;radius:number;color:string;start:number;breakAfter:number;seed:string;onBreak?:()=>void;
 /** The letters still printed on the sheet, relative to its corner: they ride down on the pieces. */
 letters:readonly {text:string;x:number;y:number}[];font:string;ink:string}
/** Petals, snow, bubbles or star dust leaving a found word: the air of the world being played. */
export interface AirBurst {cells:readonly Point[];cell:number;air:WorldAir;count:number;seed:string;start:number}
type Rgb=readonly [number,number,number];
const parse=(color:string):Rgb=>{const n=color.match(/[\d.]+/g)?.map(Number)??[];return n.length>=3?[n[0]!,n[1]!,n[2]!]:[122,76,255];};
const mix=(a:Rgb,b:Rgb,amount:number)=>`rgb(${a.map((v,i)=>Math.round(v+(b[i]!-v)*amount)).join(',')})`;
/** The glass itself: the pieces take the word's own ink, these only light and edge it. */
const rgb=(c:Rgb)=>mix(c,c,0),WHITE:Rgb=[255,255,255],NIGHT:Rgb=[32,16,79],LIT=rgb(WHITE),GOLD=rgb([255,200,61]),SEAM=rgb([143,123,214]),EDGE=rgb([207,196,245]);
/** CanvasRenderingContext2D.roundRect only exists from iOS 16; the game runs on iOS 15. */
const rounded=(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,radius:number)=>{
 const r=Math.max(0,Math.min(radius,w/2,h/2));
 c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
};
/** Snow and clouds are white in the sky; on the white board they take a cool shade to be seen. */
const onPaper=(hex:string)=>{const n=parseInt(hex.slice(1),16),c:Rgb=[n>>16,n>>8&255,n&255];return Math.min(...c)>205?mix(c,[104,140,214],.5):Math.min(c[0],c[1])>225?mix(c,[222,150,20],.35):hex;};
const SHEET_LIFE_MS=620,SHEET_CRACK_MS=130;

export function shatterCanvas(screen:HTMLElement){
 let canvas:HTMLCanvasElement|undefined,context:CanvasRenderingContext2D|null=null,frame=0,ratio=1;
 type Work={draw:(now:number)=>boolean};
 const works=new Set<Work>();
 let width=0,height=0;
 const measure=()=>{width=screen.clientWidth;height=screen.clientHeight;};
 const open=()=>{
  // Before the canvas is added: afterwards the same question makes the browser lay the screen out again.
  if(!width||!height)measure();
  if(!canvas){canvas=document.createElement('canvas');canvas.className='shatter-layer';canvas.setAttribute('aria-hidden','true');context=canvas.getContext?.('2d')??null;screen.appendChild(canvas);}
  ratio=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);}
 };
 const wipe=()=>{context?.setTransform(1,0,0,1,0,0);if(canvas)context?.clearRect(0,0,canvas.width,canvas.height);};
 const tick=(now:number)=>{
  frame=0;if(!context||!canvas)return;
  wipe();context.setTransform(ratio,0,0,ratio,0,0);
  // Decoration never leaves a half-drawn frame behind: a failing effect is dropped and wiped.
  for(const work of [...works])try{if(!work.draw(now))works.delete(work);}catch{works.delete(work);context.setTransform(ratio,0,0,ratio,0,0);}
  if(works.size)frame=requestAnimationFrame(tick);else wipe();
 };
 const add=(work:Work)=>{open();if(!context)return ()=>{};works.add(work);if(!frame)frame=requestAnimationFrame(tick);return ()=>{works.delete(work);};};
 return {
  /** The size of the screen, read together with the caller's other measurements. */
  measure,
  /** Builds the empty canvas ahead of the first break. */
  prepare(){measure();open();wipe();},
  word(job:WordBreak){
   const {cells,cell,start,step,breakAfter}=job,first=cells[0]!,last=cells.at(-1)!,ink=parse(job.color);
   const tones={ink:job.color,light:mix(ink,WHITE,.55),deep:mix(ink,NIGHT,.24),gold:GOLD,crack:mix(ink,NIGHT,.5)},shell=mix(ink,WHITE,.4);
   const angle=Math.atan2(last[1]-first[1],last[0]-first[0]),length=Math.hypot(last[0]-first[0],last[1]-first[1]);
   const gap=length/(cells.length-1),cracks=cells.slice(1).map((_,i)=>crackLines(cell,job.seed+':'+i));
   let shards:Shard[]|undefined,broken=false,tier:ChainTier=1;
   const capsule=(c:CanvasRenderingContext2D,grow:number)=>{const r=cell*.42+grow;c.beginPath();rounded(c,-r,-r,length+2*r,2*r,r);};
   return add({draw(now){
    const c=context!,at=now-start,after=at-breakAfter;
    if(at<0)return true;
    if(after<0){
     // The shell hardens over the bar, then a crack opens under each letter as the wave passes it.
     c.save();c.translate(first[0],first[1]);c.rotate(angle);
     c.globalAlpha=.22*Math.min(1,at/90);c.fillStyle=shell;capsule(c,0);c.fill();
     c.globalAlpha=.8*Math.min(1,at/90);c.strokeStyle=LIT;c.lineWidth=2;c.lineCap='round';c.beginPath();c.moveTo(-cell*.12,-cell*.31);c.lineTo(length+cell*.12,-cell*.31);c.stroke();
     c.restore();
     c.lineCap='round';c.lineJoin='round';
     // A dark line under a white one, a pixel apart: the crack has depth on every ink colour.
     c.save();c.translate(first[0],first[1]);c.rotate(angle);c.globalAlpha=.95;
     for(const [shift,colour,width] of [[.9,tones.crack,1.9],[0,LIT,1.9]] as const){
      c.strokeStyle=colour;c.lineWidth=width;c.beginPath();
      for(const [i,lines] of cracks.entries()){
       const grown=(at-(i+.5)*step)/CRACK_GROW_MS,middle=(i+.5)*gap+shift;if(grown<=0)continue;
       // The long line crosses the bar first, the branches follow it.
       for(const [k,line] of lines.entries()){
        let left=(k?grown-.6:grown)*(line.length-1);if(left<=0)continue;
        c.moveTo(middle+line[0]![0],line[0]![1]);
        for(let j=1;j<line.length&&left>0;j++,left--){const from=line[j-1]!,to=line[j]!,part=Math.min(1,left);c.lineTo(middle+from[0]+(to[0]-from[0])*part,from[1]+(to[1]-from[1])*part);}
       }
      }
      c.stroke();
     }
     c.restore();
     c.globalAlpha=1;return true;
    }
    if(!broken){broken=true;tier=job.tier?.()??1;shards=wordShards({cells,cell,tier,special:!!job.special,limit:job.limit??MAX_WORD_SHARDS,seed:job.seed});job.onBreak?.();}
    let alive=false;
    if(after<FLASH_MS){alive=true;c.save();c.translate(first[0],first[1]);c.rotate(angle);c.globalAlpha=.5*(1-after/FLASH_MS);c.fillStyle=LIT;capsule(c,2);c.fill();c.restore();}
    if(after<RING_MS){
     alive=true;const p=after/RING_MS,ease=1-(1-p)**3;
     c.save();c.translate(first[0],first[1]);c.rotate(angle);c.globalAlpha=.75*(1-p);c.strokeStyle=job.special||tier>=3?tones.gold:job.color;c.lineWidth=Math.max(.5,(3.5+tier*.6)*(1-p));capsule(c,ease*cell*(.42+tier*.12));c.stroke();c.restore();
    }
    for(const shard of shards!){
     const pose=shardPose(shard,after,cell);if(!pose)continue;
     alive=true;const cos=Math.cos(pose.angle)*pose.scale,sin=Math.sin(pose.angle)*pose.scale;
     c.globalAlpha=pose.alpha;c.fillStyle=tones[shard.tone];c.beginPath();
     for(const [i,[px,py]] of shard.shape.entries()){const x=pose.x+px*cos-py*sin,y=pose.y+px*sin+py*cos;if(i)c.lineTo(x,y);else c.moveTo(x,y);}
     c.closePath();c.fill();
     // One lit edge makes a flat polygon read as a piece of candy glass.
     const [a,b]=shard.shape as readonly [Point,Point];
     c.globalAlpha=pose.alpha*.85;c.strokeStyle=LIT;c.lineWidth=1.1;c.beginPath();c.moveTo(pose.x+a[0]*cos-a[1]*sin,pose.y+a[0]*sin+a[1]*cos);c.lineTo(pose.x+b[0]*cos-b[1]*sin,pose.y+b[0]*sin+b[1]*cos);c.stroke();
    }
    c.globalAlpha=1;return alive;
   }});
  },
  air(job:AirBurst){
   const pieces=airPieces({...job,air:{...job.air,colors:job.air.colors.map(onPaper)}}),shape=typeof Path2D==='function'?new Path2D(AIR_PATHS[job.air.shape]):null;
   if(!pieces.length||!shape)return ()=>{};
   return add({draw(now){
    const c=context!,at=now-job.start;if(at<0)return true;
    let alive=false;
    for(const piece of pieces){
     const pose=airPose(piece,job.air,at,job.cell);if(!pose)continue;
     alive=true;const k=piece.size/24*pose.scale,cos=Math.cos(pose.angle)*k,sin=Math.sin(pose.angle)*k;
     // The shapes live in a 24-unit box: turn round its middle, at the screen's own pixel ratio.
     c.setTransform(cos*ratio,sin*ratio,-sin*ratio,cos*ratio,(pose.x-12*cos+12*sin)*ratio,(pose.y-12*sin-12*cos)*ratio);
     c.globalAlpha=pose.alpha;c.fillStyle=piece.color;c.fill(shape,'evenodd');
    }
    c.setTransform(ratio,0,0,ratio,0,0);c.globalAlpha=1;return alive;
   }});
  },
  sheet(job:SheetBreak){
   const next=seededRandom(job.seed+':sheet'),pieces=sheetPieces(job.width,job.height,4,5,job.seed).map(shape=>{
    const mx=shape.reduce((s,p)=>s+p[0],0)/shape.length,my=shape.reduce((s,p)=>s+p[1],0)/shape.length;
    return {shape:shape.map(([x,y])=>[x-mx,y-my] as const),mx,my,vx:(mx/job.width-.5)*job.width*1.1+(next()-.5)*60,vy:-40-next()*150,spin:(next()-.5)*5,wait:Math.hypot(mx/job.width-.5,my/job.height-.5)*110};
   });
   // The sheet is printed once; each piece is then cut out of that print, so 40 pieces cost 40 fills.
   const print=():CanvasPattern|string=>{
    const sheet=document.createElement('canvas');sheet.width=Math.ceil(job.width*ratio);sheet.height=Math.ceil(job.height*ratio);
    const p=sheet.getContext('2d');if(!p||typeof DOMMatrix==='undefined')return job.color;
    p.scale(ratio,ratio);p.fillStyle=job.color;p.beginPath();rounded(p,0,0,job.width,job.height,job.radius);p.fill();
    p.fillStyle=job.ink;p.font=job.font;p.textAlign='center';p.textBaseline='alphabetic';
    for(const {text,x,y} of job.letters){const m=p.measureText(text);p.fillText(text,x,y+(m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2);}
    const pattern=context!.createPattern(sheet,'no-repeat');if(!pattern?.setTransform)return job.color;
    pattern.setTransform(new DOMMatrix([1/ratio,0,0,1/ratio,0,0]));return pattern;
   };
   let broken=false,paint:CanvasPattern|string|undefined;
   return add({draw(now){
    const c=context!,at=now-job.start,after=at-job.breakAfter;
    if(after<-SHEET_CRACK_MS)return true;
    paint??=print();
    if(after<0){
     const grown=1+after/SHEET_CRACK_MS;
     c.save();c.beginPath();rounded(c,job.x,job.y,job.width,job.height,job.radius);c.clip();c.strokeStyle=SEAM;c.lineWidth=1.5;c.globalAlpha=.9;c.beginPath();
     for(const {shape,mx,my} of pieces)for(const [i,p] of shape.entries()){
      const q=shape[(i+1)%shape.length]!,near=Math.hypot((mx+p[0])/job.width-.5,(my+p[1])/job.height-.5)*1.3;if(near>grown)continue;
      c.moveTo(job.x+mx+p[0],job.y+my+p[1]);c.lineTo(job.x+mx+q[0],job.y+my+q[1]);
     }
     c.stroke();c.restore();return true;
    }
    if(!broken){broken=true;job.onBreak?.();}
    let alive=false;
    for(const piece of pieces){
     const t=Math.max(0,after-piece.wait)/1000;if(t*1000>=SHEET_LIFE_MS)continue;
     alive=true;
     c.save();c.translate(job.x+piece.mx+piece.vx*t,job.y+piece.my+piece.vy*t+1400*t*t);c.rotate(piece.spin*t);c.translate(-piece.mx,-piece.my);
     c.globalAlpha=Math.min(1,(1-t*1000/SHEET_LIFE_MS)*2.2);c.fillStyle=paint!;c.beginPath();
     for(const [i,[px,py]] of piece.shape.entries())if(i)c.lineTo(piece.mx+px,piece.my+py);else c.moveTo(piece.mx+px,piece.my+py);
     c.closePath();c.fill();if(t){c.strokeStyle=EDGE;c.lineWidth=1.4;c.stroke();}
     c.restore();
    }
    c.globalAlpha=1;return alive;
   }});
  },
  clear(){works.clear();cancelAnimationFrame(frame);frame=0;wipe();},
  remove(){this.clear();canvas?.remove();canvas=undefined;context=null;},
 };
}
