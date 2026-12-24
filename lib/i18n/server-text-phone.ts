import catalogue from './catalogue.json' with {type:'json'};
import {t} from './index.ts';
import {LANGUAGE} from './language.ts';
import {playerName} from './play-language.ts';
/** A sentence of a newer server that this build has no words for is never shown in a language the player did not choose. */
export function serverText(message:string):string{
 const taken=/^Bu kelimeyi (.+) kaptı\.$/u.exec(message);if(taken)return t('Bu kelimeyi {0} kaptı.',playerName(taken[1]!));
 if(LANGUAGE==='tr'||!message||Object.hasOwn(catalogue,message.trim()))return t(message);
 return t('İşlem tamamlanamadı. Tekrar dene.');
}
