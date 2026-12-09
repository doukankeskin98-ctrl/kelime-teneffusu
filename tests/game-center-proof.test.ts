import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSign,randomBytes} from 'node:crypto';
import {verifyGameCenterProof,signedPayload,readProof,gameCenterKeyUrl,GameCenterProofError,type GameCenterProof} from '../lib/auth/game-center.ts';

const dir=mkdtempSync(join(tmpdir(),'kt-gc-'));
function makeCert(kind:'rsa'|'ec'){
 const key=join(dir,kind+'.key'),cert=join(dir,kind+'.der');
 const algo=kind==='rsa'?['-newkey','rsa:2048']:['-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1'];
 execFileSync('openssl',['req','-x509',...algo,'-nodes','-keyout',key,'-out',join(dir,kind+'.pem'),'-days','2','-subj','/O=Apple Inc./CN=Test GC'],{stdio:'ignore'});
 execFileSync('openssl',['x509','-in',join(dir,kind+'.pem'),'-outform','DER','-out',cert],{stdio:'ignore'});
 return {key:readFileSync(key,'utf8'),der:new Uint8Array(readFileSync(cert))};
}
const rsa=makeCert('rsa'),ec=makeCert('ec');
const URL_OK='https://static.gc.apple.com/public-key/gc-prod-10.cer';
const BUNDLE='com.kelimeteneffusu.game';
const now=Date.now();
function proof(keyPem:string,over:Partial<GameCenterProof>={},signOver:Partial<GameCenterProof>={}):GameCenterProof{
 const base:GameCenterProof={publicKeyUrl:URL_OK,signature:'',salt:randomBytes(16).toString('base64'),timestamp:String(now-1000),teamPlayerID:'T:_abc123def456',bundleId:BUNDLE,...over};
 const signer=createSign('SHA256');signer.update(signedPayload({...base,...signOver}));signer.end();
 return {...base,signature:signer.sign(keyPem).toString('base64')};
}
const opts=(der:Uint8Array,extra={})=>({bundleIds:[BUNDLE],now,fetchCertificate:async(url:string)=>{assert.equal(url,URL_OK);return der;},...extra});

test('accepts a genuine RSA-signed proof and returns the team player id',async()=>{
 const result=await verifyGameCenterProof(proof(rsa.key),opts(rsa.der));
 assert.equal(result.teamPlayerID,'T:_abc123def456');
 assert.match(result.signatureDigest,/^[a-f0-9]{64}$/);
});

test('accepts a genuine EC-signed proof (DER signature)',async()=>{
 const result=await verifyGameCenterProof(proof(ec.key),opts(ec.der));
 assert.equal(result.teamPlayerID,'T:_abc123def456');
 assert.equal('gamePlayerID' in result,false,'unsigned gamePlayerID is never returned');
});

test('rejects a proof whose player id was swapped after signing',async()=>{
 await assert.rejects(verifyGameCenterProof(proof(rsa.key,{teamPlayerID:'T:_victim00001'},{teamPlayerID:'T:_abc123def456'}),opts(rsa.der)),GameCenterProofError);
});

test('rejects a proof signed for another app',async()=>{
 await assert.rejects(verifyGameCenterProof(proof(rsa.key,{bundleId:'com.other.app'}),opts(rsa.der)),/Bu uygulama/);
 await assert.rejects(verifyGameCenterProof(proof(rsa.key,{},{bundleId:'com.other.app'}),opts(rsa.der)),/imzası/);
});

test('rejects stale and future timestamps',async()=>{
 await assert.rejects(verifyGameCenterProof(proof(rsa.key,{timestamp:String(now-11*60*1000)}),opts(rsa.der)),/süresi/);
 await assert.rejects(verifyGameCenterProof(proof(rsa.key,{timestamp:String(now+3*60*1000)}),opts(rsa.der)),/süresi/);
});

test('rejects a key signed by someone else',async()=>{
 await assert.rejects(verifyGameCenterProof(proof(ec.key),opts(rsa.der)),GameCenterProofError);
});

test('only Apple Game Center key URLs are fetched',()=>{
 for(const bad of ['http://static.gc.apple.com/public-key/a.cer','https://static.gc.apple.com.evil.test/public-key/a.cer','https://evil.test/public-key/a.cer','https://static.gc.apple.com:8443/public-key/a.cer','https://static.gc.apple.com/public-key/a.cer?x=1','https://static.gc.apple.com/other/a.cer','https://user@static.gc.apple.com/public-key/a.cer'])
  assert.throws(()=>gameCenterKeyUrl(bad),GameCenterProofError,bad);
 assert.equal(gameCenterKeyUrl(URL_OK).hostname,'static.gc.apple.com');
});

test('malformed proofs are refused before any network call',()=>{
 const good={publicKeyUrl:URL_OK,signature:'AAAA',salt:'AAAA',timestamp:String(now),teamPlayerID:'T:_abc123def456',gamePlayerID:'A:_zzz987654',bundleId:BUNDLE};
 assert.doesNotThrow(()=>readProof(good));
 for(const [key,value] of [['signature','not base64!'],['timestamp','12ab'],['teamPlayerID','x'],['salt',5],['bundleId',undefined]] as const)
  assert.throws(()=>readProof({...good,[key]:value}),GameCenterProofError,key);
});

test('certificate fetch uses only options Cloudflare Workers accept, and refuses redirects',async()=>{
 const {fetchAppleCertificate}=await import('../lib/auth/game-center.ts');
 const original=globalThis.fetch;const seen:RequestInit[]=[];
 try{
  globalThis.fetch=(async(_url:string,init:RequestInit)=>{seen.push(init);return new Response(null,{status:302,headers:{location:'https://evil.test/k.cer'}});}) as typeof fetch;
  await assert.rejects(fetchAppleCertificate('https://static.gc.apple.com/public-key/redirect-test.cer'),GameCenterProofError);
  assert.equal(seen[0]?.redirect,'manual','workerd throws on redirect:"error"');
  globalThis.fetch=(async()=>{throw new TypeError('network');}) as typeof fetch;
  await assert.rejects(fetchAppleCertificate('https://static.gc.apple.com/public-key/offline-test.cer'),GameCenterProofError);
 }finally{globalThis.fetch=original;}
});

test('a wrong-length signature is a rejected proof, never a server error',async()=>{
 await assert.rejects(verifyGameCenterProof({...proof(rsa.key),signature:'AAAA'},opts(rsa.der)),GameCenterProofError);
 await assert.rejects(verifyGameCenterProof({...proof(ec.key),signature:'AAAA'},opts(ec.der)),GameCenterProofError);
});
