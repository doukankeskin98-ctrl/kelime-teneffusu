// Small square pictures of every world scene for maps, lists and stamps (public/art/pins).
// Run after a new scene arrives: node --experimental-strip-types scripts/make-pins.mjs
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {sceneFocus} from '../lib/game/scene.ts';
const from='public/art/scenes',to='public/art/pins';mkdirSync(to,{recursive:true});
for(const file of readdirSync(from).filter(f=>f.endsWith('-v1.webp'))){
 if(existsSync(join(to,file)))continue;
 const png=join(tmpdir(),`pin-${process.pid}.png`),y=`(ih-iw)*${sceneFocus(file.replace('-v1.webp',''))}/100`;
 execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',join(from,file),'-vf',`crop=iw:iw:0:'${y}',scale=192:192:flags=lanczos`,png]);
 execFileSync('cwebp',['-quiet','-q','80',png,'-o',join(to,file)]);rmSync(png);
}
