import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {icons} from './game-icons.ts';

const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(dir+'/'+e.name):/\.tsx?$/.test(e.name)?[dir+'/'+e.name]:[]);
test('game screens draw only the game’s own icons',()=>{
 const foreign=[...files('components'),...files('app')].filter(f=>!/components\/admin\/|ContentStudio\.tsx$/.test(f)&&readFileSync(f,'utf8').includes("'lucide-react'"));
 assert.deepEqual(foreign,[]);
});
test('every icon is a labelled-or-hidden 24-box drawing with sound path data',()=>{
 const names=Object.keys(icons).filter(k=>/^[A-Z]/.test(k));assert.ok(names.length>=78);
 for(const name of names){
  const html=renderToStaticMarkup(createElement(icons[name]!,{size:20,className:'x'}));
  assert.match(html,/viewBox="0 0 24 24"/,name);assert.match(html,/width="20"/,name);assert.match(html,/aria-hidden="true"/,name);assert.match(html,/class="kt-ink x"/,name);
  for(const [,d] of html.matchAll(/ d="([^"]*)"/g)){assert.match(d!,/^M[\d\s.,a-zA-Z-]+$/,name);assert.doesNotMatch(d!,/NaN|undefined|e-/,name);}
 }
 assert.doesNotMatch(renderToStaticMarkup(createElement(icons['Clock']!,{'aria-label':'Süre'})),/aria-hidden/);
});
test('an unearned star stays an outline without the painted gleam',()=>{
 assert.doesNotMatch(renderToStaticMarkup(createElement(icons['Star']!,{fill:'none'})),/kt-gleam/);
 assert.match(renderToStaticMarkup(createElement(icons['Star']!,{})),/kt-gleam/);
});
