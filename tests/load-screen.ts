import {existsSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,join,resolve} from 'node:path';
import ts from 'typescript';

const root=resolve(import.meta.dirname,'..'),nodeRequire=createRequire(import.meta.url);
/** Loads a real component with everything it imports, so its markup is exactly what a player gets.
 * `stubs` replaces modules by the name written in the import. */
export function loadScreen(file:string,stubs:Record<string,unknown>={}):Record<string,unknown>{
 const cache=new Map<string,Record<string,unknown>>();
 const load=(path:string):Record<string,unknown>=>{
  const known=cache.get(path);if(known)return known;
  const exports:Record<string,unknown>={};cache.set(path,exports);
  const code=ts.transpileModule(readFileSync(path,'utf8'),{fileName:path,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  const find=(name:string)=>{
   if(name in stubs)return stubs[name];
   if(!name.startsWith('.')&&!name.startsWith('@/'))return nodeRequire(name);
   const base=name.startsWith('@/')?join(root,name.slice(2)):resolve(dirname(path),name);
   const hit=[base,base+'.ts',base+'.tsx',join(base,'index.ts')].find(p=>/\.tsx?$/.test(p)&&existsSync(p));
   if(!hit)throw new Error(`${name} (${path}) bulunamadı`);
   return load(hit);
  };
  new Function('exports','require','module',code)(exports,find,{exports});
  return exports;
 };
 return load(join(root,file));
}
const React=nodeRequire('react'),{renderToStaticMarkup}=nodeRequire('react-dom/server');
export const render=(component:unknown,props:Record<string,unknown>,...children:unknown[]):string=>renderToStaticMarkup(React.createElement(component,props,...children));
/** The words a player reads, without the markup. */
export const words=(html:string)=>html.replace(/<[^>]+>/g,' ').replace(/&#x27;/g,'’').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
