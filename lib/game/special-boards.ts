import {exactLine,type Cell,type Puzzle,type Stroke} from './engine.ts';
import {READING_BLOCKED} from './board-quality.ts';
import {PILOT} from '../i18n/pilot.ts';
import {isAuthoredRevision} from './authored-journey.ts';

/** Four boards that play differently. Only what the player sees changes: the answers, their
 * coordinates, the save and the stars are those of an ordinary chapter, so a chapter finished before
 * this existed stays finished and an older copy of the game reads the same save.
 * - fener: the board is dark; light follows the finger and stays on every found word.
 * - buz: some words are under ice; finding a word next to them breaks it. They can be drawn while frozen.
 * - balon: a found word flies off and the letters above it come down.
 * - ruzgar: after every word the wind turns the page over, first sideways, then upside down. */
export type SpecialBoard='fener'|'buz'|'balon'|'ruzgar';
/** What a play screen needs to know: the kind, where the answers lie, and the words it may not freeze. */
export interface SpecialPlay {kind:SpecialBoard;placements:Puzzle['placements'];keepOpen:ReadonlySet<string>}
/** Nearly every world of the journey has at least one, each where its own chapter calls for it: the light goes
 * out in the forest at night, the wind blows over the olive road, the balloons go up at a fair. A new player
 * meets the first in the second world; after that there is one about every eight chapters, and the same
 * kind never comes twice in a row. A riddle chapter is never special: it has a twist of its own. */
