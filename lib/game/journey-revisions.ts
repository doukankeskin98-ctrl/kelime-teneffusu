import {journeyById,type Journey} from './content.ts';
import {AUTHORED_JOURNEY,authoredRevision,isAuthoredOnly,isAuthoredRevision} from './authored-journey.ts';
import {CONTENT_REVISION_TWO,authoredJourneyEnabled} from './progress-rollout.ts';
import type {Progress,SavedLevel} from './progress.ts';

/** Pilot catalogue, never substituted for released revision 1. These are not live
 * until the full route/editorial and physical-device acceptance is recorded. */
type RevisionDraft=Pick<Journey,'title'|'words'|'size'|'difficulty'|'note'> & Pick<Partial<Journey>,'clues'>;
export const JOURNEY_REVISION_TWO:Record<string,RevisionDraft>={
 'ufuk-gok-1':{title:'Yıldızın içinden',words:['ÇEKİRDEK','KATMAN','YAKIT','ISI','IŞIN'],size:8,difficulty:'Rahat',note:'Yıldızın merkezinden yayılan ışığa uzan.'},
 'ufuk-gok-2':{title:'Yıldız ışığı',words:['TAYF','DALGA','RENK','PARLAK','SÖNÜK'],size:8,difficulty:'Dengeli',note:'Tayf, ışığın renklere ayrılmış görünümüdür.'},
 'ufuk-gok-3':{title:'Uzaklığı ölçmek',words:['AÇI','ÖLÇÜM','MESAFE','KONUM','HESAP','ÜÇGEN'],size:9,difficulty:'Dengeli',note:'Farklı noktalardan bak, uzaklığın izini sür.'},
 'ufuk-gok-4':{title:'Yıldızın ömrü',words:['BULUT','ÇÖKÜŞ','FÜZYON','DEV','CÜCE','KALINTI'],size:9,difficulty:'Dengeli',note:'Tanımı oku, cevabı yıldızların arasında bul.',clues:{BULUT:'Yıldız doğurabilen gaz ve toz topluluğu.','ÇÖKÜŞ':'Yerçekimi etkisiyle içe doğru büzülme.','FÜZYON':'Hafif atom çekirdeklerinin birleşmesi.',DEV:'Kırmızı ...: genişlemiş bir yıldız türü.','CÜCE':'Beyaz ...: yıldızdan kalan küçük, yoğun çekirdek.',KALINTI:'Bir oluşumdan geriye kalan.'}},
 'ufuk-gok-5':{title:'Gözlem hazırlığı',words:['TRİPOD','AYAR','NETLİK','SESSİZLİK','KARANLIK','SABIR'],size:9,difficulty:'Ustalık',note:'Gözlem için ortamını ve araçlarını hazırla.'},
 'ufuk-gok-6':{title:'Ufukta renkler',words:['ŞAFAK','GURUP','KIZILLIK','MAVİ','TURUNCU','ALACA'],size:9,difficulty:'Dengeli',note:'Gurup, Güneş’in ufukta batışıdır.'},
};
export function journeyRevision(id:string,revision:number=1):Journey|undefined{
 const legacy=journeyById(id);if(revision===1)return legacy;
 const authored=AUTHORED_JOURNEY[id];
 if(legacy&&isAuthoredRevision(id,revision)&&authored)return {...legacy,title:authored.band,words:authored.placements.map(p=>p[0]),size:Math.max(authored.grid.length,authored.grid[0]!.length),revision:authoredRevision(id),clues:authored.clues,difficulty:authored.tier==='kolay'||authored.tier==='kutlama'?'Rahat':authored.tier==='orta'?'Dengeli':'Ustalık'};
 const next=JOURNEY_REVISION_TWO[id];return legacy&&revision===2&&next?{...legacy,clues:undefined,...next,subtitle:'Gökyüzü Defteri',revision:2}:undefined;
}
export const savedRevision=(save:SavedLevel|undefined)=>save?.revision??1;
export function revisionSave(progress:Pick<Progress,'saves'|'revisionSaves'>,key:string,revision:number){
 const primary=progress.saves[key];return primary&&savedRevision(primary)===revision?primary:progress.revisionSaves?.[key]?.[revision];
}
/** A run captures this once. A later cloud response cannot replace its board.
 * A started chapter keeps the board it was started on. A finished one opens on today's board: playing it
 * again would otherwise show the four-word board of an earlier release for ever, and the earlier result
 * stays where it is (the saves of two boards are kept side by side and the better one counts). */
export function playableJourney(id:string,progress:Pick<Progress,'saves'>,enableRevisionTwo?:boolean){
 const saved=progress.saves['route:'+id],kept=savedRevision(saved);
 if(saved&&!saved.complete)return journeyRevision(id,kept);
 const eligible=isAuthoredOnly(id)||(enableRevisionTwo??(AUTHORED_JOURNEY[id]?authoredJourneyEnabled():CONTENT_REVISION_TWO));
 const today=eligible?(AUTHORED_JOURNEY[id]?authoredRevision(id):JOURNEY_REVISION_TWO[id]?2:1):1;
 return journeyRevision(id,Math.max(kept,today));
}
export const journeyPresentationKey=(journey:Journey)=>'route:'+journey.id+(journey.revision?'@'+journey.revision:'');
