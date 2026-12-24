// The words of the first board in each side game, in the order the game asks for them.
import {LIVING_STORIES} from '../../lib/game/story-content.ts';
import {RIDDLE_CHAPTERS} from '../../lib/game/riddle-content.ts';
import {ACTIVE_THEMES} from '../../lib/game/catalog.ts';
import {journeyBoard,themeBoard,TUTORIAL} from '../../lib/game/content.ts';

const texts=(board:{targets:readonly {text:string}[]})=>board.targets.map(target=>target.text);
process.stdout.write(JSON.stringify({
 hikaye:LIVING_STORIES[0]!.steps.map(step=>step.word),bilmece:texts(journeyBoard(RIDDLE_CHAPTERS[0]!)),
 serbest:texts(themeBoard(ACTIVE_THEMES[0]!.id,0)),alistirma:texts(TUTORIAL),
}));
