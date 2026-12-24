import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {it} from 'node:test';

// GameArt.tsx is a component file, so its two lists are read from the source.
const source=readFileSync('components/game/GameArt.tsx','utf8');
const names=(type:string)=>[...source.match(new RegExp(`export type ${type}=([^;]+);`))![1]!.matchAll(/'([^']+)'/g)].map(m=>m[1]!);
it('ships a picture for every item and every pose of the swallow',()=>{
 const items=names('ItemKind'),poses=names('BirdPose'),recut=Object.fromEntries([...source.match(/const RECUT[^=]*=\{([^}]*)\}/)![1]!.matchAll(/(\w+):(\d+)/g)].map(m=>[m[1]!,m[2]!]));
 assert(items.length>=18&&poses.length>=6);
 for(const file of [...items.map(i=>`items/${i}-v1`),...poses.map(p=>`bird/${p}-v${recut[p]??1}`)])assert(existsSync(`public/art/${file}.webp`),file);
});
