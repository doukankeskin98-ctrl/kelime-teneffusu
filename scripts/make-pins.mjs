// Small pictures cut from every world scene: squares for maps, lists and stamps (public/art/pins) and
// upright cards for choosing a world (public/art/cards).
// Run after a new scene arrives: node --experimental-strip-types scripts/make-pins.mjs
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {sceneFocus} from '../lib/game/scene.ts';
const from='public/art/scenes';
for(const {to,width,height,quality} of [{to:'public/art/pins',width:192,height:192,quality:80},{to:'public/art/cards',width:336,height:384,quality:76}]){
 mkdirSync(to,{recursive:true});
 for(const file of readdirSync(from).filter(f=>f.endsWith('-v1.webp'))){
  if(existsSync(join(to,file)))continue;
  const png=join(tmpdir(),`pin-${process.pid}.png`),tall=`iw*${height}/${width}`,y=`(ih-${tall})*${sceneFocus(file.replace('-v1.webp',''))}/100`;
  execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',join(from,file),'-vf',`crop=iw:${tall}:0:'${y}',scale=${width}:${height}:flags=lanczos`,png]);
  execFileSync('cwebp',['-quiet','-q',String(quality),png,'-o',join(to,file)]);rmSync(png);
 }
}
