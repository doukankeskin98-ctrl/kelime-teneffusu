/** Zorluk dalgası: hangi bölümde kaç kelime yalnız ilk harfiyle görünür. Tahtalar, cevaplar ve kayıtlar değişmez.
 *  Bir dünya rahat başlar, bilmeceden ya da zor bölümden sonra nefes aldırır, finalde zirve yapar; dünyalar ilerledikçe zirveler yükselir.
 *  null: bu bölüme dalga dokunmaz (bilmece, kutlama ya da tablodaki sayı zaten doğru). */
const YIRMI=[
 //        1 2 3 4    5 6 7 8 9    10 11 12 13 14   15 16 17 18 19 20
 {son:59,g:[1,2,3,null,2,3,3,5,null,3,4,4,6,null,4,6,2,5,7,null]},
 {son:66,g:[1,2,4,null,2,3,4,5,null,3,4,5,6,null,4,6,2,6,7,null]},
 {son:73,g:[2,3,4,null,3,4,4,6,null,4,5,5,7,null,5,7,3,5,7,null]},
];
const ALTI=[
 {ilk:27,son:36,g:[1,3,null,4,5,5]},
 {ilk:37,son:44,g:[2,4,null,5,5,6]},
 {ilk:45,son:52,g:[2,4,null,5,6,7]},
];
export function dalga(dunya,sira){
 if(dunya>=53)return (YIRMI.find(x=>dunya<=x.son)??YIRMI.at(-1)).g[sira-1]??null;
 return ALTI.find(x=>dunya>=x.ilk&&dunya<=x.son)?.g[sira-1]??null;
}