const SPECIAL_CHAPTERS:Readonly<Record<string,SpecialBoard>>={
 'turkiye-kartpostal':'ruzgar', // 12 Doğudan batıya
 'ozgun-okul-5':'balon', // 17 Okul şenliği
 'hayvanlar-atlas-5':'fener', // 23 Vahşi doğa
 'lezzetler-atlas-5':'balon', // 29 Tatlı sofrası
 'muzik-atlas-5':'fener', // 35 Şarkının içinden
 'dunya-atlas-5':'ruzgar', // 41 Yeryüzünün izleri
 'bilim-atlas-4':'buz', // 46 Maddenin içinde
 'teknoloji-atlas-5':'balon', // 53 Dijital izler
 'ozgun-sokak-oyunlari-6':'fener', // 60 Saklambaç
 'futbol-atlas-5':'ruzgar', // 65 Golün yolları
 'basketbol-atlas-4':'fener', // 70 Olimpiyat yolu
 'ozgun-film-atolyesi-6':'balon', // 78 Gösterim zamanı
 'ozgun-tiyatro-5':'fener', // 83 Sahne düzeni
 'ozgun-oyku-5':'ruzgar', // 89 Hikâyenin akışı
 'mitoloji-atlas-4':'fener', // 94 Mitolojinin yerleri
 'kiyi-liman-5':'ruzgar', // 101 Yelken açılıyor
 'kiyi-carsi-5':'balon', // 107 Ekmek yapımı
 'kiyi-patika-5':'ruzgar', // 113 Küçük komşular
 'kiyi-fener-4':'fener', // 118 Herkes uyurken
 'doga-bahce-5':'ruzgar', // 125 Kokulu bitkiler
 'doga-dere-5':'balon', // 131 Dere canlıları
 'doga-kamp-5':'buz', // 137 Hava olayları
 'doga-gozlem-4':'fener', // 142 Gece sesleri
 'renkler-bahce-5':'ruzgar', // 149 Kırmızı ve mor meyveler
 'renkler-mutfak-6':'balon', // 156 Çorbalar
 'renkler-atolye-6':'fener', // 162 Takılar
 'renkler-muzik-6':'balon', // 168 Birlikte çalanlar
 'kesif-zanaat-4':'buz', // 172 Cam eşyalar
 'kesif-kitap-4':'fener', // 178 Okuma köşesi
 'kesif-yolculuk-4':'balon', // 184 Gökyüzünde yolculuk
 'kesif-zaman-4':'ruzgar', // 190 Mevsimlerin izleri
 'ufuk-ciftlik-6':'fener', // 198 Kiler kapları
 'ufuk-orman-6':'balon', // 204 Ağaç tepelerinde
 'ufuk-yagmur-2':'ruzgar', // 212 Rüzgârlar
 'ufuk-kamp-5':'fener', // 221 Kamp ateşi yanında
 'ufuk-ada-5':'ruzgar', // 227 Rüzgârla yol almak
 'ufuk-kent-4':'balon', // 232 Meydanda buluşma
 'ufuk-pazar-6':'buz', // 240 Kışlık alışveriş
 'ufuk-firin-5':'ruzgar', // 245 Üstüne serpilir
 'ufuk-sofra-6':'buz', // 252 Sofranın içecekleri
 'ufuk-ev-6':'fener', // 258 Çekmecede saklı
 'ufuk-bahcivan-6':'balon', // 264 Filizlenirken
 'ufuk-fotograf-6':'fener', // 270 Karanlık odada
 'ufuk-desen-2':'buz', // 278 Soğuk renkler
 'ufuk-dokuma-5':'ruzgar', // 287 Kumaş yüzeyleri
 'ufuk-deney-4':'fener', // 292 Işığı yakmak
 'ufuk-gok-5':'balon', // 299 Göklere yolculuk
 'ufuk-yol-6':'ruzgar', // 306 Gezginin notları
 'ufuk-kis-5':'buz', // 311 Buzun biçimleri
 'amsterdam-bahar-7':'ruzgar', // 319 Eski yel değirmeni
 'amsterdam-bahar-20':'balon', // 332 Kral Günü
 'serengeti-goc-6':'ruzgar', // 338 Otların arasında
 'serengeti-goc-17':'balon', // 349 Balonla savanın üstünde
 'toskana-hasat-3':'ruzgar', // 355 Servili yolda
 'toskana-hasat-12':'fener', // 364 Trüf mantarı peşinde
 'toskana-hasat-20':'balon', // 372 Hasat şenliği
 'izlanda-ates-buz-11':'buz', // 383 Buz mağarasında
 'izlanda-ates-buz-16':'fener', // 388 Uzun kış gecesi
 'sahra-bin-yildiz-7':'ruzgar', // 399 Kum fırtınası
 'sahra-bin-yildiz-19':'fener', // 411 Bin yıldızın altında
 'amazon-kalbi-5':'balon', // 417 Ormanın çatısında
 'amazon-kalbi-16':'fener', // 428 Gece yürüyüşünde
 'bali-sabah-sisi-6':'ruzgar', // 438 Sörf dersi
 'bali-sabah-sisi-17':'balon', // 449 Uçurtma yarışında
 'londra-bes-cayi-1':'ruzgar', // 453 Yağmura çıkarken
 'londra-bes-cayi-11':'balon', // 463 Oyuncakçı dükkânında
 'londra-bes-cayi-17':'fener', // 469 Perili köşkte tur
 'rio-karnaval-5':'ruzgar', // 477 Teleferikten bakınca
 'rio-karnaval-19':'balon', // 491 Karnaval gecesi
 'alpler-ilk-kar-10':'buz', // 502 Buz pistinde
 'alpler-ilk-kar-17':'ruzgar', // 509 Tipiye yakalanınca
 'istanbul-vapur-6':'fener', // 518 Kedilerin sokağı
 'istanbul-vapur-11':'balon', // 523 Hamam sefası
 'istanbul-vapur-16':'ruzgar', // 528 Lodos çıkınca
 'kyoto-sonbahar-5':'balon', // 537 Kâğıt katlarken
 'kyoto-sonbahar-15':'ruzgar', // 547 Hızlı trende
 'kyoto-sonbahar-20':'fener', // 552 Fenerler yakılınca
 'nil-gun-batimi-5':'ruzgar', // 557 Nehirde yelkenliyle
 'nil-gun-batimi-18':'fener', // 570 Piramitte ışık gösterisi
 'newyork-yilbasi-3':'buz', // 575 Parkta kış günü
 'newyork-yilbasi-10':'ruzgar', // 582 Asma köprüde yürüyüş
 'newyork-yilbasi-19':'balon', // 591 On, dokuz, sekiz...
 'paris-aksamustu-7':'ruzgar', // 599 Eyfel'e tırmanırken
 'paris-aksamustu-19':'fener', // 611 Işıklar yanarken
 'kapadokya-balon-3':'balon', // 615 Yavaşça yükselirken
 'kapadokya-balon-7':'fener', // 619 Yerin yedi kat altı
 'kapadokya-balon-13':'ruzgar', // 625 Güvercinlik Vadisi
 'kapadokya-balon-19':'balon', // 631 Gökyüzü balon dolunca
 'mercan-denizi-8':'fener', // 640 Gece dalışı
 'mercan-denizi-15':'balon', // 647 Balinaların şarkısı
 'jaipur-renk-bayrami-5':'ruzgar', // 657 Rüzgâr Sarayı
 'jaipur-renk-bayrami-12':'balon', // 664 Damda uçurtma günü
 'jaipur-renk-bayrami-20':'fener', // 672 Işık bayramı
 'endulus-yaz-gecesi-12':'ruzgar', // 684 Yelpaze dükkânında
 'endulus-yaz-gecesi-17':'buz', // 689 Soğuk çorba tarifi
 'peru-gunes-senligi-7':'ruzgar', // 699 İnka yolunda yürüyüş
 'yorunge-safak-2':'balon', // 714 Ağırlıksız ilk dakika
 'yorunge-safak-16':'fener', // 728 Acil durum tatbikatı
 'rize-yagmur-sonrasi-7':'ruzgar', // 739 Derede bot heyecanı
 'rize-yagmur-sonrasi-17':'balon', // 749 Bulut denizinin üstü
 'norvec-uzun-gece-1':'fener', // 753 Güneşin doğmadığı gün
 'norvec-uzun-gece-12':'buz', // 764 Buhardan buza
 'norvec-uzun-gece-19':'fener', // 771 Gökyüzü yeşile dönünce
 'santorini-mavi-saat-8':'ruzgar', // 780 Adanın yel değirmeni
 'santorini-mavi-saat-13':'balon', // 785 Atlantis'in izinde
 'santorini-mavi-saat-18':'fener', // 790 Açık hava sineması
 'madagaskar-lemur-6':'ruzgar', // 798 Sivri kayaların arası
 'madagaskar-lemur-13':'fener', // 805 Karanlıkta parlayan göz
 'madagaskar-lemur-20':'balon', // 812 Adada şenlik var!
 'mogolistan-dortnala-12':'ruzgar', // 824 Şarkı söyleyen kumlar
 'mogolistan-dortnala-16':'fener', // 828 Şimşekli bozkır gecesi
 'meksika-kelebek-2':'ruzgar', // 834 Uzun göç yolu
 'meksika-kelebek-12':'fener', // 844 Yer altı göllerinde
 'meksika-kelebek-19':'balon', // 851 Binlerce kelebek uçunca
 'antarktika-beyaz-yaz-12':'buz', // 864 Üç bin metre buz
 'antarktika-beyaz-yaz-16':'fener', // 868 Çadırda buz gecesi
};
/** The trial languages keep the ids of the Turkish worlds, but every chapter tells its own story there. */
const TRIAL_CHAPTERS:Readonly<Record<string,SpecialBoard>>={
 'amsterdam-bahar-12':'balon', // 12 A day in the park
 'amsterdam-bahar-18':'fener', // 18 Night on the canal
 'izlanda-ates-buz-2':'ruzgar', // 22 Black sand beach
 'izlanda-ates-buz-10':'buz', // 30 On the glacier
 'izlanda-ates-buz-20':'balon', // 40 New Year’s fireworks
 'kyoto-sonbahar-12':'ruzgar', // 52 Bullet train
 'kyoto-sonbahar-18':'fener', // 58 Lanterns at dusk
 'toskana-hasat-5':'ruzgar', // 65 The cypress road
 'toskana-hasat-18':'fener', // 78 Night of the fireflies
 'serengeti-goc-11':'balon', // 91 Balloon at sunrise
 'serengeti-goc-18':'fener', // 98 Night safari
 'paris-aksamustu-4':'ruzgar', // 104 Book by the river
 'paris-aksamustu-12':'balon', // 112 Gardens in the sun
 'paris-aksamustu-18':'ruzgar', // 118 Rainy rooftops
 'mercan-denizi-5':'fener', // 125 Sunken ship
 'mercan-denizi-9':'ruzgar', // 129 Surf lesson
 'mercan-denizi-18':'fener', // 138 Night dive
 'newyork-yilbasi-4':'ruzgar', // 144 Winter in Central Park
 'newyork-yilbasi-11':'buz', // 151 Ice skating
 'newyork-yilbasi-19':'balon', // 159 Times Square at midnight
 'nil-gun-batimi-5':'ruzgar', // 165 Camel ride
 'nil-gun-batimi-18':'fener', // 178 Under desert stars
 'yorunge-safak-2':'balon', // 182 Weightless
 'yorunge-safak-10':'ruzgar', // 190 The red planet
 'yorunge-safak-15':'fener', // 195 The secret of black holes
};
const CHAPTERS=PILOT?TRIAL_CHAPTERS:SPECIAL_CHAPTERS;
export const specialBoard=(chapterId?:string):SpecialBoard|undefined=>chapterId?CHAPTERS[chapterId]:undefined;
/** Only the board of today's journey: a half played older board keeps the plain look it started with. */
export const chapterSpecial=(chapter?:{id:string;revision?:number|undefined}|null):SpecialBoard|undefined=>chapter&&isAuthoredRevision(chapter.id,chapter.revision)?specialBoard(chapter.id):undefined;
/** Said before the chapter is opened, so the player can look forward to it. */
export const SPECIAL_NAMES:Readonly<Record<SpecialBoard,string>>={fener:'Fener',buz:'Buz',balon:'Balon',ruzgar:'Rüzgâr'};
export const specialChapterIds=Object.keys(CHAPTERS);

