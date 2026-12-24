import type {ArenaLanguage} from './arena-languages.ts';
import {progressBytes} from './progress-codec.ts';
import {PROGRESS_MAX_BYTES} from './progress-limits.ts';
import {GameError,type Database} from './server.ts';

export interface LanguageSave {data:Record<string,unknown>|null;revision:number}
/** The journey of a player in another language. The server does not know the boards of those languages, so it never
 * reads or merges the save: the phone does, and says which revision it merged with. A save written by another device
 * in between is never lost: the write is refused and that save comes back with the refusal. */
export class LanguageSaves {
 constructor(private db:Database,private clock:()=>number=Date.now){}
 async read(userId:string,language:ArenaLanguage):Promise<LanguageSave>{
  const row=await this.db.prepare('SELECT data,revision FROM language_saves WHERE user_id=? AND language=?').bind(userId,language).first<{data:string;revision:number}>();
  return row?{data:JSON.parse(row.data) as Record<string,unknown>,revision:row.revision}:{data:null,revision:0};
 }
 /** `saved` is false when `revision` is no longer the newest one; the answer then holds the newest save. */
 async save(userId:string,language:ArenaLanguage,raw:unknown,revision:unknown):Promise<LanguageSave&{saved:boolean}>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||typeof revision!=='number'||!Number.isSafeInteger(revision)||revision<0)throw new GameError('Kayıt biçimi doğrulanamadı. Mevcut kayıt değiştirilmedi.',400);
  const data=JSON.stringify(raw);
  if(progressBytes(data)>PROGRESS_MAX_BYTES)throw new GameError('Kayıt eşitleme sınırına ulaşıldı. Mevcut bulut kaydın değiştirilmedi.',413);
  const now=this.clock(),write=revision===0
   ?this.db.prepare('INSERT OR IGNORE INTO language_saves(user_id,language,data,revision,updated) VALUES(?,?,?,1,?)').bind(userId,language,data,now)
   :this.db.prepare('UPDATE language_saves SET data=?,revision=revision+1,updated=? WHERE user_id=? AND language=? AND revision=?').bind(data,now,userId,language,revision);
  if((await write.run()).meta.changes)return {saved:true,data:raw as Record<string,unknown>,revision:revision+1};
  return {saved:false,...await this.read(userId,language)};
 }
}
