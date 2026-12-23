import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import test from 'node:test';

const css=(name:string)=>readFileSync(new URL(`../app/${name}`,import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
const [ui='',content='']=readFileSync(new URL('../app/palette.css',import.meta.url),'utf8').split('content, not interface');
const read=(part:string)=>new Map([...part.matchAll(/--k-([a-z]+):(#[0-9a-f]{6})/g)].map(m=>[m[1]??'',m[2]??''] as const));
const interfaceColours=read(ui),contentColours=read(content);
const all=new Map([...interfaceColours,...contentColours]);
const ALPHA=new Set(['0d','1a','26','33','4d','66','80','99','b3','cc','e6','f2']);

/** Everything a stylesheet paints that is not from the palette. */
export function strayColours(source:string){
 const stray:string[]=[],values=new Set(all.values());
 for(const [,name] of source.matchAll(/var\(--k-([^),]*)/g))if(!all.has(name??''))stray.push(`--k-${name}`);
 for(const [code] of source.matchAll(/#[0-9a-fA-F]{3,8}\b(?![\w-])/g)){
  if(['#fff','#000','#0000'].includes(code))continue;
  if(code.length===9&&values.has(code.slice(0,7))&&ALPHA.has(code.slice(7)))continue;
  stray.push(code);
 }
 // A colour where a name belongs, such as [data-board-color=#fff], makes the browser drop the whole rule.
 for(const [code] of source.matchAll(/\[[\w-]+[~|^$*]?=#[^\]]*\]/g))stray.push(code);
 for(const [code] of source.matchAll(/\b(?:rgba?|hsla?|oklch|lab)\([^)]*\)/g))stray.push(code);
 for(const [,code] of source.replace(/\[[\w-]+=[\w-]+\]/g,'').matchAll(/:[^;{}]*?(?<![\w.-])(white|black|red|gold|orange|navy|gray|grey|crimson)(?![\w-])/g))stray.push(code??'');
 return stray;
}

test('the interface has one small palette',()=>{
 assert.ok(interfaceColours.size<=32,`${interfaceColours.size} interface colours`);
 assert.equal(contentColours.size,15);
 assert.equal(new Set(all.values()).size,all.size,'two names for one colour');
});

test('no stylesheet invents a colour',()=>{
 for(const name of readdirSync(new URL('../app/',import.meta.url)).filter(n=>n.endsWith('.css')&&n!=='palette.css'))
  assert.deepEqual(strayColours(css(name)),[],name);
});

test('the check sees an invented colour',()=>{
 for(const bad of ['a{color:#5b2ee1}','a{color:#5b2ee012}','a{color:rgba(0,0,0,.4)}','a{color:var(--k-#fff)}','a{color:var(--k-mauve)}','a{border:1px solid gold}','a:not([data-x=#fff]) b{opacity:1}'])
  assert.equal(strayColours(bad).length>0,true,bad);
 assert.deepEqual(strayColours('#kelime-oyunu a{color:#fff;background:#1d163880;border-color:var(--berrak-gold);fill:var(--k-gold)}'),[]);
});
