/** Zorluk dalgası: her bölümün hedef puanı (araclar/zorluk-tablosu.mjs puanı). Tahtalar, cevaplar ve kayıtlar değişmez; hedefe yalnız
 *  gizli kelime sayısıyla yaklaşılır (biri 4 puan). İki şey üst üste biner:
 *  - YOL: dünyanın ortalaması. 13. dünyadan 73. dünyaya hiç düşmeden yükselir. Yirmi bölümlük dünyalar 53'te başlar; ilk kez uzun bir
 *    dünyaya giren oyuncu için eğri orada bir basamak rahatlar ve yeniden yükselir.
 *  - DALGA: dünyanın içi. Rahat açılış, bilmeceden ve zor bölümden sonra nefes, finalde zirve.
 *  1–12. dünya öğretme bölgesidir, tablodaki sayılar zaten yükselir: dokunulmaz. null: bilmece ya da kutlama. */
const YIRMI=[-31,-25,-19,null,-17,-11,-8,8,null,-4,1,6,19,null,10,20,4,18,29,null];
const ALTI=[-20,-12,null,2,14,18];
export const ILK=13;
export const yol=dunya=>dunya<53?127+(dunya-13)*8/39:131+(dunya-53)*8/20;
export function hedef(dunya,sira){
 if(dunya<ILK)return null;
 const fark=(dunya<53?ALTI:YIRMI)[sira-1]??null;
 return fark===null?null:yol(dunya)+fark;
}
/** Bu yerlerde sayı azalabilir: açılış ve finalden önceki nefes. Başka hiçbir bölüm eskisinden kolay olmaz. */
export const rahat=(dunya,sira)=>sira===1||dunya>=53&&[2,5,10,15,17].includes(sira);