type Placed=Pick<Puzzle,'grid'|'size'|'placements'>;
const key=(r:number,c:number)=>r+','+c;
const cellsOf=(p:Pick<Stroke,'a'|'b'>,size:number):Cell[]=>exactLine(p.a,p.b,size)??[];

/* ---------- Buz ---------- */
const MOST_ICE=26;
/** Cells that start frozen. A frozen word always touches a word in the open, so the ice can always be
 * reached; a word whose letters are already kept from the player is never frozen as well. */
export function iceCells(board:Placed,keepOpen:ReadonlySet<string>=new Set()):Set<string>{
 const words=board.placements.map(p=>({id:p.id,cells:cellsOf(p,board.size)}));
 const near=(a:Cell[],b:Cell[])=>a.some(([r,c])=>b.some(([y,x])=>Math.abs(r-y)<=1&&Math.abs(c-x)<=1));
 const open=new Map(words.map(w=>[w.id,w])),frozen=new Set<string>();
 const covered=()=>{
  const free=new Set([...open.values()].flatMap(w=>w.cells.map(c=>key(...c))));
  return new Set(words.filter(w=>frozen.has(w.id)).flatMap(w=>w.cells.map(c=>key(...c))).filter(c=>!free.has(c)));
 };
 for(const word of words.filter(w=>!keepOpen.has(w.id)).sort((a,b)=>b.cells.length-a.cells.length)){
  if(frozen.size>=Math.floor(words.length/2))break;
  open.delete(word.id);frozen.add(word.id);
  const reachable=words.filter(w=>frozen.has(w.id)).every(w=>[...open.values()].some(o=>near(w.cells,o.cells)));
  if(!reachable||covered().size>MOST_ICE){frozen.delete(word.id);open.set(word.id,word);}
 }
 // Loose letters between two frozen ones freeze as well: the ice reads as sheets, not as a trace of the word.
 const ice=covered(),answers=new Set(words.flatMap(w=>w.cells.map(c=>key(...c)))),core=new Set(ice);
 for(let r=0;r<board.grid.length;r++)for(let c=0;c<board.grid[r]!.length;c++){
  if(answers.has(key(r,c))||ice.size>=MOST_ICE)continue;
  let beside=0;for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++)if(core.has(key(y,x)))beside++;
  if(beside>=2)ice.add(key(r,c));
 }
 return ice;
}
/** The ice that is still there: every found word breaks what lies on it and right beside it,
 * and a word reached that way is free from end to end. */
