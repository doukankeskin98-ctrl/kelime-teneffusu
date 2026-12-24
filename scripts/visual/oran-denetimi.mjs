// Proportion and alignment audit evaluated in the page (11 December 2026).
// The paint audit catches what is unreadable; this one catches what looks out of place:
//  - kayık ortalama: a lone box or a centred label that sits 1.5–40 px off its parent's centre
//  - kenar kayması: two wide blocks whose left or right edges differ by 1–4 px
//  - asimetrik kenar: a wide block with unequal left and right margins in its window
//  - kayık liste: a list drawn without markers that still keeps the marker indent, so its row sits to the right
//  - düzensiz boy: same-kind siblings in one row with different heights, or grid tiles of different widths
//  - düzensiz aralık: same-kind stacked siblings with uneven gaps
//  - kayık düğme yazısı: a text-only button whose label is off its vertical or horizontal centre
//  - küçük dokunma alanı: a control whose hit area is under 44×44 pt (Apple HIG)
//  - güvenli alan: fixed text or a control under the notch or the home indicator
//  - örtülü düğme: a control whose centre is covered by another element
// An element marked data-oran-serbest="<reason>" is skipped with its subtree (an intentional shape,
// e.g. the 2-1-3 podium). The board has its own gate (tahta-yerlesim-olcumu.mjs) and is skipped.
// Usage: page.evaluate(`(${ratioAudit})(${JSON.stringify({top,bottom})})`)
export function ratioAudit(insets={top:0,bottom:0}){
 const vw=innerWidth,vh=innerHeight,out=[];
 const top=[...document.querySelectorAll('dialog[open]')].at(-1);
 const root=top??document.body;
 const skip=e=>!!e.closest('[data-oran-serbest],[data-cell],.letter-board,svg,canvas')||(!top&&!!e.closest('dialog[open]'));
 const shown=e=>{if(!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<vh&&r.right>0&&r.left<vw;};
 const name=e=>(e.getAttribute('aria-label')||e.textContent||e.className||e.tagName).toString().replace(/\s+/g,' ').trim().slice(0,40);
 const kind=e=>e.tagName+'.'+[...e.classList].filter(c=>!/^(is-|active|selected|on$|off$|current|done|locked)/.test(c)).sort().join('.');
 const painted=e=>{const c=getComputedStyle(e);return (c.backgroundColor!=='rgba(0, 0, 0, 0)'&&!c.backgroundColor.endsWith(', 0)'))||c.backgroundImage!=='none'||parseFloat(c.borderTopWidth)>0||c.boxShadow!=='none';};
 const scrollable=e=>{for(let p=e.parentElement;p;p=p.parentElement){const c=getComputedStyle(p);if(/auto|scroll/.test(c.overflowY)&&p.scrollHeight>p.clientHeight+1)return p;}return null;};
 const contentBox=p=>{const r=p.getBoundingClientRect(),c=getComputedStyle(p);return {left:r.left+parseFloat(c.borderLeftWidth)+parseFloat(c.paddingLeft),right:r.right-parseFloat(c.borderRightWidth)-parseFloat(c.paddingRight),top:r.top+parseFloat(c.borderTopWidth)+parseFloat(c.paddingTop),bottom:r.bottom-parseFloat(c.borderBottomWidth)-parseFloat(c.paddingBottom)};};
 const all=[...root.querySelectorAll('*')].filter(e=>!skip(e)&&shown(e));
 const add=(kindName,e,detail)=>out.push({kind:kindName,text:name(e),detail});
 // Whether a box centres its text: in a flex or grid box the text is an anonymous item placed by
 // justify-content, and text-align does nothing.
 const centres=c=>/flex|grid/.test(c.display)?/center/.test(c.justifyContent)||(/grid/.test(c.display)&&/center/.test(c.justifyItems)):c.textAlign==='center';

 // Kayık ortalama: a painted box alone on its row, almost but not exactly centred in its parent.
 for(const e of all){
  if(!painted(e))continue;const p=e.parentElement;if(!p||p===document.documentElement)continue;
  const pc=getComputedStyle(p);if(pc.display==='contents'||pc.position==='static'&&getComputedStyle(e).position==='absolute')continue;
  const r=e.getBoundingClientRect(),cb=contentBox(p);if(cb.right-cb.left<r.width+16)continue;
  const row=[...p.children].filter(s=>s!==e&&shown(s)&&!skip(s)).some(s=>{const q=s.getBoundingClientRect();return q.bottom>r.top+2&&q.top<r.bottom-2;});
  if(row)continue;
  const L=r.left-cb.left,R=cb.right-r.right;if(L<6||R<6)continue;
  const d=Math.abs(L-R);if(d>1.5&&d<=Math.min(40,Math.max(L,R)*.5))add('kayık ortalama',e,`sol ${Math.round(L)} / sağ ${Math.round(R)} px`);
 }
 // Kayık ortalama (yazı): a centred label whose text is off its own box's centre.
 for(const e of all){
  if(e.children.length||!e.textContent.trim())continue;const c=getComputedStyle(e);
  if(!centres(c)||/inline|list-item/.test(c.display))continue;
  // A marker drawn by ::before/::after is part of the centred group (a chevron after a label).
  if(['::before','::after'].some(p=>!/^(none|normal)$/.test(getComputedStyle(e,p).content)))continue;
  const range=document.createRange();range.selectNodeContents(e);const t=range.getBoundingClientRect(),cb=contentBox(e);
  if(t.width<1||cb.right-cb.left<t.width+8)continue;
  const d=Math.abs((t.left+t.right)/2-(cb.left+cb.right)/2);if(d>2)add('kayık ortalama',e,`yazı merkezden ${Math.round(d)} px kayık`);
 }
 // Kenar kayması ve asimetrik kenar: wide painted blocks in the top layer.
 // The album is a bound notebook: its page starts after the ring binding, so it is measured from there.
 const sheet=top?.matches('.sticker-album')?top.querySelector('.kt-body'):null;
 const frame=top?contentBox(sheet??top):{left:0,right:vw};
 // A tilted photo's bounding box is wider than the photo; its edges say nothing about the layout.
 const tilted=e=>{const m=/^matrix\(([^,]+), ([^,]+)/.exec(getComputedStyle(e).transform);return !!m&&Math.abs(Number(m[2]))>.01;};
 const blocks=all.filter(e=>painted(e)&&e.getBoundingClientRect().width>=(frame.right-frame.left)*.6&&e.getBoundingClientRect().height>=28&&getComputedStyle(e).position!=='fixed'&&!tilted(e));
 for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){
  const a=blocks[i],b=blocks[j];if(a.contains(b)||b.contains(a))continue;
  const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
  const dl=Math.abs(x.left-y.left),dr=Math.abs(x.right-y.right);
  if(dl>1&&dl<=4)add('kenar kayması',a,`sol kenar ${Math.round(x.left)} ↔ ${Math.round(y.left)} (${name(b)})`);
  else if(dr>1&&dr<=4)add('kenar kayması',a,`sağ kenar ${Math.round(x.right)} ↔ ${Math.round(y.right)} (${name(b)})`);
 }
 for(const e of blocks){
  const r=e.getBoundingClientRect(),L=r.left-frame.left,R=frame.right-r.right;
  // A field with a button or an icon beside it is a row, not a lone block.
  const p=e.parentElement;if(p&&[...p.children].some(s=>s!==e&&shown(s)&&!/absolute|fixed/.test(getComputedStyle(s).position)&&(()=>{const q=s.getBoundingClientRect();return q.bottom>r.top+2&&q.top<r.bottom-2;})()))continue;
  // The last chip of a wrapped group stands alone on its line without being a lone block.
  if(p&&getComputedStyle(p).flexWrap==='wrap'&&p.children.length>1)continue;
  if(L>=0&&R>=0&&Math.abs(L-R)>1.5&&Math.min(L,R)<40)add('asimetrik kenar',e,`sol ${Math.round(L)} / sağ ${Math.round(R)} px`);
 }
 // Kayık liste: the indent of a bulleted list left on a drawn row (the four chest steps, 23 December 2026).
 for(const e of all){
  if(!e.matches('ul,ol')||[...e.children].some(li=>getComputedStyle(li).display==='list-item'&&getComputedStyle(li).listStyleType!=='none'))continue;
  const c=getComputedStyle(e),L=parseFloat(c.paddingLeft),R=parseFloat(c.paddingRight);if(Math.abs(L-R)>1.5)add('kayık liste',e,`iç boşluk sol ${Math.round(L)} / sağ ${Math.round(R)} px`);
 }
 // Düzensiz boy ve düzensiz aralık: same-kind siblings.
 // A tile placed across several columns on purpose (the Arena door) is not an odd one out.
 const spans=e=>{const c=getComputedStyle(e);return /span|-1/.test(c.gridColumnStart+' '+c.gridColumnEnd);};
 const parents=new Set(all.map(e=>e.parentElement).filter(Boolean));
 for(const p of parents){
  const pc=getComputedStyle(p);const kids=[...p.children].filter(e=>!skip(e)&&shown(e)&&(painted(e)||e.matches('button,[role=button],a')));
  const groups={};for(const k of kids)(groups[kind(k)]??=[]).push(k);
  for(const g of Object.values(groups)){
   if(g.length<2)continue;
   // A stamp printed at an angle keeps its own size; only its bounding box grows.
   const rs=g.map(e=>{const r=e.getBoundingClientRect();if(!tilted(e))return r;const w=e.offsetWidth,h=e.offsetHeight,x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;return {left:x-w/2,right:x+w/2,top:y-h/2,bottom:y+h/2,width:w,height:h};});
   for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){
    const a=rs[i],b=rs[j];
    const sameRow=Math.abs(a.top-b.top)<=2||Math.abs(a.bottom-b.bottom)<=2;
    if(sameRow&&Math.abs(a.height-b.height)>1.5)add('düzensiz boy',g[i],`${Math.round(a.height)} ↔ ${Math.round(b.height)} px (${name(g[j])})`);
    if(pc.display.includes('grid')&&Math.abs(a.width-b.width)>1.5&&!spans(g[i])&&!spans(g[j]))add('düzensiz boy',g[i],`genişlik ${Math.round(a.width)} ↔ ${Math.round(b.width)} px (${name(g[j])})`);
   }
   // Only a run of same-kind siblings with nothing else between them (a list), stacked in one column.
   const runs=[];let run=[];for(const k of [...p.children].filter(e=>shown(e))){if(kind(k)===kind(g[0])&&(!run.length||Math.abs(k.getBoundingClientRect().left-run[0].getBoundingClientRect().left)<=2))run.push(k);else{if(run.length)runs.push(run);run=kind(k)===kind(g[0])?[k]:[];}}if(run.length)runs.push(run);
   for(const col of runs.filter(r=>r.length>=3)){const cr=col.map(e=>e.getBoundingClientRect());const gaps=cr.slice(1).map((x,i)=>x.top-cr[i].bottom);const lo=Math.min(...gaps),hi=Math.max(...gaps);
    if(lo>=0&&hi-lo>1.5)add('düzensiz aralık',col[0],`aralıklar ${gaps.map(Math.round).join(', ')} px`);}
  }
 }
 // Kayık düğme yazısı: text-only buttons.
 for(const e of all){
  if(!e.matches('button,[role=button],a.button'))continue;
  // A picture scrolled out of the window still makes this a card, not a text-only button.
  const drawn=k=>{const q=k.getBoundingClientRect();return q.width>0&&q.height>0&&getComputedStyle(k).display!=='none'&&k.matches('svg,img,picture')};
  if([...e.querySelectorAll('*')].some(k=>drawn(k)||shown(k)&&(k.matches('svg,img,picture,i,[aria-hidden=true]')||k.children.length)))continue;
  const label=e.textContent.trim();if(!label)continue;
  const range=document.createRange();range.selectNodeContents(e);const t=range.getBoundingClientRect(),r=e.getBoundingClientRect();
  if(t.height<1||t.height>r.height*.8)continue;
  const c=getComputedStyle(e);const cb=contentBox(e);
  const dy=Math.abs((t.top+t.bottom)/2-(r.top+r.bottom)/2);
  const dx=centres(c)?Math.abs((t.left+t.right)/2-(cb.left+cb.right)/2):0;
  if(dy>2||dx>2)add('kayık düğme yazısı',e,`dikey ${Math.round(dy)} / yatay ${Math.round(dx)} px`);
 }
 // Küçük dokunma alanı: sample the 44×44 square around the control's centre (pseudo hit areas count).
 for(const e of all){
  if(!e.matches('button,a[href],[role=button],[role=tab],[role=switch],input:not([type=hidden]),select,summary')||e.disabled)continue;
  const r=e.getBoundingClientRect();if(r.width>=44&&r.height>=44)continue;
  const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;
  const own=(x,y)=>{if(x<0||y<0||x>=vw||y>=vh)return true;const h=document.elementFromPoint(x,y);return !!h&&(e===h||e.contains(h));};
  const w=r.width>=44||(own(cx-21.5,cy)&&own(cx+21.5,cy));
  const h=r.height>=44||(own(cx,cy-21.5)&&own(cx,cy+21.5));
  if(!own(cx,cy))continue; // reported below as örtülü düğme
  if(!w||!h)add('küçük dokunma alanı',e,`${Math.round(r.width)}×${Math.round(r.height)} px`);
 }
 // Örtülü düğme: a control whose centre is under something else cannot be tapped. Only a control
 // scrolled out of its scroller or off the screen is exempt.
 for(const e of all){
  if(!e.matches('button,a[href],[role=button],[role=tab],[role=switch],input:not([type=hidden]),select,summary')||e.disabled)continue;
  const r=e.getBoundingClientRect();if(r.width<=2||r.height<=2)continue;
  const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;if(cx<0||cy<0||cx>=vw||cy>=vh)continue;
  const sc=scrollable(e);if(sc){const q=sc.getBoundingClientRect();if(cx<q.left+1||cx>q.right-1||cy<q.top+1||cy>q.bottom-1)continue;}
  const h=document.elementFromPoint(cx,cy);
  // The match countdown covers the page on purpose (named, as in paint-audit.mjs).
  if(h&&h!==e&&!e.contains(h)&&!h.contains(e)&&!h.closest('.countdown-overlay,.sprint-countdown'))add('örtülü düğme',e,`üstünde: ${name(h)}`);
 }
 // Yazı düğmeye değiyor: a label running under a control it does not belong to (a long window
 // title under the close button). Text inside the control, or a control inside the text's box, is fine.
 const controls=all.filter(e=>e.matches('button,a[href],[role=button],[role=switch],input,select'));
 for(const e of all){
  if(e.closest('button,a[href],[role=button],[role=switch],label'))continue;
  // Text kept for screen readers only (a 1 px clipped box) is not painted.
  let clipped=false;for(let a=e;a&&!clipped;a=a.parentElement){const q=a.getBoundingClientRect();clipped=(q.width<=2||q.height<=2)&&getComputedStyle(a).overflow!=='visible';}
  if(clipped)continue;
  // A name cut with an ellipsis is painted only inside its own box.
  const sc=scrollable(e),own=getComputedStyle(e).overflowX==='visible'?null:e.getBoundingClientRect();
  for(const n of e.childNodes){
   if(n.nodeType!==3||!n.textContent.trim())continue;
   const range=document.createRange();range.selectNodeContents(n);
   for(const t of range.getClientRects()){
    for(const c of controls){
     if(c.contains(e)||e.contains(c))continue;
     // Content scrolled under a window's header or footer is clipped by its scroller there: only the
     // part each one shows inside its own scroller can collide.
     const cut=(a,box)=>box?{left:Math.max(a.left,box.left),right:Math.min(a.right,box.right),top:Math.max(a.top,box.top),bottom:Math.min(a.bottom,box.bottom),height:a.height}:a;
     const cs=scrollable(c);const t2=cut(cut(t,own),sc&&!sc.contains(c)?sc.getBoundingClientRect():null),q=cut(c.getBoundingClientRect(),cs&&!cs.contains(e)?cs.getBoundingClientRect():null);
     if(t2.right<=t2.left||t2.bottom<=t2.top||q.right<=q.left||q.bottom<=q.top)continue;
     const w=Math.min(t2.right,q.right)-Math.max(t2.left,q.left)+3,h=Math.min(t2.bottom,q.bottom)-Math.max(t2.top,q.top);
     // A transparent hit area laid over its own label (the word rack's target button) covers it whole.
     if(t.left>=q.left-.5&&t.right<=q.right+.5&&t.top>=q.top-.5&&t.bottom<=q.bottom+.5&&(()=>{const k=getComputedStyle(c);return k.backgroundImage==='none'&&/^(transparent|rgba\(.*, 0\))$/.test(k.backgroundColor);})())continue;
     if(w>0&&h>t.height*.3){add('yazı düğmeye değiyor',e,`${name(c)} ile ${Math.round(w-3)} px (en az 3 px boşluk)`);break;}
    }
   }
  }
 }
 // Güvenli alan: fixed text or controls under the notch or the home indicator.
 if(insets.top||insets.bottom)for(const e of all){
  const isControl=e.matches('button,a[href],[role=button],[role=tab],[role=switch],input,select');
  const hasText=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
  if(!isControl&&!hasText)continue;if(scrollable(e))continue;
  // A page taller than the screen scrolls as a whole; only what is pinned (fixed, sticky, a window) stays under the bands.
  if(document.scrollingElement.scrollHeight>vh+1){let pinned=false;for(let a=e;a&&!pinned;a=a.parentElement){const ps=getComputedStyle(a).position;pinned=ps==='fixed'||ps==='sticky'||a.tagName==='DIALOG';}if(!pinned)continue;}
  const r=e.getBoundingClientRect();
  if((r.width>1||r.height>1)&&/* said to VoiceOver only */((insets.top&&r.top<insets.top-1&&r.bottom>0)||(insets.bottom&&r.bottom>vh-insets.bottom+1&&r.top<vh)))add('güvenli alan',e,`${Math.round(r.top)}–${Math.round(r.bottom)} / güvenli ${insets.top}–${vh-insets.bottom}`);
 }
 const seen=new Set();return out.filter(x=>{const k=x.kind+x.text+x.detail;if(seen.has(k))return false;seen.add(k);return true;});
}
