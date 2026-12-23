import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectionKey,forgetCollections,setCollectionOwner} from '../lib/game/collection-owner.ts';

const store=(rows:Record<string,string>={})=>{const map=new Map(Object.entries(rows));return {map,getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);},removeItem:(k:string)=>{map.delete(k);}};};
test('two players on one phone keep their own medals and postcard dates',()=>{
 setCollectionOwner('');const s=store({'kt-madalya-v1':'{"dunya":2}','kt-kartpostal-v1':'{"paris":"2026-12-01"}'});
 // The device's own journey becomes the first profile's journey: its notes go with it.
 setCollectionOwner('guest:a',true,()=>s);assert.equal(s.getItem(collectionKey('kt-madalya-v1')),'{"dunya":2}');assert.equal(s.map.has('kt-madalya-v1'),false);
 setCollectionOwner('guest:b',false,()=>s);assert.equal(s.getItem(collectionKey('kt-madalya-v1')),null);assert.equal(s.getItem(collectionKey('kt-kartpostal-v1')),null);
 setCollectionOwner('guest:a',false,()=>s);assert.equal(s.getItem(collectionKey('kt-kartpostal-v1')),'{"paris":"2026-12-01"}');
 // A profile that already has notes is never overwritten by the device's.
 setCollectionOwner('',false,()=>s);s.setItem('kt-madalya-v1','{"dunya":1}');setCollectionOwner('guest:a',true,()=>s);assert.equal(s.getItem(collectionKey('kt-madalya-v1')),'{"dunya":2}');
 forgetCollections('guest:a',s);assert.equal(s.map.size,0);setCollectionOwner('');
});
