/** 20 bölümlük yeni dünyaların zorluk tablosu (53. dünyadan sonra). Sınırlar ve yön kuralları eski tablodan gelir; yalnız dünya içi eğri yenidir.
 *  1–6 ısınma, 7–12 orta, 13–18 zor, 19 final, 20 kutlama (gizli kelime yok). Bilmece bölümleri zincirin dışındadır. */
export const BOLUM=20,ESKI_BOLUM=312,ILK_DUNYA=53;
export const bolumNo=(dunya,sira)=>ESKI_BOLUM+(dunya-ILK_DUNYA)*BOLUM+sira;
//            1      2      3      4      5       6       7       8       9       10      11      12      13      14      15      16      17      18      19      20
const EGRI=[[9,2],[9,2],[9,3],[9,3],[10,3],[10,3],[10,4],[11,3],[11,3],[11,4],[11,4],[11,4],[12,4],[12,4],[12,4],[12,5],[12,5],[12,5],[12,6],[10,0]];
const YON={8:[3,4,2,3,2,5],9:[3,4,2,4,2,6],10:[3,5,2,4,2,6],11:[4,5,3,4,2,6],12:[4,6,3,5,2,7]};
export function hedef20(sira,bilmece){
 let [words,hidden]=EGRI[sira-1];if(bilmece){words=8;hidden=0;}
 const [caprazAz,caprazCok,tersAz,tersCok,yonCok,yonAz]=YON[words];const buyuk=sira===10||sira>=13;
 return {tier:sira<=6?'kolay':sira<=12?'orta':sira<=18?'zor':sira===19?'final':'kutlama',C:buyuk&&!bilmece?9:8,R:9,words,hidden,dirs:'hepsi',maxCross:null,crossMin:Math.floor(words/3),
  yon:{caprazAz,caprazCok,tersAz,tersCok,yonCok,yonAz},zincir:!bilmece&&sira<20};}
