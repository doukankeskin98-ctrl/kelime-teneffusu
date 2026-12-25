// Game Center entries for App Store Connect, written from the game's own medal list so the two never disagree.
//   node --experimental-strip-types --experimental-transform-types --no-warnings scripts/game-center/hazirla.mjs [--check | --metin]
import {copyFileSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {OFFICIAL_MEDALS as MEDALS} from '../../lib/game/medals.ts';
import {MEDAL_POINTS,medalRecordId,SCOREBOARDS} from '../../lib/game/game-center-records.ts';

const root=fileURLToPath(new URL('../../store/game-center/',import.meta.url)),check=process.argv.includes('--check');
// The words come from the game's own catalogue, so a player never meets two names for one medal.
const table=JSON.parse(readFileSync(new URL('../../lib/i18n/catalogue.json',import.meta.url),'utf8')),LANGS=['en','de','es','fr'],REGION={en:'en-US',de:'de-DE',es:'es-ES',fr:'fr-FR'};
const say=(turkish,lang)=>{const at=LANGS.indexOf(lang);let row=table[turkish],values=[];
 if(!row)for(const key of Object.keys(table)){if(!key.includes('{0}'))continue;const [head,tail]=key.split('{0}');const middle=turkish.slice(head.length,turkish.length-tail.length);if(turkish.startsWith(head)&&turkish.endsWith(tail)&&/^[\d.]+$/.test(middle)){row=table[key];values=[Number(middle.replaceAll('.',''))];break;}}
 if(!row)throw Error('Çevirisi yok: '+turkish);
 return row[at].replace(/\{0\|([^|}]*)\|([^}]*)\}/g,(_,one,many)=>new Intl.PluralRules(REGION[lang]).select(values[0])==='one'?one:many).replace('{0}',()=>values[0].toLocaleString(REGION[lang]));};
const BOARD={'kt.board.tur':{en:'Quick round record',de:'Rekord der schnellen Runde',es:'Récord de ronda rápida',fr:'Record de manche rapide'},'kt.board.yildiz':{en:'Most stars',de:'Meiste Sterne',es:'Más estrellas',fr:'Le plus d’étoiles'},'kt.board.kelime':{en:'Most words',de:'Meiste Wörter',es:'Más palabras',fr:'Le plus de mots'}};
const NUMERAL=['I','II','III'];
/** "Finish 3 worlds" is the task; once earned it reads "You finished 3 worlds". */
const DONE={tr:[[/bitir$/,'bitirdin'],[/topla$/,'topladın'],[/bul$/,'buldun'],[/kazan$/,'kazandın']],
 'en-US':[[/^Finish (.+)$/,'You finished $1'],[/^Collect (.+)$/,'You collected $1'],[/^Find (.+)$/,'You found $1'],[/^Earn (.+)$/,'You earned $1']],
 'de-DE':[[/^Schaffe (.+)$/,'Du hast $1 geschafft'],[/^Sammle (.+)$/,'Du hast $1 gesammelt'],[/^Finde (.+)$/,'Du hast $1 gefunden'],[/^Verdiene (.+)$/,'Du hast $1 verdient']],
 'es-ES':[[/^Termina /,'Has terminado '],[/^Reúne /,'Has reunido '],[/^Encuentra /,'Has encontrado '],[/^Gana /,'Has ganado ']],
 'fr-FR':[[/^Termine /,'Tu as terminé '],[/^Récolte /,'Tu as récolté '],[/^Trouve /,'Tu as trouvé '],[/^Gagne /,'Tu as gagné ']]};
