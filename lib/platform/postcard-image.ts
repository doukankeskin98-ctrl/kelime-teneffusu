/** Paints the postcard on the screen as a picture that can be sent. No player name, code or link
 * is on it: only the world, its counts, the date and the game's own name. */
export type PostcardShare='shared'|'cancelled'|'saved'|'failed';
export interface NativePicture {shareImage(data:{image:string;title:string}):Promise<{status:string}>}
let native:NativePicture|null=null;
export function setNativePicture(driver:NativePicture|null){native=driver;}

const load=(src:string)=>new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.decoding='async';image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('görsel yüklenemedi'));image.src=src;});
const num=(node:Element,name:string)=>Number(node.getAttribute(name)??0);

/** Safari can leave a picture inside an SVG image blank on the first draw: the two pictures are
 * therefore painted by the canvas itself and taken out of the serialized drawing. */
export async function paintPostcard(card:SVGSVGElement,width=1080,height=1350):Promise<Blob>{
 const box=card.viewBox.baseVal,canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const c=canvas.getContext('2d');if(!c)throw new Error('çizim alanı açılamadı');
 const photo=card.querySelector('[data-photo]')!,picture=photo.querySelector('image')!,stamp=card.querySelector('[data-stamp] image')!;
 const copy=card.cloneNode(true) as SVGSVGElement;copy.querySelectorAll('image').forEach(node=>node.remove());
 copy.removeAttribute('class');copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
 const scale=width*.88/box.width;copy.setAttribute('width',String(box.width*scale));copy.setAttribute('height',String(box.height*scale));
 const font=getComputedStyle(card).fontFamily;copy.setAttribute('font-family',font);
 const drawing='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(copy));
 const [scenery,bird,paper]=await Promise.all([load(picture.getAttribute('href')!),load(stamp.getAttribute('href')!),load(drawing)]);
 const sky=c.createLinearGradient(0,0,0,height);sky.addColorStop(0,'#6a3df0');sky.addColorStop(1,'#3b1aa6');c.fillStyle=sky;c.fillRect(0,0,width,height);
 c.save();c.translate(width/2,height*.46);c.fillStyle='rgba(255,215,110,.16)';
 for(let i=0;i<15;i++){c.rotate(Math.PI*2/15);c.beginPath();c.moveTo(0,0);c.lineTo(width*1.2,-width*.1);c.lineTo(width*1.2,width*.1);c.fill();}
 c.restore();
 c.save();c.translate(width/2,height*.455);c.rotate(-.045);c.scale(scale,scale);c.translate(-box.width/2,-box.height/2);
 c.shadowColor='rgba(18,8,52,.45)';c.shadowBlur=42;c.shadowOffsetY=20;c.fillStyle='#fffdf6';c.beginPath();if(c.roundRect)c.roundRect(0,0,box.width,box.height,8);else c.rect(0,0,box.width,box.height);c.fill();c.shadowColor='transparent';
 const x=num(photo,'x'),y=num(photo,'y'),w=num(photo,'width'),h=num(photo,'height');
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.drawImage(scenery,x,y+num(picture,'y'),num(picture,'width'),num(picture,'height'));c.restore();
 c.drawImage(paper,0,0,box.width,box.height);
 c.drawImage(bird,num(stamp,'x'),num(stamp,'y'),num(stamp,'width'),num(stamp,'height'));
 c.restore();
 c.drawImage(bird,width*.05,height*.7,width*.27,width*.27);
 c.fillStyle='#fff';c.textAlign='left';c.textBaseline='middle';c.font=`800 ${Math.round(width*.052)}px ${font}`;c.fillText('Kelime Teneffüsü',width*.35,height*.83);
 c.fillStyle='#e2d8ff';c.font=`600 ${Math.round(width*.033)}px ${font}`;c.fillText('Kelimelerle dünya turu',width*.35,height*.872);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('resim oluşmadı')),'image/jpeg',.92));
}
const base64=(blob:Blob)=>new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]??'');reader.onerror=()=>reject(new Error('resim okunamadı'));reader.readAsDataURL(blob);});

export async function sharePostcard(card:SVGSVGElement,title:string):Promise<PostcardShare>{
 try{
  const blob=await paintPostcard(card);
  if(native){const {status}=await native.shareImage({image:await base64(blob),title});return status==='shared'||status==='copied'?'shared':status==='cancelled'?'cancelled':'failed';}
  const file=new File([blob],'kartpostal.jpg',{type:'image/jpeg'});
  if(navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file],title});return 'shared';}
   catch(error){if((error as {name?:string}|null)?.name==='AbortError')return 'cancelled';}
  }
  const link=document.createElement('a'),url=URL.createObjectURL(blob);link.href=url;link.download='kartpostal.jpg';link.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
  return 'saved';
 }catch{return 'failed';}
}
