#!/usr/bin/env node
// Build for the owner's Cloudflare account, apply D1 migrations, deploy, then
// prove from the outside that ChatGPT Sites identity cannot be spoofed.
// Usage: node scripts/cf-deploy.mjs [--dry-run]
import {execFileSync,spawn} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const dry=process.argv.includes('--dry-run');
const cfg=JSON.parse(readFileSync(path.join(root,'cloudflare.json'),'utf8'));
const wrangler=path.join(root,'node_modules/wrangler/bin/wrangler.js');
const run=(cmd,args,env={})=>execFileSync(cmd,args,{cwd:root,stdio:'inherit',env:{...process.env,...env}});
const fail=msg=>{console.error('HATA: '+msg);process.exit(1);};

run('node',['scripts/run-framework.mjs','build'],{KT_HOST:'cloudflare'});
run('node',['scripts/prepare-offline.mjs']);
run('node',['scripts/verify-client-compat.mjs']);

const server=path.join(root,'dist/server');
const built=JSON.parse(readFileSync(path.join(server,'wrangler.json'),'utf8'));
const deploy={...built,name:cfg.worker,topLevelName:cfg.worker,
 d1_databases:[{binding:cfg.d1.binding,database_name:cfg.d1.name,database_id:cfg.d1.id,migrations_dir:path.join(root,cfg.migrationsDir)}]};
const deployConfig=path.join(server,'wrangler.deploy.json');
writeFileSync(deployConfig,JSON.stringify(deploy));

// Real gate, not a string search: run the built worker locally and attack it like cf-smoke does on the live server.
async function localSmoke(){
 const state=mkdtempSync(path.join(os.tmpdir(),'kt-smoke-'));
 const port=String(8800+Math.floor(Math.random()*150));
 try{
  execFileSync('node',[wrangler,'d1','migrations','apply',cfg.d1.name,'--local','--config',deployConfig,'--persist-to',state],{cwd:root,stdio:'ignore'});
  const dev=spawn('node',[wrangler,'dev','--config',deployConfig,'--local','--port',port,'--ip','127.0.0.1','--persist-to',state],{cwd:root,stdio:['ignore','pipe','pipe']});
  try{
   await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('yerel sunucu 90 sn içinde açılmadı')),90000);
    const seen=chunk=>{if(String(chunk).includes('Ready on')){clearTimeout(timer);resolve();}};
    dev.stdout.on('data',seen);dev.stderr.on('data',seen);dev.on('exit',code=>{clearTimeout(timer);reject(new Error('yerel sunucu kapandı: '+code));});});
   execFileSync('node',[path.join(root,'scripts/cf-smoke.mjs'),'http://127.0.0.1:'+port],{cwd:root,stdio:'inherit'});
  }finally{dev.kill();}
 }catch(e){fail('yerel güvenlik denemesi geçmedi ('+(e instanceof Error?e.message.split('\n')[0]:e)+')');}
 finally{rmSync(state,{recursive:true,force:true});}
}
await localSmoke();
if(dry){console.log('Kuru çalışma: '+deployConfig);process.exit(0);}
run('node',[wrangler,'d1','migrations','apply',cfg.d1.name,'--remote','--config',deployConfig]);
run('node',[wrangler,'deploy','--config',deployConfig]);
console.log('Yüklendi. Dış kontrol için: node scripts/cf-smoke.mjs <adres>');
