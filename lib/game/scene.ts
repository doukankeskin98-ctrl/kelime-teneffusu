import type {StorySceneKind} from './story-content.ts';
export const WORLD_SCENES={okul:'school',tiyatro:'neighborhood',oyku:'square','film-atolyesi':'cinema','sokak-oyunlari':'cassette',uzay:'observatory',turkiye:'bosphorus',hababam:'school',hayvanlar:'garden',lezzetler:'bakery',muzik:'courtyard',dunya:'harbor',bilim:'valley',teknoloji:'workshop',doksanlar:'cassette',futbol:'stadium',basketbol:'court',sinema:'cinema',yesilcam:'neighborhood',diziler:'square',mitoloji:'temple'} as const;
/** The older worlds with a picture of their own, named after the world. */
export const OWN_SCENES=[
 'kiyi-liman','kiyi-carsi','kiyi-patika','kiyi-fener','doga-bahce','doga-dere','doga-kamp','doga-gozlem',
 'renkler-bahce','renkler-mutfak','renkler-atolye','renkler-muzik','kesif-zanaat','kesif-kitap','kesif-yolculuk','kesif-zaman',
 'ufuk-orman','ufuk-gol','ufuk-yagmur','ufuk-kamp','ufuk-ada','ufuk-kent','ufuk-pazar','ufuk-firin','ufuk-sofra',
] as const;
export type SceneKind=typeof OWN_SCENES[number]|StorySceneKind|typeof WORLD_SCENES[keyof typeof WORLD_SCENES]|'winter-room'|'farmstead'|'amsterdam'|'serengeti'|'tuscany'|'iceland'|'sahara'|'amazon'|'bali'|'london'|'rio'|'alps'|'istanbul'|'kyoto'|'nile'|'newyork'|'paris'|'cappadocia'|'coral'|'jaipur'|'andalusia'|'peru'|'orbit'|'edirne'|'rize'|'norway'|'santorini'|'madagascar'|'mongolia'|'mexico'|'antarctica';
/** Art direction is separate from the immutable theme used to generate a puzzle. */
export const ROUTE_SCENES:Record<string,SceneKind>={
 'ufuk-ciftlik':'farmstead','ufuk-kis':'winter-room','ufuk-ev':'winter-room','ufuk-bahcivan':'workshop','ufuk-fotograf':'square',
 'ufuk-sahne':'cinema','ufuk-desen':'workshop','ufuk-dokuma':'workshop','ufuk-deney':'workshop','ufuk-gok':'observatory','ufuk-yol':'square',
 'amsterdam-bahar':'amsterdam','serengeti-goc':'serengeti','toskana-hasat':'tuscany','izlanda-ates-buz':'iceland',
 'sahra-bin-yildiz':'sahara','amazon-kalbi':'amazon','bali-sabah-sisi':'bali',
 'londra-bes-cayi':'london','rio-karnaval':'rio','alpler-ilk-kar':'alps','istanbul-vapur':'istanbul',
 'kyoto-sonbahar':'kyoto','nil-gun-batimi':'nile','newyork-yilbasi':'newyork',
 'paris-aksamustu':'paris','kapadokya-balon':'cappadocia','mercan-denizi':'coral','jaipur-renk-bayrami':'jaipur',
 'endulus-yaz-gecesi':'andalusia','peru-gunes-senligi':'peru','yorunge-safak':'orbit',
 'rize-yagmur-sonrasi':'rize','norvec-uzun-gece':'norway','santorini-mavi-saat':'santorini','madagaskar-lemur':'madagascar',
 'mogolistan-dortnala':'mongolia','meksika-kelebek':'mexico','antarktika-beyaz-yaz':'antarctica',
};

/** Presentation only. Scene choices never participate in seeds, IDs or save keys. */
export function sceneForTheme(theme?:string):SceneKind {
 return WORLD_SCENES[theme as keyof typeof WORLD_SCENES]??'garden';
}
const own=new Set<string>(OWN_SCENES);
export const sceneForRoute=(worldId:string|undefined,theme?:string):SceneKind=>own.has(worldId??'')?worldId as SceneKind:ROUTE_SCENES[worldId??'']??sceneForTheme(theme);
export const sceneForJourney=(id:string|undefined,theme?:string):SceneKind=>sceneForRoute(id?.replace(/-\d+$/,''),theme);
export const sceneImage=(scene:SceneKind)=>`/art/scenes/${scene}-v1.webp`;
/** The same picture as a small square, for pins, rows and stamps (scripts/make-pins.mjs). */
export const pinImage=(scene:SceneKind)=>`/art/pins/${scene}-v1.webp`;
/** An upright cut of the same picture for choosing a world. */
export const cardImage=(scene:SceneKind)=>`/art/cards/${scene}-v1.webp`;
/** Height (object-position y%) of each scene's landmark, for square and round crops. */
const SCENE_FOCUS:Partial<Record<SceneKind,number>>={amsterdam:38,orbit:30,edirne:22,paris:30,rio:32,sahara:32,jaipur:30,kyoto:28,bali:28,london:26,newyork:26,istanbul:22,
 madagascar:0,mongolia:4,antarctica:6,observatory:0,temple:0,valley:0,'winter-room':0,harbor:2,cinema:4,square:4,court:4,school:4,stadium:6,bosphorus:4};
/** The older worlds' own pictures carry their subject in the top third and small things along the bottom. */
export const sceneFocus=(scene:SceneKind)=>SCENE_FOCUS[scene]??(own.has(scene)?4:14);
