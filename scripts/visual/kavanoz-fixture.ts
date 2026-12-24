// The first chapters with a jar word on their board: chapter number, word and its two ends (KT_DIL picks the language).
import {journeyBoard} from '../../lib/game/content.ts';
import {isCell,type Cell} from '../../lib/game/engine.ts';
import {jarWord,todaysChapters} from '../../lib/game/word-jar.ts';
const out:{number:number;word:string;a:Cell;b:Cell}[]=[];
for(const {number,chapter} of todaysChapters().slice(10,60)){
 const board=journeyBoard(chapter);if(chapter.clues)continue;
 search:for(let r=0;r<board.grid.length;r++)for(let c=0;c<board.grid[r]!.length;c++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]] as const)for(let k=7;k>2;k--){
  const b:Cell=[r+dr*k,c+dc*k];if(!isCell(b,board.size))continue;const word=jarWord(board,[r,c],b);if(word){out.push({number,word,a:[r,c],b});break search;}}
}
process.stdout.write(JSON.stringify(out));
