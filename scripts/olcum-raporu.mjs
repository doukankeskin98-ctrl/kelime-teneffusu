#!/usr/bin/env node
// Reads the anonymous daily counters (read-only) and writes one plain page for the owner.
// Usage: node scripts/olcum-raporu.mjs [--gun 30] [--cikti olcum-raporu.html] [--girdi satirlar.json]
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {FAULT_MAPS,sourcePlace} from '../build/fault-maps.mjs';
const {metricReport,ENOUGH_STARTS}=await import('../lib/game/metric-report.ts');
const root=fileURLToPath(new URL('../',import.meta.url)),arg=name=>{const i=process.argv.indexOf('--'+name);return i<0?undefined:process.argv[i+1];};
const days=Math.min(365,Math.max(1,Number(arg('gun')??30)||30)),out=path.resolve(root,arg('cikti')??'olcum-raporu.html');
function readRemote(){
 const cfg=JSON.parse(readFileSync(path.join(root,'cloudflare.json'),'utf8')),dir=mkdtempSync(path.join(os.tmpdir(),'kt-olcum-')),config=path.join(dir,'wrangler.json');
 try{
  writeFileSync(config,JSON.stringify({name:cfg.worker,compatibility_date:'2026-01-01',d1_databases:[{binding:cfg.d1.binding,database_name:cfg.d1.name,database_id:cfg.d1.id}]}));
  const from=new Date(Date.now()-days*86400000).toISOString().slice(0,10);
  const raw=execFileSync('node',[path.join(root,'node_modules/wrangler/bin/wrangler.js'),'d1','execute',cfg.d1.name,'--remote','--json','--config',config,'--command',`SELECT day,event,bucket,count FROM metrics WHERE day>='${from}' ORDER BY day`],{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','inherit']});
  return JSON.parse(raw.slice(raw.indexOf('[')))[0].results;
 }finally{rmSync(dir,{recursive:true,force:true});}
}
const rows=arg('girdi')?JSON.parse(readFileSync(path.resolve(arg('girdi')),'utf8')):readRemote();
if(!Array.isArray(rows)||rows.some(r=>typeof r?.day!=='string'||typeof r?.event!=='string'||typeof r?.bucket!=='string'||!Number.isFinite(r?.count))){console.error('HATA: ölçüm satırları okunamadı.');process.exit(1);}
const r=metricReport(rows),n=new Intl.NumberFormat('tr-TR'),pct=v=>v===null?'—':'%'+Math.round(v*100),date=d=>d?d.split('-').reverse().join('.'):'—';
const bar=(value,max,label,text)=>`<li><span>${label}</span><i><b style="width:${max?Math.max(1.5,value/max*100):0}%"></b></i><em>${text}</em></li>`;
const list=(items,empty)=>items.length?`<ul class="bars">${items.join('')}</ul>`:`<p class="empty">${empty}</p>`;
const fw=Math.max(0,...r.firstWord.map(x=>x.count)),lost=Math.max(0,...r.stops.map(x=>x.lost)),er=Math.max(0,...r.errorDays.map(x=>x.count)),places=r.errorPlaces.slice(0,15);
const maps=path.resolve(root,arg('haritalar')??FAULT_MAPS),where=p=>p.place===null?'yeri okunamadı':(sourcePlace(p.place,maps)??p.place);
const html=`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kelime Teneffüsü · Oyun nasıl gidiyor?</title><style>
:root{color-scheme:light;--ink:#241b3d;--soft:#6c6284;--line:#e4dff0;--bar:#5b2ee0}*{box-sizing:border-box}body{margin:0;background:#f5f2fb;color:var(--ink);font:16px/1.5 -apple-system,system-ui,sans-serif}main{max-width:760px;margin:0 auto;padding:36px 20px 60px}h1{margin:0;font:800 32px/1.15 ui-rounded,-apple-system,sans-serif}h2{margin:36px 0 4px;font:800 21px/1.25 ui-rounded,-apple-system,sans-serif}p{margin:4px 0 14px;color:var(--soft)}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:22px}.tile{padding:16px;border-radius:16px;background:#fff;box-shadow:0 1px 0 var(--line)}.tile b{display:block;font:800 32px/1.1 ui-rounded,-apple-system,sans-serif}.tile span{font-weight:600}.tile small{display:block;color:var(--soft)}.bars{margin:0;padding:14px 16px;list-style:none;border-radius:16px;background:#fff;box-shadow:0 1px 0 var(--line)}.bars li{display:grid;grid-template-columns:130px 1fr 210px;gap:12px;align-items:center;padding:6px 0}.bars i{height:12px}.bars b{display:block;height:12px;border-radius:0 4px 4px 0;background:var(--bar)}.bars em{font-style:normal;color:var(--soft);font-variant-numeric:tabular-nums}.empty{padding:18px;border-radius:16px;background:#fff}footer{margin-top:40px;color:var(--soft);font-size:14px}@media(max-width:560px){.bars li{grid-template-columns:104px 1fr}.bars em{grid-column:1/-1;margin-top:-4px;font-size:14px}}
.bars.places li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 16px;padding:8px 0}.places small{display:block;color:var(--soft);font:13px/1.4 ui-monospace,Menlo,monospace;overflow-wrap:anywhere}.places em{white-space:nowrap}
</style><main><h1>Oyun nasıl gidiyor?</h1><p>${date(r.from)} – ${date(r.to)} · yalnız ölçüme izin veren oyuncular</p>
<div class="tiles"><div class="tile"><span>Ertesi gün dönen</span><b>${pct(r.day1Rate)}</b><small>${n.format(r.day1)} / ${n.format(r.joined)} yeni oyuncu</small></div><div class="tile"><span>7. gün dönen</span><b>${pct(r.day7Rate)}</b><small>${n.format(r.day7)} / ${n.format(r.joined)} yeni oyuncu</small></div><div class="tile"><span>Günlük açılış</span><b>${n.format(r.opens)}</b><small>oyuncu başına günde bir kez sayılır</small></div><div class="tile"><span>Uygulama hatası</span><b>${n.format(r.errors)}</b><small>seçilen günlerin toplamı</small></div></div>
<h2>Oyuncular nerede bırakıyor?</h2><p>Bölümü açıp bitirmeyenler. En az ${ENOUGH_STARTS} kez açılmış bölümler; en çok kayıptan aza.</p>${list(r.stops.map(s=>bar(s.lost,lost,`${s.chapter}. bölüm`,`${n.format(s.lost)} kişi bıraktı · ${pct(s.rate)} bitirdi`)),'Henüz bir bölümü değerlendirecek kadar kayıt yok.')}
<h2>İlk kelimeyi ne kadar sürede buluyorlar?</h2><p>Oyunu ilk kez açan birinin ilk başarısı ne kadar erken gelirse o kadar iyi.</p>${fw?list(r.firstWord.map(f=>bar(f.count,fw,f.label,n.format(f.count))),''):list([],'Henüz kayıt yok.')}
<h2>Hata olan günler</h2>${list(r.errorDays.slice(-14).map(e=>bar(e.count,er,date(e.day),n.format(e.count))),'Bu günlerde kaydedilen hata yok.')}
<h2>Hatalar nerede oluyor?</h2><p>Oyuncunun bulunduğu ekran ve kodun yeri. Aynı hata bir açılışta bir kez sayılır.</p>${places.length?`<ul class="bars places">${places.map(p=>`<li><span><strong>${p.screen}</strong><small>${where(p)}</small></span><em>${n.format(p.count)} açılış · son ${date(p.last)}</em></li>`).join('')}</ul>`:list([],'Yeri bilinen hata yok.')}
<footer>Bu sayılar isimsizdir: oyuncu kimliği, e-posta ve cihaz bilgisi tutulmaz. İzin vermeyen oyuncular görünmez, bu yüzden gerçek toplamdan azdır. iPhone’un kendi çökme kayıtları App Store Connect’te ayrıca görünür.</footer></main></html>`;
writeFileSync(out,html);console.log(`${rows.length} satır okundu → ${out}`);
