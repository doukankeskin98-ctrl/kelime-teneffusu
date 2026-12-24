/** 20 bölümlük yeni dünyaların zorluk tablosu (53. dünyadan sonra). Sınırlar ve yön kuralları eski tablodan gelir; yalnız dünya içi eğri yenidir.
 *  1–6 ısınma, 7–12 orta, 13–18 zor, 19 final, 20 kutlama (gizli kelime yok). Bilmece bölümleri zincirin dışındadır. */
export const BOLUM=20,ESKI_BOLUM=312,ILK_DUNYA=53;
export const bolumNo=(dunya,sira)=>ESKI_BOLUM+(dunya-ILK_DUNYA)*BOLUM+sira;
//            1      2      3      4      5       6       7       8       9       10      11      12      13      14      15      16      17      18      19      20
const EGRI=[[9,2],[9,2],[9,3],[9,3],[10,3],[10,3],[10,4],[11,3],[11,3],[11,4],[11,4],[11,4],[12,4],[12,4],[12,4],[12,5],[12,5],[12,5],[12,6],[10,0]];
// 67. dünyadan sonra dünyanın ortası ve sonu 1 gizli kelime daha ister (53–66'da ortalama 3,0'a düşmüştü; yayımlanan tahtalar değişmez).
const GIZLI_67=[2,2,3,3,3,4,4,4,4,5,5,5,5,5,5,6,6,6,6,0];
// 74. dünyadan sonra kelime sayısı daha erken 12'ye çıkar, 8. bölümden sonra tahta 9×9'dur (oyuncu o ana kadar 700'den çok bölüm bitirmiştir).
const KELIME_74=[10,10,10,8,11,11,11,12,8,12,12,12,12,8,12,12,12,12,12,10];
const YON={8:[3,4,2,3,2,5],9:[3,4,2,4,2,6],10:[3,5,2,4,2,6],11:[4,5,3,4,2,6],12:[4,6,3,5,2,7]};
// Mevsim takvimi (900 ve sonrası): 16 pencere. Yeni başlayan da açabilsin diye 8 kelimeyle başlar, 15. pencerede 11'e çıkar; 16. pencere kutlama.
export const MEVSIM_ILK=900;
const EGRI_MEVSIM=[[8,0],[8,0],[8,1],[8,0],[9,1],[9,1],[9,2],[9,2],[8,0],[10,2],[10,2],[10,3],[8,0],[11,3],[11,3],[10,0]];
export function hedef20(sira,bilmece,dunya){
 if(!Number.isInteger(dunya))throw new Error('hedef20: dünya numarası gerekli');
 if(dunya>=MEVSIM_ILK)return mevsimHedef(sira,bilmece);
 let [words,hidden]=EGRI[sira-1];if(dunya>=67)hidden=GIZLI_67[sira-1];if(dunya>=74)words=KELIME_74[sira-1];if(bilmece){words=8;hidden=0;}
 const [caprazAz,caprazCok,tersAz,tersCok,yonCok,yonAz]=YON[words];const buyuk=dunya>=74?sira===8||sira>=10:sira===10||sira>=13;
 return {tier:sira<=6?'kolay':sira<=12?'orta':sira<=18?'zor':sira===19?'final':'kutlama',C:buyuk&&!bilmece?9:8,R:9,words,hidden,dirs:'hepsi',maxCross:null,crossMin:Math.floor(words/3),
  yon:{caprazAz,caprazCok,tersAz,tersCok,yonCok,yonAz},zincir:!bilmece&&sira<20};}
function mevsimHedef(sira,bilmece){
 const satir=EGRI_MEVSIM[sira-1];if(!satir)throw new Error('mevsim: pencere 1–16 olmalı');
 let [words,hidden]=satir;if(bilmece){words=8;hidden=0;}
 const [caprazAz,caprazCok,tersAz,tersCok,yonCok,yonAz]=YON[words];
 return {tier:sira===16?'kutlama':sira<=5?'kolay':sira<=11?'orta':'zor',C:sira>=14?9:8,R:9,words,hidden,dirs:'hepsi',maxCross:null,crossMin:Math.floor(words/3),
  yon:{caprazAz,caprazCok,tersAz,tersCok,yonCok,yonAz},zincir:!bilmece&&sira<16};}
