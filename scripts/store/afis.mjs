// Draws the App Store posters: one sentence each, the real board of the game, no phone frame.
// node scripts/store/afis.mjs <art folder> <out folder> [--only id,id] [--size iphone,ipad…] [--lang tr]
// The art folder holds what cek.mjs cut out of the running game (t-*.png), the scenes and the mascot.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {launch,sleep} from '../visual/chrome.mjs';
const [art,out,...rest]=process.argv.slice(2),option=(name,fallback)=>{const i=rest.indexOf(name);return i<0?fallback:rest[i+1];};
const here=path.dirname(fileURLToPath(import.meta.url)),{SIZES,POSTERS}=JSON.parse(readFileSync(path.join(here,'afisler.json'),'utf8')),css=readFileSync(path.join(here,'afis.css'),'utf8');
const lang=option('--lang','tr'),only=option('--only')?.split(','),sizes=(option('--size')??Object.keys(SIZES).join(',')).split(',');
const src=name=>pathToFileURL(path.resolve(art,name)).href;
const place=(o,tablet)=>{const v={...o,...(tablet?o.tablet:{})};return `left:calc(${v.x}*var(--u));top:calc(${v.y}*var(--u));width:calc(${v.w}*var(--u));transform:rotate(${v.r??0}deg)${v.flip?' scaleX(-1)':''};`;};
const page=(poster,tablet)=>{
 const text=poster.text[lang],cut=poster.cut[tablet?'tablet':'phone']??poster.cut.phone,look={...poster.look,...(tablet?poster.look.tablet:{})};
 return `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Afis;src:url(${src('manrope-latin-ext.woff2')});font-weight:200 800;unicode-range:U+0100-02FF,U+1E00-1EFF}@font-face{font-family:Afis;src:url(${src('manrope-latin.woff2')});font-weight:200 800}${css}</style>
 <main class="${tablet?'tablet':'phone'} ${poster.night?'night':''}" style="--tilt:${look.tilt}deg;--board-y:${look.y};--board-w:${look.w};--board-x:${look.x??0};--shade:${poster.shade};--rim:${poster.rim}">
 <div class="scene" style="background-image:url(${src(poster.scene)});background-position:${look.focus??'50% 50%'};${look.zoom?`transform:scale(${look.zoom})`:''}"></div><div class="veil"></div>
 <svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${poster.trail}"/></svg>
 ${(poster.fan??[]).map(f=>{const v={...f,...(tablet?f.tablet:{})};return `<div class="board" style="--tilt:${v.tilt}deg;--board-y:${v.y};--board-w:${v.w};--board-x:${v.x}"><i class="cover"></i><img src="${src(f.cut[tablet?'tablet':'phone'])}"></div>`;}).join('')}
 <div class="board ${poster.bare?'bare':''}"><i class="cover"></i><img src="${src(cut)}"></div>
 ${(poster.front??[]).map(o=>`<img class="prop" src="${src(o.src)}" style="${place(o,tablet)}">`).join('')}
 <header><h1 data-text="${text.title.join(' ')}">${text.title.map(line=>`<span>${line}</span>`).join('')}</h1><p>${text.note}</p></header></main>`;
};
mkdirSync(out,{recursive:true});const p=await launch(),made=[];
for(const size of sizes){
 const {width,height,tablet}=SIZES[size],scale=[2,3,1].find(n=>width%n===0&&height%n===0);await p.viewport(width/scale,height/scale,scale);
 for(const [i,poster] of POSTERS.entries()){
  if(only&&!only.includes(poster.id))continue;
  const file=path.join(art,'.afis.html');writeFileSync(file,page(poster,tablet));await p.goto(pathToFileURL(file).href,150);
  const report=await p.evaluate(`(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{throw new Error('resim yok: '+i.src)})));const w=innerWidth,bad=[],h=document.querySelector('h1'),widest=Math.max(...[...h.children].map(e=>e.getBoundingClientRect().width));if(widest>w*.89)h.style.fontSize=parseFloat(getComputedStyle(h).fontSize)*w*.89/widest+'px';for(const e of document.querySelectorAll('h1 span,header p')){const r=e.getBoundingClientRect();if(r.left<w*.035||r.right>w*.965)bad.push(e.textContent+' kenara taşıyor');}return bad})()`);
  if(report.length)throw new Error(poster.id+' '+size+': '+report.join(', '));
  await sleep(120);const name=path.join(out,`${size}-${String(i+1).padStart(2,'0')}-${poster.id}.png`);await p.screenshot(name);made.push(name);console.log(path.basename(name));
 }
}
await p.close();process.exit(0);
