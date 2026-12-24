import * as specialBoards from '../lib/game/special-boards.ts';
import * as difficultyWave from '../lib/game/difficulty-wave.ts';
import * as rackRows from '../lib/game/rack-rows.ts';
import * as collectionOwner from '../lib/game/collection-owner.ts';
import * as language from '../lib/i18n/language.ts';
import * as playLanguage from '../lib/i18n/play-language.ts';
import * as modeText from '../lib/game/mode-text.ts';
import * as nudge from '../lib/game/nudge.ts';
import * as wordJar from '../lib/game/word-jar.ts';
import * as welcomeBack from '../lib/game/welcome-back.ts';

/** Tests look at the result, not at the frame it waits for; tests/after-frame.test.ts covers the waiting itself. */
export const instantFrame={afterFrame:(run:()=>void)=>{run();return ()=>{};},writeTogether:(write:()=>void)=>write()};

/** Modules every hand-loaded play screen needs. The rules are the real ones; the drawings of the four
 * special boards are left out, because an ordinary board never shows them. */
export const playModules:Readonly<Record<string,unknown>>={
 '@/lib/game/browser-compat':{},'@/lib/game/after-frame':instantFrame,'@/lib/game/collection-owner':collectionOwner,'@/lib/game/nudge':nudge,'@/lib/game/mode-text':modeText,'@/lib/game/word-jar':wordJar,'@/lib/game/welcome-back':welcomeBack,'@/lib/game/special-boards':specialBoards,'@/lib/game/difficulty-wave':difficultyWave,'@/lib/game/rack-rows':rackRows,'@/lib/i18n/language':language,'@/lib/i18n/play-language':playLanguage,
 './SpecialBoards':{useRisingBoard:()=>null,useWindBoard:()=>null,BalloonLift:()=>null,WindGust:()=>null,IceSheet:()=>null,LanternVeil:()=>null},
 './ModeStrip':{ModeStrip:'ModeStrip'},'./RowStars':{RowStars:'RowStars'},
 './HintMoment':{HintMoment:()=>null},
};
