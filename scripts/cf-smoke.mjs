#!/usr/bin/env node
// Outside-in checks against a deployed own-Cloudflare build. Exit 1 on any failure.
// Usage: node scripts/cf-smoke.mjs https://example.workers.dev
const base=(process.argv[2]||'').replace(/\/$/,'');
if(!/^https:\/\//.test(base)&&!/^http:\/\/127\.0\.0\.1:/.test(base)){console.error('Adres ver: https://...');process.exit(1);}
let bad=0;
const check=(ok,label,extra='')=>{console.log((ok?'✓ ':'✗ ')+label+(extra?' · '+extra:''));if(!ok)bad++;};
const t0=Date.now();const home=await fetch(base+'/');check(home.status===200,'ana sayfa 200',`${home.status} · ${Date.now()-t0} ms`);
for(const p of ['/signin-with-chatgpt','/signout-with-chatgpt','/callback']){
 const r=await fetch(base+p+'?return_to=%2Fyonetim',{redirect:'manual'});
 check(r.status===302&&r.headers.get('location')==='/',p+' ana sayfaya döner',String(r.status));
}
const spoof={'oai-authenticated-user-id':'spoofed-owner','oai-authenticated-user-email':'x@y.z'};
const admin=await fetch(base+'/api/admin?action=session',{headers:spoof});
const adminBody=await admin.text();
check(!/"signedIn":true/.test(adminBody),'sahte başlıkla yönetime giriş yok',`${admin.status} ${adminBody.slice(0,80)}`);
const game=await fetch(base+'/api/game',{headers:spoof});
const gameBody=await game.text();
check(!/"nativeSession":true/.test(gameBody)&&!/"kind":"native"/.test(gameBody),'sahte başlıkla ChatGPT oyuncusu sayılmıyor',`${game.status} ${gameBody.slice(0,80)}`);
for(const p of ['/gizlilik','/destek']){const r=await fetch(base+p);const body=await r.text();check(r.status===200&&body.includes('Kelime Teneffüsü'),p+' sayfası açılıyor',String(r.status));}
const shelf=async query=>{const r=await fetch(base+'/api/social?action=catalogue'+query),body=await r.json().catch(()=>({}));return {status:r.status,ids:new Set(Array.isArray(body.chapters)?body.chapters.map(c=>c.id):[])};};
const cat=await shelf('&frame=1&lastWorld=80');
check(cat.status===200&&['paris-aksamustu-1','yorunge-safak-20','rize-yagmur-sonrasi-1','antarktika-beyaz-yaz-20'].every(id=>cat.ids.has(id)),'meydan okuma listesi son dünyaya kadar geliyor',`${cat.status} · ${cat.ids.size}`);
// 0.15.1 does not say how far it reaches: it knows 73 worlds and must not be offered later ones.
const older=await shelf('&frame=1');
check(older.status===200&&older.ids.has('yorunge-safak-20')&&!older.ids.has('rize-yagmur-sonrasi-1')&&!older.ids.has('antarktika-beyaz-yaz-20')&&older.ids.size<cat.ids.size,'eski sürüme bilmediği dünya sunulmuyor',`${older.status} · ${older.ids.size}`);
const gc=await fetch(base+'/api/game-center',{method:'POST',headers:{'content-type':'application/json',origin:base},body:'{}'});
check(gc.status===400,'Game Center bozuk kanıtı reddediyor',String(gc.status));
console.log(bad?`${bad} kontrol başarısız.`:'Bütün kontroller geçti.');
process.exit(bad?1:0);