export function iceLeft(board:Placed,frozen:ReadonlySet<string>,found:readonly string[]):Set<string>{
 const ids=new Set(found);
 if(board.placements.every(p=>ids.has(p.id)))return new Set();
 const left=new Set(frozen);
 for(const p of board.placements)if(ids.has(p.id))for(const [r,c] of cellsOf(p,board.size))
  for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++)left.delete(key(y,x));
 // Ice breaks as a sheet: a word with one letter in the open comes free whole, and so does a word crossing it.
 const waiting=board.placements.filter(p=>!ids.has(p.id)).map(p=>cellsOf(p,board.size).map(c=>key(...c)));
 for(let broke=true;broke;){broke=false;for(const cells of waiting)if(cells.some(c=>left.has(c))&&cells.some(c=>frozen.has(c)&&!left.has(c))){for(const c of cells)left.delete(c);broke=true;}}
 return left;
}

/* ---------- Balon ---------- */
export interface RisingBoard {
 grid:string[][];
 /** Where a letter of the original board is now; nothing once it has flown off. */
 toView:(cell:Cell)=>Cell|null;
 /** The original cell of the letter shown here; nothing for open sky. */
 fromView:(cell:Cell)=>Cell|null;
 /** How many rows a shown letter came down since the previous word. */
 fell:ReadonlyMap<string,number>;
}
const DIRECTIONS=[[0,1],[1,0],[1,1],[1,-1]] as const;
/** The board after these words flew off, in the order they were found. Words still to be found are
 * rigid (crossing words move together), so each stays one straight line whatever the order; loose
 * letters fall alone. Down is always down on the screen, also on a turned board. */
