import * as specialBoards from '../lib/game/special-boards.ts';
import * as difficultyWave from '../lib/game/difficulty-wave.ts';
import * as rackRows from '../lib/game/rack-rows.ts';
import * as collectionOwner from '../lib/game/collection-owner.ts';
import * as language from '../lib/i18n/language.ts';

/** Modules every hand-loaded play screen needs. The rules are the real ones; the drawings of the three
 * special boards are left out, because an ordinary board never shows them. */
export const playModules:Readonly<Record<string,unknown>>={
 '@/lib/game/browser-compat':{},'@/lib/game/collection-owner':collectionOwner,'@/lib/game/special-boards':specialBoards,'@/lib/game/difficulty-wave':difficultyWave,'@/lib/game/rack-rows':rackRows,'@/lib/i18n/language':language,
 './SpecialBoards':{useRisingBoard:()=>null,BalloonLift:()=>null,IceSheet:()=>null,LanternVeil:()=>null},
 './HintMoment':{HintMoment:()=>null},
};
