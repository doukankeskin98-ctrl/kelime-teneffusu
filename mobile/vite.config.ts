import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {translations} from '../build/i18n-plugin.mjs';
import {keepFaultMaps} from '../build/fault-maps.mjs';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const pilotVersion='0.59.1-pilot.1';

export default defineConfig(({mode})=>{
 const pilot=mode==='journey-pilot';
 return {
  root:root+'mobile',publicDir:root+'public',resolve:{alias:{'@':root}},
  define:{__KT_LOCAL_JOURNEY_PILOT__:JSON.stringify(pilot),__KT_RELEASED_WEB_JOURNEY__:JSON.stringify(!pilot),__KT_LANGUAGES__:'true'},
  plugins:[translations(),react(),keepFaultMaps(root),...(pilot?[{
   name:'journey-pilot-version',
   transformIndexHtml:(html:string)=>html.replace(/<title>.*?<\/title>/,'<title>Kelime Teneffüsü · Yerel pilot</title>'),
   generateBundle(){this.emitFile({type:'asset',fileName:'pilot.json',source:JSON.stringify({version:pilotVersion,chapters:872})});}
  } satisfies import('vite').Plugin]:[])],
  build:{outDir:root+(pilot?'dist-pilot':'dist-mobile'),emptyOutDir:true,target:'safari15',cssTarget:'safari15',sourcemap:pilot?false:'hidden'},
  server:{host:'127.0.0.1',port:5174}
 };
});