export function risingBoard(board:Placed,found:readonly string[],turned=false):RisingBoard{
 const rows=board.grid.length,columns=board.grid[0]?.length??0,down=turned?-1:1;
 const at:(Cell|null)[][]=board.grid.map((row,r)=>row.map((_,c):Cell=>[r,c]));
 const words=new Map(board.placements.map(p=>[p.id,cellsOf(p,board.size).map(c=>key(...c))]));
 const inside=(r:number,c:number)=>r>=0&&r<rows&&c>=0&&c<columns;
 let fell=new Map<string,number>();
 const settle=()=>{
  // Words that share a letter are one piece; every other letter is a piece of its own.
  const owner=new Map<string,string>(),join=(from:string,to:string)=>{for(const [cell,id] of owner)if(id===from)owner.set(cell,to);};
  for(const [id,cells] of words){const met=new Set(cells.map(c=>owner.get(c)).filter(x=>x!==undefined));for(const other of met)join(other,id);for(const c of cells)owner.set(c,id);}
  const pieces=new Map<string,Cell[]>();
  const collect=()=>{pieces.clear();for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(!cell)continue;const id=owner.get(key(...cell))??'·'+key(...cell);const list=pieces.get(id);if(list)list.push([r,c]);else pieces.set(id,[[r,c]]);}};
  const start=new Map<string,number>();for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(cell)start.set(key(...cell),r);}
  for(let moved=true;moved;){
   moved=false;collect();
   for(const cells of [...pieces.values()].sort((a,b)=>down*(Math.max(...b.map(([r])=>down*r))-Math.max(...a.map(([r])=>down*r)))*down)){
    const own=new Set(cells.map(c=>key(...c)));
    if(!cells.every(([r,c])=>inside(r+down,c)&&(own.has(key(r+down,c))||!at[r+down]![c])))continue;
    const letters=cells.map(([r,c])=>at[r]![c]!);
    for(const [r,c] of cells)at[r]![c]=null;
    cells.forEach(([r,c],i)=>{at[r+down]![c]=letters[i]!;});
    moved=true;
   }
  }
  fell=new Map();
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(!cell)continue;const by=Math.abs(r-start.get(key(...cell))!);if(by)fell.set(key(r,c),by);}
 };
 /** Fallen loose letters meet new neighbours: one that would complete a banned word flies off too. */
 const clean=()=>{
  const kept=new Set([...words.values()].flat());
  for(const [dr,dc] of DIRECTIONS)for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
   if(inside(r-dr,c-dc))continue;
   const line:Cell[]=[];for(let y=r,x=c;inside(y,x);y+=dr,x+=dc)line.push([y,x]);
   for(const part of [line,[...line].reverse()]){
    const text=part.map(([y,x])=>{const cell=at[y]![x];return cell?board.grid[cell[0]]![cell[1]]!:' ';}).join('');
    for(const term of READING_BLOCKED)for(let i=text.indexOf(term);i>=0;i=text.indexOf(term,i+1)){
     const loose=part.slice(i,i+term.length).find(([y,x])=>{const cell=at[y]![x];return cell&&!kept.has(key(...cell));});
     if(loose){at[loose[0]]![loose[1]]=null;fell.delete(key(...loose));return true;}
    }
   }
  }
  return false;
 };
 for(const id of found){
  const cells=words.get(id);if(!cells)continue;
  words.delete(id);
  const needed=new Set([...words.values()].flat());
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(cell&&cells.includes(key(...cell))&&!needed.has(key(...cell)))at[r]![c]=null;}
  settle();
  while(clean()){/* one letter at a time */}
 }
 const place=new Map<string,Cell>();for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){const cell=at[r]![c];if(cell)place.set(key(...cell),[r,c]);}
 return {grid:at.map(row=>row.map(cell=>cell?board.grid[cell[0]]![cell[1]]!:'')),toView:([r,c])=>place.get(key(r,c))??null,fromView:([r,c])=>at[r]?.[c]??null,fell};
}

