// Prints a valid local save whose next chapter is N: every earlier chapter is finished on the
// board it is played on today. Only for recording the word celebrations; no player save is read.
import {authoredBoard,authoredRevision} from '../../lib/game/authored-journey.ts';
import {journeyBoard} from '../../lib/game/content.ts';
import {EXPEDITIONS} from '../../lib/game/discovery.ts';
import {MECHANIC_GUIDES} from '../../lib/game/journey-flow.ts';
import {MAIN_JOURNEY} from '../../lib/game/main-journey.ts';
import {cleanSave,emptyProgress} from '../../lib/game/progress.ts';
import {encodeProgress} from '../../lib/game/progress-codec.ts';

const number=Number(process.argv[2]??5);
if(!Number.isInteger(number)||number<1||number>MAIN_JOURNEY.length)throw new Error('Bölüm 1–'+MAIN_JOURNEY.length+' arasında olmalı');
const progress={...emptyProgress(),sound:false,tutorialDone:true,guideDone:true as const,welcomedWorlds:EXPEDITIONS.map(world=>world.id),mechanicGuides:[...MECHANIC_GUIDES]};
for(const {chapter} of MAIN_JOURNEY.slice(0,number-1)){
 const authored=authoredBoard(chapter.id),board=authored??journeyBoard(chapter);
 progress.saves['route:'+chapter.id]=cleanSave({...(authored?{revision:authoredRevision(chapter.id)}:{}),strokes:board.placements,hints:0,elapsed:20,complete:false,stars:0},board);
}
// Long journeys are stored compact, exactly as the game stores them (the verbose form has a size cap).
process.stdout.write(JSON.stringify({number,progress:number>312?JSON.parse(encodeProgress(progress)):progress}));
