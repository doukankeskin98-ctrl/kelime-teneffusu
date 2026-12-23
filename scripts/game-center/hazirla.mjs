// Game Center entries for App Store Connect, written from the game's own medal list so the two never disagree.
//   node --experimental-strip-types --experimental-transform-types --no-warnings scripts/game-center/hazirla.mjs [--check]
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {MEDALS} from '../../lib/game/medals.ts';
import {MEDAL_POINTS,medalRecordId,SCOREBOARDS} from '../../lib/game/game-center-records.ts';

const root=fileURLToPath(new URL('../../store/game-center/',import.meta.url)),check=process.argv.includes('--check');
const EN={kasif:['Explorer',n=>`Finish ${n} worlds`],yildiz:['Star Hunter',n=>`Collect ${n.toLocaleString('en-US')} stars`],defter:['Word Notebook',n=>`Find ${n.toLocaleString('en-US')} words`],
 uzak:['Far Traveller',n=>n===1?'Finish your first city of the world tour':`Finish ${n} places of the world tour`],bilmece:['Riddle Solver',n=>`Finish ${n} riddle levels`],hafta:['Travel Companion',n=>n===1?'Earn a weekly postcard':`Earn ${n} weekly postcards`]};
const DE={kasif:['Entdecker',n=>`Schließe ${n} Welten ab`],yildiz:['Sternenjäger',n=>`Sammle ${n.toLocaleString('de-DE')} Sterne`],defter:['Wörterheft',n=>`Finde ${n.toLocaleString('de-DE')} Wörter`],
 uzak:['Weit gereist',n=>n===1?'Beende deine erste Stadt der Weltreise':`Beende ${n} Orte der Weltreise`],bilmece:['Rätselprofi',n=>`Schließe ${n} Rätsel-Level ab`],hafta:['Reisegefährte',n=>n===1?'Verdiene eine Wochenpostkarte':`Verdiene ${n} Wochenpostkarten`]};
const BOARD={'kt.board.tur':{en:['Quick Tour record','points'],de:['Schnelle Tour','Punkte']},'kt.board.yildiz':{en:['Most stars','stars'],de:['Meiste Sterne','Sterne']},'kt.board.kelime':{en:['Most words','words'],de:['Meiste Wörter','Wörter']}};
const NUMERAL=['I','II','III'];
const entries={
 achievements:MEDALS.flatMap(m=>m.at.map((need,i)=>({id:medalRecordId(m.id,i+1),points:MEDAL_POINTS[i],hidden:false,repeatable:false,image:`gorseller/${m.id}-${i+1}.png`,
  text:Object.fromEntries([['tr',m.title,m.unit(need)],['en-US',EN[m.id][0],EN[m.id][1](need)],['de-DE',DE[m.id][0],DE[m.id][1](need)]].map(([lang,title,line])=>[lang,{title:`${title} ${NUMERAL[i]}`,before:line,after:line}]))}))),
 leaderboards:SCOREBOARDS.map(b=>({id:b.id,format:'Integer',submission:'Best score',sort:'High to low',range:[1,999999],challenge:b.challenge,
  text:{tr:{title:b.title,unit:b.unit},'en-US':{title:BOARD[b.id].en[0],unit:BOARD[b.id].en[1]},'de-DE':{title:BOARD[b.id].de[0],unit:BOARD[b.id].de[1]}}})),
};
const value=JSON.stringify(entries,null,1)+'\n',file=path.join(root,'kayitlar.json');
if(check){if(readFileSync(file,'utf8')!==value){console.error('store/game-center/kayitlar.json oyundaki madalya listesiyle aynı değil. Betiği --check olmadan çalıştır.');process.exit(1);}console.log(entries.achievements.length+' madalya, '+entries.leaderboards.length+' sıralama: oyunla aynı');process.exit(0);}
mkdirSync(path.join(root,'gorseller'),{recursive:true});writeFileSync(file,value);
const {launch}=await import('../visual/chrome.mjs'),page=await launch({port:0});await page.viewport(1024,1024,1);
const GROUND=['#8f62ff,#4b22c4','#ff9d5c,#c2410c','#ffd35c,#b77900'];// each strike has its own ground, as in the passport
for(const m of MEDALS)for(let i=0;i<3;i++){
 const art='data:image/webp;base64,'+readFileSync(path.join(root,'gorseller',`madalya-${m.art}.webp`)).toString('base64');
 const html=`<!doctype html><style>body{margin:0;width:1024px;height:1024px;overflow:hidden;background:radial-gradient(circle at 50% 38%,${GROUND[i]});display:grid;place-items:center}img{width:780px;height:780px;margin-top:-70px;filter:drop-shadow(0 26px 26px #0006)}p{position:absolute;bottom:92px;left:0;right:0;margin:0;display:flex;justify-content:center;gap:26px}i{width:50px;height:50px;border-radius:50%;background:#0004;box-shadow:inset 0 4px 6px #0004}i.on{background:#fff}</style><img src="${art}"><p>${[0,1,2].map(n=>`<i class="${n<=i?'on':''}"></i>`).join('')}</p>`;
 const temporary=path.join(root,'gorseller','.sayfa.html');writeFileSync(temporary,html);await page.goto(pathToFileURL(temporary).href,220);await page.screenshot(path.join(root,'gorseller',`${m.id}-${i+1}.png`));
}
(await import('node:fs')).rmSync(path.join(root,'gorseller','.sayfa.html'),{force:true});await page.close();console.log('Hazır:',root);process.exit(0);
