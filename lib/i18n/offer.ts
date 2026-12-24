import {LANGUAGES,type TrialLanguage} from './language.ts';
/** The language a brand-new player may be asked about, from the languages of the phone. The game never
 * switches by itself: this only decides whether there is something to ask. */
export function offeredLanguage(preferred:readonly string[],timeZone=''):TrialLanguage|null{
 const tags=preferred.filter(tag=>/^[a-z]{2,3}(-|$)/i.test(tag));
 if(!tags.length||/-TR$/i.test(tags[0]!))return null;
 const known=tags.map(tag=>LANGUAGES.find(l=>l.id===tag.split('-')[0]!.toLowerCase())?.id).find(id=>id),offer=known??'en';
 if(offer==='tr')return null;
 // A phone in English that lives in Turkey is most likely in Turkish hands. The web view may report plain
 // "en-US" for it and leave Turkish out of the list, so the clock is asked as well.
 return offer==='en'&&/^(Europe\/Istanbul|Asia\/Istanbul|Turkey)$/.test(timeZone)?null:offer;
}
