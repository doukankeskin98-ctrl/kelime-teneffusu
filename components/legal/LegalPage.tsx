import type {ReactNode} from 'react';
import Link from 'next/link';
import {BrandMark} from '../ui/BrandMark';
import {pageColors as c} from '../ui/theme-colors';
const wrap={minHeight:'100dvh',background:c.background,padding:'32px 16px',color:c.ink} as const;
const card={maxWidth:680,margin:'0 auto',background:c.surface,borderRadius:24,padding:'28px 24px',lineHeight:1.6,fontSize:16} as const;
/** Plain, readable public page for store links. No scripts, no tracking. */
export function LegalPage({title,updated,children}:{title:string;updated?:string;children:ReactNode}){
 return <main style={wrap}><article style={card}>
  <Link href="/" style={{display:'inline-flex',alignItems:'center',gap:10,color:c.accent,fontWeight:700,textDecoration:'none'}}><BrandMark size={32}/>Kelime Teneffüsü</Link>
  <h1 style={{fontSize:30,lineHeight:1.2,margin:'20px 0 4px',color:c.heading}}>{title}</h1>
  {updated&&<p style={{margin:'0 0 20px',fontSize:14,color:c.muted}}>Son güncelleme: {updated}</p>}
  <div className="legal-copy">{children}</div>
 </article></main>;
}
export const H2=({children}:{children:ReactNode})=><h2 style={{fontSize:20,margin:'28px 0 8px',color:c.heading}}>{children}</h2>;
