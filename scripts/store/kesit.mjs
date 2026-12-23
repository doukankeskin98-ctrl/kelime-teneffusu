// Photographs parts of the running game on a clear background, at full resolution.
import {execFileSync} from 'node:child_process';
import path from 'node:path';
export function cutter(p,{out,scale,temp,parts=process.env.PARTS??'.targets-panel,.board-panel',hide=process.env.HIDE??'.solo-control-dock,.play-notice,.sr-only,.play-praise,.selection-preview,.selection-bubble',box=process.env.BOX??'.viewport-targets,.letter-board',pad=Number(process.env.PAD??16)}){
 const show=`html[data-cut],html[data-cut] body{background:transparent!important}html[data-cut] body *,html[data-cut] ::backdrop{visibility:hidden!important}html[data-cut] :is(${parts}),html[data-cut] :is(${parts}) *{visibility:visible!important}html[data-cut] :is(${hide}),html[data-cut] :is(${hide}) *{visibility:hidden!important}`;
 return async name=>{
  const area=await p.evaluate(`(()=>{if(!document.getElementById('cut-style'))document.head.append(Object.assign(document.createElement('style'),{id:'cut-style',textContent:${JSON.stringify(show)}}));document.documentElement.dataset.cut='';const r=[...document.querySelectorAll(${JSON.stringify(box)})].map(e=>e.getBoundingClientRect()).filter(r=>r.width);const m=${pad},x=Math.max(0,Math.min(...r.map(r=>r.x))-m),y=Math.max(0,Math.min(...r.map(r=>r.y))-m);return {x,y,width:Math.min(innerWidth,Math.max(...r.map(r=>r.right))+m)-x,height:Math.min(innerHeight,Math.max(...r.map(r=>r.bottom))+m)-y}})()`);
  await p.send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}});
  const whole=path.join(temp,'whole.png');await p.screenshot(whole);
  await p.evaluate(`delete document.documentElement.dataset.cut`);await p.send('Emulation.setDefaultBackgroundColorOverride',{});
  const file=out.replace(/\.png$/,name?`-${name}.png`:'.png'),[X,Y,W,H]=[area.x,area.y,area.width,area.height].map(v=>Math.round(v*scale));
  execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i',whole,'-vf',`crop=min(${W}\\,iw-${X}):min(${H}\\,ih-${Y}):${X}:${Y}`,'-frames:v','1',file]);console.log(file.split('/').at(-1),W+'×'+H);
 };
}
