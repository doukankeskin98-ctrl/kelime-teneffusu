import {AUTHORED_JOURNEY as FIRST_CATALOGUE,type AuthoredLevel} from './authored-journey-data.ts';
import {AUTHORED_WORLD_LEVELS} from './authored-worlds.ts';
import type {Puzzle,Target,Placement} from './engine.ts';
import {RULES_COPY} from './rules-copy.ts';
import {PILOT} from '../i18n/pilot.ts';

/** Chapters 1–312 plus the twenty-chapter worlds that follow them. */
export const AUTHORED_JOURNEY:Readonly<Record<string,AuthoredLevel>>={...FIRST_CATALOGUE,...AUTHORED_WORLD_LEVELS};
/** These chapters never had a generated revision 1; the authored board is their only board. */
export const isAuthoredOnly=(id:string)=>Object.hasOwn(AUTHORED_WORLD_LEVELS,id);
// These six revision-2 boards were already saved by the earlier pilot. A revision
// identifies one immutable board; the full catalogue must never replace them.
export const LEGACY_REVISION_TWO_IDS=new Set(['ufuk-gok-1','ufuk-gok-2','ufuk-gok-3','ufuk-gok-4','ufuk-gok-5','ufuk-gok-6']);
export const authoredRevision=(id:string):2|3=>LEGACY_REVISION_TWO_IDS.has(id)?3:2;
export const isAuthoredRevision=(id:string,revision=1)=>!!AUTHORED_JOURNEY[id]&&(revision===authoredRevision(id)||revision===1&&isAuthoredOnly(id));
export function authoredBoard(id:string):Puzzle|undefined {const level=AUTHORED_JOURNEY[id];return level?levelBoard(level):undefined;}
export function levelBoard(level:{grid:readonly string[];placements:readonly (readonly [string,number,number,number,number])[]}):Puzzle {
 const grid=level.grid.map(row=>[...row]);
 const targets:Target[]=level.placements.map(([text],group)=>({id:group+'.0',text,label:text,group}));
 const placements:Placement[]=level.placements.map(([,r,c,y,x],index)=>({...targets[index]!,a:[r,c],b:[y,x]}));
 return {version:2,authored:true,size:Math.max(grid.length,grid[0]!.length),grid,targets,placements};
}

/** The opening world teaches: across, crossing, backwards, first letter only. */
const OPENING=PILOT?PILOT.worlds[0]!.id:'uzay';
export const authoredLesson:Readonly<Record<string,string>>={
 [OPENING+'-2']:'Kelimeleri çapraz da çizebilirsin.',
 [OPENING+'-3']:'Bir harf iki kelimede birden kullanılabilir.',
 [OPENING+'-4']:'Kelimeler ters yönde de saklanır.',
 [OPENING+'-5']:RULES_COPY.initial
};
