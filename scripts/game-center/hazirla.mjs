// Game Center entries for App Store Connect, written from the game's own medal list so the two never disagree.
//   node --experimental-strip-types --experimental-transform-types --no-warnings scripts/game-center/hazirla.mjs [--check | --metin]
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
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
const entries={
 achievements:MEDALS.flatMap(m=>m.at.map((need,i)=>({id:medalRecordId(m.id,i+1),points:MEDAL_POINTS[i],hidden:false,repeatable:false,image:`gorseller/${m.id}-${i+1}.png`,
  text:Object.fromEntries([['tr',m.title,m.unit(need)],...LANGS.map(l=>[REGION[l],say(m.title,l),say(m.unit(need),l)])].map(([lang,title,line])=>[lang,{title:`${title} ${NUMERAL[i]}`,before:line,after:line}]))}))),
 leaderboards:SCOREBOARDS.map(b=>({id:b.id,format:'Integer',submission:'Best score',sort:'High to low',range:[1,999999],challenge:b.challenge,
  text:{tr:{title:b.title,unit:b.unit},...Object.fromEntries(LANGS.map(l=>[REGION[l],{title:BOARD[b.id][l],unit:say(b.unit,l)}]))}})),
};
const value=JSON.stringify(entries,null,1)+'\n',file=path.join(root,'kayitlar.json');
if(check){if(readFileSync(file,'utf8')!==value){console.error('store/game-center/kayitlar.json oyundaki madalya listesiyle aynı değil. Betiği --check olmadan çalıştır.');process.exit(1);}console.log(entries.achievements.length+' madalya, '+entries.leaderboards.length+' sıralama: oyunla aynı');process.exit(0);}
mkdirSync(path.join(root,'gorseller'),{recursive:true});writeFileSync(file,value);if(process.argv.includes('--metin')){console.log('Metinler yazıldı');process.exit(0);}
const {launch}=await import('../visual/chrome.mjs'),page=await launch({port:0});await page.viewport(1024,1024,1);
const GROUND=['#8f62ff,#4b22c4','#ff9d5c,#c2410c','#ffd35c,#b77900'];// each strike has its own ground, as in the passport
for(const m of MEDALS)for(let i=0;i<3;i++){
 const art='data:image/webp;base64,'+readFileSync(path.join(root,'gorseller',`madalya-${m.art}.webp`)).toString('base64');
 const html=`<!doctype html><style>body{margin:0;width:1024px;height:1024px;overflow:hidden;background:radial-gradient(circle at 50% 38%,${GROUND[i]});display:grid;place-items:center}img{width:780px;height:780px;margin-top:-70px;filter:drop-shadow(0 26px 26px #0006)}p{position:absolute;bottom:92px;left:0;right:0;margin:0;display:flex;justify-content:center;gap:26px}i{width:50px;height:50px;border-radius:50%;background:#0004;box-shadow:inset 0 4px 6px #0004}i.on{background:#fff}</style><img src="${art}"><p>${[0,1,2].map(n=>`<i class="${n<=i?'on':''}"></i>`).join('')}</p>`;
 const temporary=path.join(root,'gorseller','.sayfa.html');writeFileSync(temporary,html);await page.goto(pathToFileURL(temporary).href,220);await page.screenshot(path.join(root,'gorseller',`${m.id}-${i+1}.png`));
}
(await import('node:fs')).rmSync(path.join(root,'gorseller','.sayfa.html'),{force:true});await page.close();console.log('Hazır:',root);process.exit(0);
