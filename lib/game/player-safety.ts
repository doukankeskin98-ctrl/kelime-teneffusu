import type {Database} from './server.ts';
/** This small filter only rejects explicit terms; reports and human review remain necessary.
 * Players of every language meet in the same friend lists and races, so each term counts in all of them. */
// Whole words only: inside a longer word they are harmless (Dominique, Scunthorpe, Dickinson, Repute).
const WORDS=new RegExp('(?:^|[^a-z])(?:'+['cunt','twat','cock','dick','pussy','fag','coon','kike','nazi','kkk','rape','rapist','porn','porno','pedo','neger','kanake','fotze','ficker','puta','puto','polla','verga','cono','marica','pute','pede','nique','salaud','merde','bite','yarak','sikik','siktin','ibne','amk','yavsak','got veren'].join('|')+')(?:$|[^a-z])');
// A colour, a river or two initials beside another word (Río Negro, P. D. James); an insult when it is the whole name.
const ALONE=/^\W*(?:negro|negra|negre|pd)\W*$/;
// Long enough to be meant wherever they stand.
const PARTS=/fuck|nigg(?:er|a)|faggot|whore|bitch|asshole|hitler|siegheil|arschloch|hurensohn|wichser|schlampe|missgeburt|gilipollas|hijo ?de ?puta|maricon|pendejo|cabron|mierda|connard|connasse|salope|encule|enfoire|putain|niquetamere|orospu|siktir|yarrak|amcik|aminako|pezevenk|kahpe|gavat|serefsiz/;
export function acceptablePlayerName(value:string){
 const text=value.normalize('NFKC').toLocaleLowerCase('tr-TR').replace(/[0134]/g,c=>({'0':'o','1':'i','3':'e','4':'a'}[c]!));
 // These two are ordinary letters without their Turkish marks (pic, got), so they are read as written.
 if(/(?:^|[^\p{L}])(?:piç|göt)(?:$|[^\p{L}])/u.test(text))return false;
 const plain=text.replaceAll('ı','i').normalize('NFD').replace(/\p{M}/gu,'').replace(/5|\$/g,'s').replace(/(.)\1{2,}/g,'$1')
  // F.u c-k: letters standing alone are read together.
  .replace(/(^|[^a-z])((?:[a-z][\s_.-]+){2,}[a-z])(?=$|[^a-z])/g,(_,before:string,run:string)=>before+run.replace(/[\s_.-]/g,''));
 return !WORDS.test(plain)&&!ALONE.test(plain)&&!PARTS.test(plain);
}
export async function blockedPair(db:Database,a:string,b:string){return !!await db.prepare('SELECT 1 FROM player_blocks WHERE (user_id=? AND blocked_id=?) OR (user_id=? AND blocked_id=?) LIMIT 1').bind(a,b,b,a).first();}
export async function blockedRoom(db:Database,ids:string[]){if(ids.length<2)return false;return !!await db.prepare("SELECT 1 FROM player_blocks WHERE user_id IN (SELECT value FROM json_each(?)) AND blocked_id IN (SELECT value FROM json_each(?)) LIMIT 1").bind(JSON.stringify(ids),JSON.stringify(ids)).first();}
export const safetyFailure=(e:unknown)=>String(e).includes('PLAYER_BLOCKED')?'Bu oyuncuyla aynı oyuna katılamazsın.':String(e).includes('PLAYER_ERASED')?'Bu oyuncu profili silindi. Yeni bir profille devam et.':null;
