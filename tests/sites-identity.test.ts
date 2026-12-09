import test from 'node:test';
import assert from 'node:assert/strict';
import {withoutSitesIdentity,SITES_AUTH_PATHS} from '../lib/platform/sites-identity.ts';

test('own Cloudflare host drops every spoofable Sites identity header',async()=>{
 const request=new Request('https://oyun.example/api/game',{method:'POST',headers:{'OAI-Authenticated-User-Id':'owner','oai-authenticated-user-email':'a@b.c','oai-authenticated-user-full-name':'X','content-type':'application/json','authorization':'Bearer a.b.c'},body:'{"x":1}'});
 const safe=withoutSitesIdentity(request);
 assert.ok(safe instanceof Request);
 for(const name of safe.headers.keys())assert.ok(!name.startsWith('oai-authenticated-'),name);
 assert.equal(safe.headers.get('authorization'),'Bearer a.b.c');
 assert.equal(safe.method,'POST');
 assert.equal(await safe.text(),'{"x":1}');
});

test('requests without identity headers pass through untouched',()=>{
 const request=new Request('https://oyun.example/api/game');
 assert.equal(withoutSitesIdentity(request),request);
});

test('ChatGPT gateway paths redirect home instead of reaching the app',()=>{
 for(const path of SITES_AUTH_PATHS){
  const result=withoutSitesIdentity(new Request('https://oyun.example'+path+'?return_to=%2Fyonetim'));
  assert.ok(result instanceof Response,path);
  assert.equal(result.status,302);
  assert.equal(result.headers.get('location'),'/');
 }
});
