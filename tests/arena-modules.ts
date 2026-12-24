import * as matchFeel from '../lib/game/match-feel.ts';
import * as playLanguage from '../lib/i18n/play-language.ts';
import * as serverText from '../lib/i18n/server-text.ts';

type Jsx=(type:unknown,props:Record<string,unknown>)=>unknown;
type Props=Record<string,unknown>;
/** The rooms around an Arena match for hand-loaded screens. The rules are the real ones. The entrance and the
 * private room keep their real words and callbacks as plain buttons; their drawing has its own tests. */
export const arenaModules=(jsx:Jsx):Readonly<Record<string,unknown>>=>{
 const button=(label:string,onClick:unknown,disabled:unknown=false)=>jsx('button',{children:label,onClick,disabled:!!disabled});
 const modal=(props:Record<string,unknown>,...children:unknown[])=>jsx('Modal',{...props,children});
 return {
  '@/lib/game/match-feel':matchFeel,...lobbyWords,'@/lib/game/phone-room':{phoneRoom:()=>null},'@/lib/platform/phone':{showPhoneRoom:async()=>undefined},
  './MatchVersus':{MatchVersus:'MatchVersus',ReactionTray:'ReactionTray',PlayerFace:'PlayerFace',ReactionFace:'ReactionFace'},
  './BirdState':{BirdState:'BirdState'},'./GameArt':{Bird:'Bird'},
  './ArenaEntrance':{ArenaEntrance:(p:Props)=>jsx('section',{children:[p['notice'],button('Hızlı eşleş',p['onQuick'],p['busy']||!p['online']),button('Dereceli düello',p['onDuel'],p['busy']||!p['online']),button('Özel oda',p['onRoom']),button('Sıralama',p['onRankings']),button('Kurallar',p['onRules']),p['preferences'],p['children']]})},
  './ArenaRooms':{PrivateRoomWindow:(p:Props)=>modal({title:'Özel oda',onClose:p['onClose']},p['preferences'],button('Özel oda aç',p['onCreate'],p['busy']||!p['online']),button('Odaya katıl',p['onJoin'])),
   RankingsWindow:(p:Props)=>modal({title:'Sıralama',onClose:p['onClose']}),ArenaRulesWindow:(p:Props)=>modal({title:'Arena kuralları',onClose:p['onClose'],match:p['match']}),useRankings:()=>({data:null,failed:false,retry(){}})},
 };
};
/** Words of the lobby, for the harnesses that load ArenaLobby.tsx by itself. */
export const lobbyWords:Readonly<Record<string,unknown>>={'@/lib/i18n/play-language':playLanguage,'@/lib/i18n/server-text':serverText};
/** Component names a shallow harness should open in place. */
export const ARENA_PARTS=['ArenaEntrance','PrivateRoomWindow','RankingsWindow','ArenaRulesWindow'];
