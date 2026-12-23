import {Fragment,createElement,type ReactNode} from 'react';
import catalogue from './catalogue.json' with {type:'json'};
import {LANGUAGE} from './language.ts';

/** Turkish sentence → [English, German]. `{0}` is a value, `{0|level|levels}` a word that follows its number. */
const TABLE=catalogue as unknown as Record<string,readonly [string,string]>;
const COLUMN=LANGUAGE==='en'?0:1;
const PART=/\{(\d+)(?:\|([^|}]*)\|([^|}]*))?\}/g;
/** The translated sentence with the spaces of the original around it. */
function pattern(message:string){
 if(LANGUAGE==='tr')return message;
 const body=message.trim(),found=Object.hasOwn(TABLE,body)?TABLE[body]![COLUMN]:undefined;
 return found===undefined?message:message.slice(0,message.indexOf(body))+found+message.slice(message.indexOf(body)+body.length);
}
export function t(message:string,...values:unknown[]):string{
 const found=pattern(message);
 return values.length||found.includes('{')?found.replace(PART,(_,n:string,one?:string,other?:string)=>one===undefined?String(values[Number(n)]):Number(values[Number(n)])===1?one:other!):found;
}
/** The same for a sentence with elements in it: each `{n}` keeps its own element. */
export function m(message:string,...values:ReactNode[]):ReactNode{
 const found=pattern(message),out:ReactNode[]=[];let at=0;
 for(const part of found.matchAll(PART)){
  if(part.index>at)out.push(found.slice(at,part.index));
  const value=values[Number(part[1])];out.push(part[2]===undefined?value:Number(value)===1?part[2]:part[3]);at=part.index+part[0].length;
 }
 if(at<found.length)out.push(found.slice(at));
 return createElement(Fragment,null,...out);
}
