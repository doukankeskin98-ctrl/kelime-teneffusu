// Source maps stay on this Mac, one folder per build number, so the owner page can turn "index-abc.js:40:1200"
// back into a file and a line. They never travel inside the app.
import {existsSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {SourceMap} from 'node:module';
export const FAULT_MAPS='hata-haritalari';
const buildName=root=>{
 const project=readFileSync(path.join(root,'ios/App/App.xcodeproj/project.pbxproj'),'utf8');
 return `${JSON.parse(readFileSync(path.join(root,'package.json'),'utf8')).version}-${/CURRENT_PROJECT_VERSION = (\d+);/.exec(project)?.[1]??'0'}`;
};
export function keepFaultMaps(root,{store=path.join(root,FAULT_MAPS)}={}){
 return {name:'keep-fault-maps',apply:'build',writeBundle(options){
  const folder=path.join(options.dir,'assets'),target=path.join(store,buildName(root));
  const maps=existsSync(folder)?readdirSync(folder).filter(name=>name.endsWith('.js.map')):[];
  if(!maps.length)return;
  // Added, never cleared: another build under the same number must not lose the maps of the one players have.
  mkdirSync(target,{recursive:true});
  for(const name of maps){
   const file=path.join(folder,name),{sourcesContent:_,...map}=JSON.parse(readFileSync(file,'utf8'));
   writeFileSync(path.join(target,name+'.gz'),gzipSync(JSON.stringify(map)));rmSync(file);
  }
 }};
}
/** "Solo-abc.js:12:3456" → "components/game/Solo.tsx:304", or null when no kept build has that file. */
export function sourcePlace(place,store){
 const [name,line,column]=place.split(':');if(!existsSync(store))return null;
 for(const build of readdirSync(store)){
  const file=path.join(store,build,name+'.map.gz');if(!existsSync(file))continue;
  const found=new SourceMap(JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'))).findEntry(Number(line)-1,Math.max(0,Number(column)-1));
  if(!found.originalSource)return null;
  return `${found.originalSource.replace(/^(?:\.\.\/)+/,'').replace(/^.*node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?/,'')}:${found.originalLine+1}`;
 }
 return null;
}
