/**
 * Game Center identity verification (GKLocalPlayer.fetchItems(forIdentityVerificationSignature:)).
 *
 * Apple signs: teamPlayerID (UTF-8) + bundleID (UTF-8) + timestamp (UInt64 big-endian) + salt.
 * The certificate is fetched only from Apple's Game Center key host over HTTPS, so the
 * TLS connection to apple.com is what binds the key to Apple. The verified identity is the
 * team-scoped player id; it changes if the game is ever transferred to another team, so it
 * is a lookup key for our own player id, never the player id itself.
 */
import {X509Certificate} from 'node:crypto';

export class GameCenterProofError extends Error {constructor(message:string){super(message);this.name='GameCenterProofError';}}

export interface GameCenterProof {publicKeyUrl:string;signature:string;salt:string;timestamp:string;teamPlayerID:string;bundleId:string}
/** gamePlayerID is not covered by Apple's signature, so it is never stored or trusted. */
export interface VerifiedGameCenterPlayer {teamPlayerID:string;signatureDigest:string}
export interface VerifyOptions {
 bundleIds:readonly string[];
 now?:number;
 /** Returns the DER certificate bytes. Injected in tests; production uses fetchAppleCertificate. */
 fetchCertificate?:(url:string)=>Promise<Uint8Array>;
}

const MAX_AGE_MS=10*60*1000,MAX_SKEW_MS=2*60*1000;
const PLAYER_ID=/^[A-Z]:[A-Za-z0-9._:-]{4,120}$/;
const BASE64=/^[A-Za-z0-9+/]+={0,2}$/;

export function gameCenterKeyUrl(raw:unknown):URL{
 if(typeof raw!=='string'||raw.length>300)throw new GameCenterProofError('Game Center anahtar adresi geçersiz.');
 let url:URL;try{url=new URL(raw);}catch{throw new GameCenterProofError('Game Center anahtar adresi geçersiz.');}
 if(url.protocol!=='https:'||url.hostname!=='static.gc.apple.com'||url.port!==''||url.username||url.password||url.search||url.hash||!/^\/public-key\/[A-Za-z0-9._-]+\.cer$/.test(url.pathname))
  throw new GameCenterProofError('Game Center anahtarı Apple adresinden gelmiyor.');
 return url;
}

export function readProof(input:Record<string,unknown>):GameCenterProof{
 const text=(key:string,max:number)=>{const value=input[key];if(typeof value!=='string'||!value||value.length>max)throw new GameCenterProofError('Game Center kanıtı eksik.');return value;};
 const proof:GameCenterProof={publicKeyUrl:text('publicKeyUrl',300),signature:text('signature',2048),salt:text('salt',128),timestamp:text('timestamp',20),teamPlayerID:text('teamPlayerID',128),bundleId:text('bundleId',155)};
 if(!BASE64.test(proof.signature)||!BASE64.test(proof.salt)||!/^\d{10,16}$/.test(proof.timestamp)||!PLAYER_ID.test(proof.teamPlayerID))throw new GameCenterProofError('Game Center kanıtı okunamadı.');
 return proof;
}

const fromBase64=(value:string):Uint8Array<ArrayBuffer>=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const hex=(bytes:ArrayBuffer)=>[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');

export function signedPayload(proof:Pick<GameCenterProof,'teamPlayerID'|'bundleId'|'timestamp'|'salt'>):Uint8Array<ArrayBuffer>{
 const encoder=new TextEncoder(),player=encoder.encode(proof.teamPlayerID),bundle=encoder.encode(proof.bundleId),salt=fromBase64(proof.salt);
 const time=new Uint8Array(8);new DataView(time.buffer).setBigUint64(0,BigInt(proof.timestamp),false);
 const out=new Uint8Array(player.length+bundle.length+8+salt.length);
 out.set(player,0);out.set(bundle,player.length);out.set(time,player.length+bundle.length);out.set(salt,player.length+bundle.length+8);
 return out;
}

const certificateCache=new Map<string,{der:Uint8Array;until:number}>();
export async function fetchAppleCertificate(url:string):Promise<Uint8Array>{
 const cached=certificateCache.get(url);if(cached&&cached.until>Date.now())return cached.der;
 // Workers support only follow/manual; a redirect away from Apple's key host is refused below.
 let response:Response;
 try{response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(5000),headers:{Accept:'application/pkix-cert, application/x-x509-ca-cert, */*'}});}catch{throw new GameCenterProofError('Apple anahtarı alınamadı.');}
 if(response.status!==200)throw new GameCenterProofError('Apple anahtarı alınamadı.');
 const der=new Uint8Array(await response.arrayBuffer());
 if(der.length<200||der.length>16384)throw new GameCenterProofError('Apple anahtarı okunamadı.');
 certificateCache.set(url,{der,until:Date.now()+6*60*60*1000});
 return der;
}