const done=(line,lang)=>{const rule=DONE[lang].find(([from])=>from.test(line));if(!rule)throw Error(`Kazanıldı cümlesi yok: ${lang} · ${line}`);return line.replace(rule[0],rule[1]);};
/** One point, one star, one word: Apple asks for the singular on its own. */
const ONE={points:'point',Punkte:'Punkt',puntos:'punto',stars:'star',Sterne:'Stern',estrellas:'estrella',étoiles:'étoile',words:'word',Wörter:'Wort',palabras:'palabra',mots:'mot'};
const ABOUT={
 'kt.board.tur':{tr:'60 saniyelik tek bir hızlı turda topladığın en yüksek puan.','en-US':'Your best score in a single 60-second quick round.','de-DE':'Deine beste Punktzahl in einer einzigen schnellen Runde von 60 Sekunden.','es-ES':'Tu mejor puntuación en una sola ronda rápida de 60 segundos.','fr-FR':'Ton meilleur score en une seule manche rapide de 60 secondes.'},
 'kt.board.yildiz':{tr:'Yolculukta topladığın bütün yıldızlar.','en-US':'Every star you have collected on your journey.','de-DE':'Alle Sterne, die du auf deiner Reise gesammelt hast.','es-ES':'Todas las estrellas que has reunido en tu viaje.','fr-FR':'Toutes les étoiles récoltées pendant ton voyage.'},
 'kt.board.kelime':{tr:'Bölümlerde bulduğun farklı kelimelerin sayısı.','en-US':'How many different words you have found in the levels.','de-DE':'So viele verschiedene Wörter hast du in den Leveln gefunden.','es-ES':'Cuántas palabras distintas has encontrado en los niveles.','fr-FR':'Le nombre de mots différents trouvés dans les niveaux.'},
};
// Apple refuses a challenge without a cover: 3840 × 2160, no transparency. The boards get a square each.
const CHALLENGE={id:'kt.challenge.tur',board:'kt.board.tur',repeatable:true,image:'gorseller/kapak-tur.jpg',text:{
 tr:{title:'Hızlı tur kapışması',line:'60 saniyede en çok puanı kim toplayacak?'},
 'en-US':{title:'Quick round showdown',line:'Who scores the most in 60 seconds?'},
 'de-DE':{title:'Duell der schnellen Runde',line:'Wer holt in 60 Sekunden die meisten Punkte?'},
 'es-ES':{title:'Duelo de ronda rápida',line:'¿Quién suma más puntos en 60 segundos?'},
 'fr-FR':{title:'Duel de manche rapide',line:'Qui marquera le plus de points en 60 secondes ?'}}};
