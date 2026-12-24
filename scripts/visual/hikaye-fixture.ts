// The language's five stories, all finished: the album shows their pieces.
import {LIVING_STORIES} from '../../lib/game/story-content.ts';
import {journeyBoard} from '../../lib/game/content.ts';
import {cleanSave} from '../../lib/game/progress.ts';

process.stdout.write(JSON.stringify(Object.fromEntries(LIVING_STORIES.map(story=>{
  const board=journeyBoard(story);
  return ['route:'+story.id,cleanSave({strokes:board.placements,hints:0,elapsed:60,complete:true,stars:3},board)];
}))));
