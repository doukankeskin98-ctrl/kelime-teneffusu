// Every chapter title of the language with its measured width and whether it is a riddle (KT_DIL picks the language).
import {MAIN_JOURNEY} from '../../lib/game/main-journey.ts';
import {worldChapter} from '../../lib/game/world-presentation.ts';
import {titleStyle,titleWidth} from '../../lib/game/rack-rows.ts';
process.stdout.write(JSON.stringify(MAIN_JOURNEY.map(({number,chapter})=>{const title=worldChapter(chapter.id,chapter.revision)?.topic??chapter.title;return {number,title,em:titleWidth(title),style:titleStyle(title),clues:!!chapter.clues};})));
