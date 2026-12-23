// The first import of the game: the saves of a trial language are set apart before any other module can read them.
import {LANGUAGE,LANGUAGE_KEY} from '@/lib/i18n/language';
import {separateSaves} from '@/lib/platform/language-storage';
document.documentElement.lang=LANGUAGE;
if(!separateSaves()){try{localStorage.removeItem(LANGUAGE_KEY);}catch{/* Turkish is what an unreadable choice means. */}location.reload();}