/** The balloon board as it lies on the screen: its letters and the words still on it, where they stand now. */
export const seenBoard=<B extends Placed>(board:B,view:RisingBoard,gone:readonly string[]):B=>({...board,grid:view.grid,
 placements:board.placements.filter(p=>!gone.includes(p.id)).flatMap(p=>{const a=view.toView(p.a),b=view.toView(p.b);return a&&b?[{...p,a,b}]:[];})});

/* ---------- Rüzgâr ---------- */
/** Where a cell lies after that many gusts. The page turns over sideways, then upside down, and so on:
 * the board keeps its shape, a word stays one straight line, and the fourth gust brings it back.
 * Every position is its own way back, so the same call reads a drawn line as the original one. */
export function windCell([r,c]:Cell,rows:number,columns:number,gusts:number):Cell{
 const turn=gusts%4;
 return [turn>1?rows-1-r:r,turn===1||turn===2?columns-1-c:c];
}
export const windGrid=(grid:readonly (readonly string[])[],gusts:number):string[][]=>grid.map((row,r)=>row.map((_,c)=>{const [y,x]=windCell([r,c],grid.length,row.length,gusts);return grid[y]![x]!;}));
/** The edge the page turns around for this gust. */
export const windAxis=(gust:number):'x'|'y'=>gust%2?'x':'y';
