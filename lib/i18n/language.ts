/** The language is chosen once, before anything else is loaded; changing it restarts the game.
 * Only the phone build knows more than Turkish: the web game never sees this choice. */
export type Language='tr'|'en'|'de'|'es'|'fr';
export type TrialLanguage=Exclude<Language,'tr'>;
declare const __KT_LANGUAGES__:boolean|undefined;
export const LANGUAGE_CHOICE=typeof __KT_LANGUAGES__!=='undefined'&&__KT_LANGUAGES__;
export const LANGUAGE_KEY='kt-language-v1';
export const LANGUAGES:readonly {id:Language;name:string;locale:string}[]=[{id:'tr',name:'Türkçe',locale:'tr-TR'},{id:'en',name:'English',locale:'en-US'},{id:'de',name:'Deutsch',locale:'de-DE'},{id:'es',name:'Español',locale:'es-ES'},{id:'fr',name:'Français',locale:'fr-FR'}];
export const parseLanguage=(value:unknown):Language=>LANGUAGES.find(l=>l.id===value)?.id??'tr';
/** A trial language is only ever chosen by the player; the phone's own language does not switch the game. */
export const LANGUAGE:Language=(()=>{
 if(!LANGUAGE_CHOICE)return 'tr';
 try{return parseLanguage(localStorage.getItem(LANGUAGE_KEY));}catch{return 'tr';}
})();
export const LOCALE=LANGUAGES.find(l=>l.id===LANGUAGE)!.locale;
/** The other languages are a trial: the journey, its albums and the calendar, without an account or other players. */
export const TRIAL=LANGUAGE!=='tr';
