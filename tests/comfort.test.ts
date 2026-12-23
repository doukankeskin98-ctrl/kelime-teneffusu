import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import {effectiveComfort,parseComfort,parsePhoneComfort,NO_PHONE_COMFORT,LARGE_TEXT_FROM} from '../lib/game/comfort.ts';
import {inkPattern,seatStyle,SEAT_COLORS,strokeColor} from '../lib/game/stroke-color.ts';
import * as projection from '../lib/game/board-projection.ts';

test('an older saved choice keeps its two switches and leaves the new ones to the phone',()=>{
 const old=parseComfort('{"leftHanded":true,"reduceMotion":true}');
 assert.deepEqual(old,{leftHanded:true,reduceMotion:true});
 assert.deepEqual(effectiveComfort(old,NO_PHONE_COMFORT),{leftHanded:true,reduceMotion:true,patterns:false,largeText:false});
 assert.deepEqual(effectiveComfort(old,{reader:false,patterns:true,text:1.35}),{leftHanded:true,reduceMotion:true,patterns:true,largeText:true});
 for(const broken of [null,'','{','[]','"x"','{"patterns":"yes","largeText":1}'])assert.deepEqual(parseComfort(broken),{leftHanded:false,reduceMotion:false});
});

test('the player\'s own choice wins over the phone in both directions',()=>{
 const phone={reader:true,patterns:true,text:2};
 const off=parseComfort('{"patterns":false,"largeText":false}');
 assert.equal(effectiveComfort(off,phone).patterns,false);assert.equal(effectiveComfort(off,phone).largeText,false);
 const on=parseComfort('{"patterns":true,"largeText":true}');
 assert.equal(effectiveComfort(on,NO_PHONE_COMFORT).patterns,true);assert.equal(effectiveComfort(on,NO_PHONE_COMFORT).largeText,true);
});

test('a phone message is read defensively',()=>{
 for(const odd of [undefined,null,3,'x',{},{text:'big'},{text:-1},{text:Infinity}])assert.deepEqual(parsePhoneComfort(odd),NO_PHONE_COMFORT);
 assert.equal(parsePhoneComfort({text:9}).text,4);assert.equal(parsePhoneComfort({reader:1}).reader,false);
 assert.ok(LARGE_TEXT_FROM>1&&LARGE_TEXT_FROM<1.2);
});

test('every ink has its own pattern and a seat looks alike on the board and in the score',()=>{
 assert.equal(new Set(Array.from({length:8},(_,i)=>inkPattern(strokeColor(String(i))))).size,8);
 SEAT_COLORS.forEach((color,seat)=>{assert.equal(inkPattern(color),seat);assert.equal(seatStyle(seat)['--seat-pattern'],`var(--pat-${seat})`);});
 const css=readFileSync('app/comfort.css','utf8'),svg=readFileSync('components/game/InkPatterns.tsx','utf8');
 for(let i=0;i<8;i++)assert.ok(svg.includes(`id="kt-ink-${i}"`));
 SEAT_COLORS.forEach((_,seat)=>assert.ok(css.includes(`--pat-${seat}:`)));
});

type Props={children:unknown[];onClick:()=>void;'aria-label'?:string;'aria-pressed'?:boolean};
type Node={type:unknown;props:Props};
type Grid=(props:object)=>Node|null;
function reader(on:boolean){
 let state='';const exports:{ReaderGrid?:Grid}={},jsx=(type:unknown,props:Node['props']):Node=>({type,props});
 vm.runInNewContext(ts.transpileModule(readFileSync('components/game/ReaderGrid.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:(name:string)=>{
  if(name==='react')return {useState:()=>[state,(next:string)=>{state=next;}]};
  if(name==='react/jsx-runtime')return {jsx,jsxs:jsx};
  if(name==='@/lib/game/board-projection')return projection;
  if(name==='@/lib/platform/comfort')return {usePhoneComfort:()=>({reader:on,patterns:false,text:1})};
  throw new Error('Unexpected module: '+name);
 }});
 const grid=[['K','A','T'],['O','L','U']],tapped:string[]=[];
 const draw=(anchor:[number,number]|null,strokes:{id:string;a:[number,number];b:[number,number]}[]=[])=>exports.ReaderGrid!({grid,strokes,anchor,hint:[1,2],onTap:(cell:number[])=>tapped.push(String(cell))});
 return {draw,tapped,said:()=>state,buttons:(node:Node|null)=>(node!.props.children[0] as Node[][]).flat()};
}
test('without a screen reader the board gains no extra layer',()=>assert.equal(reader(false).draw(null),null));
test('with VoiceOver every letter is a button that says where it is, and a word is read back',()=>{
 const r=reader(true),cells=r.buttons(r.draw(null,[{id:'0',a:[0,0],b:[0,2]}]));
 assert.equal(cells.length,6);
 assert.equal(cells[0]!.props['aria-label'],'K, 1. satır, 1. sütun, bulundu');
 assert.equal(cells[5]!.props['aria-label'],'U, 2. satır, 3. sütun, ipucu');
 cells[0]!.props.onClick();assert.equal(r.said(),'K seçildi. Kelimenin son harfine dokun.');
 const next=r.buttons(r.draw([0,0]));assert.equal(next[0]!.props['aria-pressed'],true);
 next[2]!.props.onClick();assert.equal(r.said(),'KAT okundu.');
 r.buttons(r.draw([0,0]))[0]!.props.onClick();assert.equal(r.said(),'Seçim kaldırıldı.');
 assert.deepEqual(r.tapped,['0,0','0,2','0,0']);
});
