'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Copy,Info,Mail} from '@/components/ui/icons';
import {SUPPORT_EMAIL} from '@/lib/platform/app-identity';
import {Group,Toggle} from '../ui/GameUI';
import {version} from '@/package.json';
import {isNativeGame} from '@/lib/platform/runtime';
import {ISSUE_KINDS,supportDraft,type IssueKind} from '@/lib/platform/support';

export function SupportReport({onBack}:{onBack?:()=>void}){
 const [kind,setKind]=useState<IssueKind>('Kelime seçimi'),[detail,setDetail]=useState(''),[technical,setTechnical]=useState(true),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[showPreview,setShowPreview]=useState(false);
 const preview=useRef<HTMLTextAreaElement>(null),category=useRef<HTMLButtonElement>(null),active=useRef(true),lock=useRef(false);
 useEffect(()=>{active.current=true;category.current?.focus({preventScroll:true});return ()=>{active.current=false;};},[]);
 useEffect(()=>{if(showPreview){preview.current?.focus({preventScroll:true});preview.current?.select();}},[showPreview]);
 const platform=isNativeGame()?'iOS uygulaması':'Tarayıcı';
 const draft=supportDraft({kind,detail,technical,version,platform,viewport:typeof window==='undefined'?undefined:`${window.innerWidth} × ${window.innerHeight}`});
 const copy=async()=>{
  if(lock.current||detail.trim().length<10)return;
  lock.current=true;setBusy(true);setStatus('');
  try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(draft);if(active.current)setStatus('Kopyalandı. Raporu destek görüşmene yapıştırabilirsin.');}
  catch{if(active.current){setStatus('Otomatik kopyalanamadı. Aşağıdaki rapor metnini seçip kopyalayabilirsin.');setShowPreview(true);}}
  finally{lock.current=false;if(active.current)setBusy(false);}
 };
 return <div className="support-report grid min-w-0 gap-3">{onBack&&<button className="text-button text-start" onClick={onBack}><ArrowLeft size={18}/>Ayarlara dön</button>}
  <p>Hangi bölümde, ne yaparken sorun yaşadığını yazabilirsin.</p>
  <p>{SUPPORT_EMAIL?<>Raporu e-postayla gönderebilir ya da kopyalayıp paylaşabilirsin.</>:'Sorun raporunu kopyalayıp paylaşabilirsin.'}</p>
  <fieldset className="support-kinds"><legend>Sorun türü</legend>{ISSUE_KINDS.map((item,i)=><button type="button" key={item} ref={i===0?category:undefined} aria-pressed={kind===item} onClick={()=>{setKind(item);setStatus('');}}>{item}</button>)}</fieldset>
  <label htmlFor="support-detail">Ne oldu?</label><textarea className="w-full" id="support-detail" value={detail} maxLength={1200} rows={4} placeholder="Örneğin: 15. bölümde çapraz kelimenin son harfine geldiğimde seçim tamamlanmadı." onChange={e=>{setDetail(e.target.value);setStatus('');}} aria-describedby="support-detail-note"/>
  <small id="support-detail-note">En az 10 karakter. Parola veya kişisel bilgi yazma.</small>
  <Group><Toggle icon={<Info/>} title="Sürüm ve platform bilgisini ekle" note={version+' · '+platform} checked={technical} onChange={value=>{setTechnical(value);setStatus('');}}/></Group>
  <button className="button primary full" disabled={busy||detail.trim().length<10} onClick={()=>void copy()}><Copy size={19}/>{busy?'Kopyalanıyor…':'Raporu kopyala'}</button>
  {SUPPORT_EMAIL&&<a className="button secondary full" aria-disabled={detail.trim().length<10} href={detail.trim().length<10?undefined:'mailto:'+SUPPORT_EMAIL+'?subject='+encodeURIComponent('Kelime Teneffüsü · '+kind)+'&body='+encodeURIComponent(draft)}><Mail size={19}/>E-postayla gönder</a>}
  <p className="min-h-5" role="status">{status}</p>
  <button className="text-button support-preview-toggle" aria-expanded={showPreview} aria-controls="support-preview-panel" onClick={()=>setShowPreview(!showPreview)}>Rapor metnini {showPreview?'gizle':'gör'}</button><div id="support-preview-panel" hidden={!showPreview}><label htmlFor="support-preview" className="sr-only">Rapor metni</label><textarea className="w-full" ref={preview} id="support-preview" value={draft} readOnly rows={7}/></div>
 </div>;
}