const entries={
 achievements:MEDALS.flatMap(m=>m.at.map((need,i)=>({id:medalRecordId(m.id,i+1),points:MEDAL_POINTS[i],hidden:false,repeatable:false,image:`gorseller/${m.id}-${i+1}.png`,
  text:Object.fromEntries([['tr',m.title,m.unit(need)],...LANGS.map(l=>[REGION[l],say(m.title,l),say(m.unit(need),l)])].map(([lang,title,line])=>[lang,{title:`${title} ${NUMERAL[i]}`,before:line,after:done(line,lang)}]))}))),
 leaderboards:SCOREBOARDS.map(b=>({id:b.id,format:'Integer',submission:'Best score',sort:'High to low',range:[1,999999],challenge:b.challenge,image:`gorseller/siralama-${b.id.split('.').at(-1)}.jpg`,
  text:Object.fromEntries([['tr',b.title,b.unit],...LANGS.map(l=>[REGION[l],BOARD[b.id][l],say(b.unit,l)])].map(([lang,title,unit])=>[lang,{title,unit,one:ONE[unit]??unit,about:ABOUT[b.id][lang]}]))})),
 challenges:[CHALLENGE],
};
const value=JSON.stringify(entries,null,1)+'\n',file=path.join(root,'kayitlar.json');
// The same entries in the package Xcode opens (File ▸ Open) and sends with "Push to App Store Connect".
const pack=path.join(root,'KelimeTeneffusu.gamekit'),byRecord=(list,make)=>Object.fromEntries(list.map(e=>[e.id,Object.entries(e.text).map(([locale,t])=>({localID:`${e.id}-${locale}`,locale,...make(t)}))]));
// Xcode moves a picture into its own place when it saves. One file shared by five languages would be left to the first of them, so each language carries its own copy under the name Xcode gives it.
const copies=[],place=(image,url)=>(copies.push([image,url]),url),ending=image=>image.endsWith('.jpg')?'.jpeg':path.extname(image);
const pictures=(list,kind)=>Object.fromEntries(list.flatMap(e=>Object.keys(e.text).map(locale=>[`${e.id}-${locale}`,[{localID:`${e.id}-${locale}`,url:place(e.image,`${locale}/${kind}Image-${e.id}-${locale}${ending(e.image)}`)}]])));
const xcode=JSON.stringify({meta:{version:'2024-11-15'},resources:{
 achievements:entries.achievements.map(a=>({activityProperties:{},archived:false,points:a.points,referenceName:a.text.tr.title,repeatable:a.repeatable,showBeforeEarned:!a.hidden,vendorIdentifier:a.id})),
 achievementLocalizations:byRecord(entries.achievements,t=>({name:t.title,beforeEarnedDescription:t.before,afterEarnedDescription:t.after})),
 achievementImages:pictures(entries.achievements,'Achievement'),
 leaderboards:entries.leaderboards.map(b=>({activityProperties:{},archived:false,defaultFormatter:'INTEGER',referenceName:b.text.tr.title,scoreRangeStart:String(b.range[0]),scoreRangeEnd:String(b.range[1]),scoreSortType:'DESC',submissionType:'BEST_SCORE',vendorIdentifier:b.id,visibility:'SHOW_FOR_ALL'})),
 leaderboardLocalizations:byRecord(entries.leaderboards,t=>({name:t.title,description:t.about,formatterSuffix:' '+t.unit,formatterSuffixSingular:' '+t.one})),leaderboardImages:pictures(entries.leaderboards,'Leaderboard'),
 leaderboardSets:[],leaderboardSetLocalizations:{},leaderboardSetImages:{},leaderboardSetMemberships:{},
 challenges:entries.challenges.map(c=>({archived:false,challengeType:'LEADERBOARD',referenceName:c.text.tr.title,repeatable:c.repeatable,vendorIdentifier:c.id})),
 challengeLocalizations:byRecord(entries.challenges,t=>({name:t.title,description:t.line})),challengeImages:{},challengeDefaultImages:Object.fromEntries(entries.challenges.map(c=>[c.id,{localID:c.id,url:place(c.image,`ChallengeImage-${c.id}${ending(c.image)}`)}])),
 challengeLeaderboardRelationships:Object.fromEntries(entries.challenges.map(c=>[c.id,[{localID:c.id,leaderboardLocalID:c.board}]])),
 gameActivities:[],gameActivityLocalizations:{},gameActivityImages:{},gameActivityDefaultImages:{},gameActivityAssociatedResources:{},gameActivityFallbackURLs:{},
}},null,1)+'\n';
if(check){if(readFileSync(file,'utf8')!==value){console.error('store/game-center/kayitlar.json oyundaki madalya listesiyle aynı değil. Betiği --check olmadan çalıştır.');process.exit(1);}console.log(entries.achievements.length+' madalya, '+entries.leaderboards.length+' sıralama: oyunla aynı');process.exit(0);}
mkdirSync(path.join(root,'gorseller'),{recursive:true});writeFileSync(file,value);rmSync(pack,{recursive:true,force:true});for(const [image,url] of copies){mkdirSync(path.dirname(path.join(pack,url)),{recursive:true});copyFileSync(path.join(root,image),path.join(pack,url));}writeFileSync(path.join(pack,'gameCenterResources.json'),xcode);if(process.argv.includes('--metin')){console.log('Metinler yazıldı');process.exit(0);}
const {launch}=await import('../visual/chrome.mjs'),page=await launch({port:0});await page.viewport(1024,1024,1);
const GROUND=['#8f62ff,#4b22c4','#ff9d5c,#c2410c','#ffd35c,#b77900'];// each strike has its own ground, as in the passport
for(const m of MEDALS)for(let i=0;i<3;i++){
 const art='data:image/webp;base64,'+readFileSync(path.join(root,'gorseller',`madalya-${m.art}.webp`)).toString('base64');
 const html=`<!doctype html><style>body{margin:0;width:1024px;height:1024px;overflow:hidden;background:radial-gradient(circle at 50% 38%,${GROUND[i]});display:grid;place-items:center}img{width:780px;height:780px;margin-top:-70px;filter:drop-shadow(0 26px 26px #0006)}p{position:absolute;bottom:92px;left:0;right:0;margin:0;display:flex;justify-content:center;gap:26px}i{width:50px;height:50px;border-radius:50%;background:#0004;box-shadow:inset 0 4px 6px #0004}i.on{background:#fff}</style><img src="${art}"><p>${[0,1,2].map(n=>`<i class="${n<=i?'on':''}"></i>`).join('')}</p>`;
 const temporary=path.join(root,'gorseller','.sayfa.html');writeFileSync(temporary,html);await page.goto(pathToFileURL(temporary).href,220);await page.screenshot(path.join(root,'gorseller',`${m.id}-${i+1}.png`));
}
rmSync(path.join(root,'gorseller','.sayfa.html'),{force:true});await page.close();console.log('Hazır:',root);process.exit(0);