export async function verifyGameCenterProof(proof:GameCenterProof,options:VerifyOptions):Promise<VerifiedGameCenterPlayer>{
 const now=options.now??Date.now();
 const url=gameCenterKeyUrl(proof.publicKeyUrl);
 if(!options.bundleIds.includes(proof.bundleId))throw new GameCenterProofError('Bu uygulama için Game Center kanıtı değil.');
 const stamp=Number(proof.timestamp);
 if(!Number.isSafeInteger(stamp)||stamp<now-MAX_AGE_MS||stamp>now+MAX_SKEW_MS)throw new GameCenterProofError('Game Center kanıtının süresi geçmiş.');
 const der=await (options.fetchCertificate??fetchAppleCertificate)(url.toString());
 let certificate:X509Certificate;try{certificate=new X509Certificate(der);}catch{throw new GameCenterProofError('Apple anahtarı okunamadı.');}
 if(Date.parse(certificate.validFrom)>now||Date.parse(certificate.validTo)<now)throw new GameCenterProofError('Apple anahtarının süresi geçerli değil.');
 const key=certificate.publicKey,type=key.asymmetricKeyType;
 if(type!=='rsa'&&type!=='ec')throw new GameCenterProofError('Apple anahtar türü desteklenmiyor.');
 const spki=key.export({type:'spki',format:'der'});
 const algorithm=type==='rsa'?{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}:{name:'ECDSA',namedCurve:key.asymmetricKeyDetails?.namedCurve==='secp384r1'?'P-384':'P-256'};
 const imported=await crypto.subtle.importKey('spki',spki,algorithm,false,['verify']);
 const signature=fromBase64(proof.signature),data=signedPayload(proof);
 // A malformed signature (wrong length) throws in some runtimes; it is simply not valid.
 let ok=false;
 try{ok=type==='rsa'?await crypto.subtle.verify(algorithm,imported,signature,data):await verifyEcdsaDer(imported,signature,data,algorithm.namedCurve==='P-384'?48:32);}catch{ok=false;}
 if(!ok)throw new GameCenterProofError('Game Center imzası doğrulanamadı.');
 return {teamPlayerID:proof.teamPlayerID,signatureDigest:hex(await crypto.subtle.digest('SHA-256',signature))};
}

/** Apple/OpenSSL ECDSA signatures are DER; WebCrypto expects raw r||s. */
async function verifyEcdsaDer(key:CryptoKey,der:Uint8Array,data:Uint8Array<ArrayBuffer>,size:number){
 const raw=derToRaw(der,size);if(!raw)return false;
 return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,raw,data);
}
function derToRaw(der:Uint8Array,size:number):Uint8Array<ArrayBuffer>|null{
 if(der[0]!==0x30)return null;let i=2;if(der[1]!>0x80)i=2+(der[1]!&0x7f);
 const read=()=>{if(der[i]!==0x02)return null;const len=der[i+1]!;const value=der.slice(i+2,i+2+len);i+=2+len;let v=value;while(v.length>size&&v[0]===0)v=v.slice(1);if(v.length>size)return null;const out=new Uint8Array(size);out.set(v,size-v.length);return out;};
 const r=read(),s=read();if(!r||!s)return null;const out=new Uint8Array(size*2);out.set(r,0);out.set(s,size);return out;
}
