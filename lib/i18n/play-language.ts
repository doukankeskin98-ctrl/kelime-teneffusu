import {t} from './index.ts';
import {LANGUAGE,LANGUAGES,type Language} from './language.ts';
/** Sent along when this player opens a game against others: the words come in the language the game is in.
 * Turkish sends nothing, so an older server and an older phone keep understanding each other. */
export const IN_LANGUAGE:{language?:Language}=LANGUAGE==='tr'?{}:{language:LANGUAGE};
export const LANGUAGE_QUERY=LANGUAGE==='tr'?'':'&language='+LANGUAGE;
/** The name of the language a friend's board is in, when it is not the language of this phone. */
export const foreignLanguage=(language:Language='tr'):string|undefined=>language===LANGUAGE?undefined:LANGUAGES.find(l=>l.id===language)?.name;
/** Names belong to the players and are never translated, except those the server writes when a name is gone or hidden. */
const STAND_INS=['Silinen oyuncu','Bir kelime avcısı','Oyuncu'];
export const playerName=(name:string)=>STAND_INS.includes(name)?t(name):name;
