import {pageColors} from './theme-colors';
/** Interim purple K mark (owner will replace with the final logo). Inline: no extra request, no layout shift. */
export function BrandMark({size=32,className=''}:{size?:number;className?:string}){
 return <svg className={className} width={size} height={size} viewBox="0 0 128 128" aria-hidden="true" focusable="false">
  <rect x="4" y="4" width="120" height="120" rx="34" fill={pageColors.markFill} stroke={pageColors.markGold} strokeWidth="4"/>
  <path fill={pageColors.markGold} d="M37 31h15v30l28-30h20L68 64l33 34H80L52 68v30H37z"/>
 </svg>;
}
