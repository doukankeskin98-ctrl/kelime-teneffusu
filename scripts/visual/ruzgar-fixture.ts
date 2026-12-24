// The first wind chapter of the language (KT_DIL): its number, where the first word lies, and where the
// second one lies once the wind has turned the page over.
import {journeyBoard} from '../../lib/game/content.ts';
import {specialBoard,windCell} from '../../lib/game/special-boards.ts';
import {todaysChapters} from '../../lib/game/word-jar.ts';
const level=todaysChapters().find(c=>specialBoard(c.chapter.id)==='ruzgar')!,board=journeyBoard(level.chapter);
const [first,second]=board.placements,rows=board.grid.length,columns=board.grid[0]!.length;
process.stdout.write(JSON.stringify({number:level.number,first:[first!.a,first!.b],second:[windCell(second!.a,rows,columns,1),windCell(second!.b,rows,columns,1)]}));
