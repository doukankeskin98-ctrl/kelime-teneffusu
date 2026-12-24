/** Where each dated world is on the painted maps, and its short name for a stamp. Presentation
 * only: a world without an entry keeps working and simply waits on the "yola çıkmadan önce" page. */
export type MapRegion='avrupa'|'amerika'|'asya';
export interface WorldPlace {name:string;region:MapRegion;/** Percent of the map picture. */x:number;y:number}
export const MAP_REGIONS:readonly {id:MapRegion;label:string}[]=[
 {id:'avrupa',label:'Avrupa'},{id:'amerika',label:'Amerika'},{id:'asya',label:'Asya'},
];
export const mapImage=(region:MapRegion)=>`/art/maps/${region}-v1.webp`;
export const WORLD_PLACES:Readonly<Record<string,WorldPlace>>={
 'amsterdam-bahar':{name:'Amsterdam',region:'avrupa',x:40,y:38},
 'serengeti-goc':{name:'Serengeti',region:'asya',x:13,y:63},
 'toskana-hasat':{name:'Toskana',region:'avrupa',x:48,y:59},
 'izlanda-ates-buz':{name:'İzlanda',region:'avrupa',x:11,y:23},
 'sahra-bin-yildiz':{name:'Sahra',region:'avrupa',x:33,y:85},
 'amazon-kalbi':{name:'Amazon',region:'amerika',x:66,y:59},
 'bali-sabah-sisi':{name:'Bali',region:'asya',x:72,y:67},
 'londra-bes-cayi':{name:'Londra',region:'avrupa',x:19,y:37},
 'rio-karnaval':{name:'Rio',region:'amerika',x:83,y:74},
 'alpler-ilk-kar':{name:'Alpler',region:'avrupa',x:60,y:48},
 'istanbul-vapur':{name:'İstanbul',region:'avrupa',x:72,y:59},
 'kyoto-sonbahar':{name:'Kyoto',region:'asya',x:86,y:37},
 'nil-gun-batimi':{name:'Nil',region:'avrupa',x:80,y:84},
 'newyork-yilbasi':{name:'New York',region:'amerika',x:54,y:33},
 'paris-aksamustu':{name:'Paris',region:'avrupa',x:27,y:50},
 'kapadokya-balon':{name:'Kapadokya',region:'avrupa',x:87,y:67},
 'mercan-denizi':{name:'Mercan Denizi',region:'asya',x:88,y:75},
 'jaipur-renk-bayrami':{name:'Jaipur',region:'asya',x:41,y:44},
 'endulus-yaz-gecesi':{name:'Endülüs',region:'avrupa',x:15,y:66},
 'peru-gunes-senligi':{name:'Peru',region:'amerika',x:53,y:69},
 'yorunge-safak':{name:'Yörünge',region:'amerika',x:80,y:9},
 'rize-yagmur-sonrasi':{name:'Rize',region:'asya',x:19,y:35},
 'norvec-uzun-gece':{name:'Norveç',region:'avrupa',x:58,y:18},
 'santorini-mavi-saat':{name:'Santorini',region:'avrupa',x:69,y:71},
 'madagaskar-lemur':{name:'Madagaskar',region:'asya',x:18,y:75},
 'mogolistan-dortnala':{name:'Moğolistan',region:'asya',x:55,y:29},
 'meksika-kelebek':{name:'Meksika',region:'amerika',x:28,y:47},
 'antarktika-beyaz-yaz':{name:'Antarktika',region:'amerika',x:65,y:93},
};
export const worldPlace=(worldId:string):WorldPlace|undefined=>WORLD_PLACES[worldId];
