// Paint audit evaluated in the page (durum-taramasi.mjs, outcome-catalogue.mjs).
// Returns one row per violation: low contrast or a shadow inside a small painted box, text
// covered by another element of the same layer, overlapping text, clipped or off-screen text,
// painted boxes covering each other, and a home label touching the next tile.
export function paintAudit(){
 const vw=innerWidth,vh=innerHeight,out=[];
 const rgba=v=>{const m=v.match(/[\d.]+/g)?.map(Number)??[0,0,0,0];return {r:m[0],g:m[1],b:m[2],a:m[3]??1};};
 const lum=({r,g,b})=>[r,g,b].map(c=>{c/=255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4;}).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
 const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 const visible=el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true});
 const texts=[];
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 for(let n=walker.nextNode();n;n=walker.nextNode()){
  const el=n.parentElement,label=n.textContent.trim();
  if(!label||!el||!visible(el)||el.closest('script,style,[data-cell],.letter-board'))continue;
  // Screen-reader-only copy is clipped to a 1 px box on purpose.
  let hidden=false;for(let p=el,i=0;p&&i<4;p=p.parentElement,i++){const b=p.getBoundingClientRect();if((b.width<=1||b.height<=1)&&getComputedStyle(p).overflow!=='visible'){hidden=true;break;}}
  if(hidden)continue;
  const range=document.createRange();range.selectNodeContents(n);
  const r=range.getBoundingClientRect();if(r.width<1||r.height<1)continue;
  if(r.bottom<0||r.top>vh)continue;
  // Only text the player can see. Text under an open window is skipped; text covered by
  // another element of its own layer (a chip on a label) is a violation.
  // A label that takes no touches (the word counter on the title band) is invisible to
  // elementFromPoint, so it is made hittable for this one question and then put back.
  const passive=getComputedStyle(el).pointerEvents==='none',inline=passive?[el.style.getPropertyValue('pointer-events'),el.style.getPropertyPriority('pointer-events')]:null;
  if(passive)el.style.setProperty('pointer-events','auto','important');
  const hit=document.elementFromPoint(Math.min(vw-1,Math.max(0,r.left+r.width/2)),Math.min(vh-1,Math.max(0,r.top+r.height/2)));
  if(inline){if(inline[0])el.style.setProperty('pointer-events',inline[0],inline[1]);else el.style.removeProperty('pointer-events');}
  if(!hit)continue;
  if(!(hit===el||el.contains(hit)||hit.contains(el))){
   const top=[...document.querySelectorAll('dialog[open]')].at(-1);
   const inLayer=x=>top?top.contains(x):!x.closest('dialog[open]');
   // Content scrolled under a window's header or footer is normal scrolling, not a collision.
   let scroller=el.parentElement;while(scroller&&!(/auto|scroll/.test(getComputedStyle(scroller).overflowY)&&scroller.scrollHeight>scroller.clientHeight+1))scroller=scroller.parentElement;
   if(scroller&&!scroller.contains(hit))continue;
   // The match countdown covers the page on purpose, like a window. Named, never inferred:
   // the home screen's own full-screen layers must still be audited.
   const veil=hit.closest('.countdown-overlay,.sprint-countdown');
   if(veil&&!veil.contains(el))continue;
   // A title faded to opacity 0 under a notice is hidden on purpose; it does not cover.
   if(inLayer(el)&&inLayer(hit)&&visible(hit)&&!hit.closest('[aria-hidden=true]')&&getComputedStyle(hit).pointerEvents!=='none')out.push({kind:'örtülü yazı',text:label,detail:'üstünde: '+(hit.textContent.trim().slice(0,30)||hit.className||hit.tagName)});
   continue;
  }
  texts.push({el,label,r});
  const css=getComputedStyle(el),fs=parseFloat(css.fontSize),bold=Number(css.fontWeight)>=700;
  // The nearest small painted box behind the text: a chip, badge or pill.
  let box=null;
  for(let p=el,i=0;p&&i<3;p=p.parentElement,i++){
   const c=getComputedStyle(p),bg=rgba(c.backgroundColor),b=p.getBoundingClientRect();
   if(bg.a>=.85){if(b.width<=220&&b.height<=64&&b.left<=r.left+1&&b.right>=r.right-1)box={p,c,bg,b};break;}
   if(c.backgroundImage!=='none')break;
  }
  if(box){
   const color=rgba(css.color),need=(fs>=24||(bold&&fs>=18.66))?3:4.5,cr=ratio(color,box.bg);
   if(cr<need)out.push({kind:'kontrast',text:label,detail:`${cr.toFixed(2)}:1 < ${need}:1 (${css.color} / ${box.c.backgroundColor})`});
   const shadow=css.textShadow;
   if(shadow&&shadow!=='none'&&lum(box.bg)>.35)out.push({kind:'açık zeminde gölge',text:label,detail:shadow});
   if(css.webkitTextStrokeWidth&&parseFloat(css.webkitTextStrokeWidth)>0)out.push({kind:'çerçeveli yazı',text:label,detail:css.webkitTextStrokeWidth});
  }
  if(r.left<-1||r.right>vw+1)out.push({kind:'ekran dışı',text:label,detail:`${Math.round(r.left)}–${Math.round(r.right)} / ${vw}`});
  if((/hidden|clip/.test(css.overflowX)&&el.scrollWidth>el.clientWidth+1))out.push({kind:'kırpık',text:label,detail:`${el.scrollWidth}>${el.clientWidth}`});
 }
 for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++){
  const a=texts[i],b=texts[j];if(a.el===b.el||a.el.contains(b.el)||b.el.contains(a.el))continue;
  // Line boxes carry empty room above and below the letters: only the letters can collide.
  const ink=x=>{const size=parseFloat(getComputedStyle(x.el).fontSize),spare=Math.max(0,Math.min(x.r.height,size*1.6)-size*.8)/2;return {top:x.r.top+spare,bottom:x.r.bottom-spare};},p=ink(a),q=ink(b);
  const w=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),h=Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top);
  if(w<=2||h<=2)continue;
  const small=Math.min(a.r.width*(p.bottom-p.top),b.r.width*(q.bottom-q.top));
  if(w*h>small*.15)out.push({kind:'üst üste',text:a.label+' ⟷ '+b.label,detail:`${Math.round(w)}×${Math.round(h)} px`});
 }
 // Badges and chips must not cover each other (0.9.1: an album seal sat on a piece's tick).
 // Only the top layer: with a window open, the page behind it does not count.
 const layer=[...document.querySelectorAll('dialog[open]')].at(-1)??document.body;
 const chips=[...layer.querySelectorAll('*')].filter(e=>{
  if(!visible(e)||e.closest('[data-cell],.letter-board'))return false;
  if(layer!==document.body?false:e.closest('dialog[open]'))return false;
  const c=getComputedStyle(e),b=e.getBoundingClientRect();
  // Square boxes count too: 0.9.1's album seal covered a square piece tile.
  return rgba(c.backgroundColor).a>=.85&&b.width>=12&&b.width<=240&&b.height>=12&&b.height<=120&&b.bottom>0&&b.top<vh;
 });
 for(let i=0;i<chips.length;i++)for(let j=i+1;j<chips.length;j++){
  const a=chips[i],b=chips[j];if(a.contains(b)||b.contains(a))continue;
  const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
  const w=Math.min(x.right,y.right)-Math.max(x.left,y.left),h=Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top);
  // Only boxes painted over the same spot count; a dialog covering the page hides both.
  const top=document.elementFromPoint(Math.max(x.left,y.left)+w/2,Math.max(x.top,y.top)+h/2);
  if(w>2&&h>2&&top&&(a.contains(top)||b.contains(top)))out.push({kind:'rozet çakışması',text:(a.textContent.trim()||a.className)+' ⟷ '+(b.textContent.trim()||b.className),detail:`${Math.round(w)}×${Math.round(h)} px`});
 }
 // A label needs air before the next tile in its column (0.9.1 shipped them touching on short screens).
 const labels=[...document.querySelectorAll('.berrak-shortcut>b')],tiles=[...document.querySelectorAll('.berrak-shortcut>span')];
 for(const b of labels)for(const t of tiles){
  if(b.parentElement===t.parentElement||!visible(b)||!visible(t))continue;
  const x=b.getBoundingClientRect(),y=t.getBoundingClientRect();
  if(Math.min(x.right,y.right)-Math.max(x.left,y.left)<=0||y.top<x.top)continue;
  if(y.top-x.bottom<6)out.push({kind:'sıkışık',text:b.textContent+' → sonraki kutu',detail:`${Math.round(y.top-x.bottom)} px < 6 px`});
 }
 return out;
}
