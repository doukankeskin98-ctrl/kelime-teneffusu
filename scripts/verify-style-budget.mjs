// The budget covers checked-in, uncompressed application styles, including admin.
import {readdirSync,readFileSync} from 'node:fs';
import {join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../app/',import.meta.url));
function styles(directory){
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    const file=join(directory,entry.name);
    if(entry.isDirectory())return styles(file);
    return entry.name.endsWith('.css')?[file]:[];
  }).sort();
}
const files=styles(root).map(file=>{
  const source=readFileSync(file);
  const css=source.toString().replace(/\/\*[\s\S]*?\*\//g,'');
  return {file:relative(root,file),bytes:source.length,important:(css.match(/!\s*important\b/gi)??[]).length};
});
// 0.58.4 cut the styles from 604 KB to 150 KB and left 10 bytes of room. 0.9.1 adds the
// reward calendar window (~3 KB), so the ceiling moves to 155 KB; !important stays at 20.
// 0.9.2 adds the Arena result board (head-to-head card, podium, field; ~7 KB): 162 KB.
// 0.9.2 visual audit (countdown stage, hint tiles, window title lanes, Gizli tema card, 13 more
// fixes; replaced rules deleted): 170 KB.
// 0.9.6 word celebration (sparks, list stamp, ink shine; praise stars moved into the flex row): 171 KB.
// 0.9.8 Arena lobby seats (arena-lobby.css ~9.6 KB; the old lobby rules in five files deleted, a dead-class
// scan found nothing else to remove): 180 KB.
// 0.14.0 premium look (living home, sticker album, postcards, world map, league): the old home rules in
// five files were deleted first; what is left buys new screens, not repeats. 250 KB while it is built.
// 0.14: a real tablet layout (app/wide.css) on top of the phone screens.
// 0.15.0 colours are named once in palette.css and referred to by name, which spells longer than a hex code.
// 0.17: the road of the first 52 worlds, invite sheets that fit five languages, the light for a stuck player; the shelf rules went.
const MAX_BYTES=272000;
const bytes=files.reduce((n,file)=>n+file.bytes,0);
const important=files.reduce((n,file)=>n+file.important,0);
console.log(JSON.stringify({files,bytes,important,maximumBytes:MAX_BYTES,maximumImportant:20},null,2));
if(bytes>MAX_BYTES||important>20)process.exitCode=1;
