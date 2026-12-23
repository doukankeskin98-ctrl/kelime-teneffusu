/** Eight patterns for eight inks, drawn in board cells; hidden by CSS until "Desenli çizgiler" is on. Seats use the first four. */
const stroke={stroke:'white',strokeWidth:.075,fill:'none'} as const;
export function InkPatterns(){
 return <defs>
  <pattern id="kt-ink-0" width=".21" height=".21" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M.1 0v.21" {...stroke}/></pattern>
  <pattern id="kt-ink-1" width=".25" height=".25" patternUnits="userSpaceOnUse"><circle cx=".125" cy=".125" r=".062" fill="white"/></pattern>
  <pattern id="kt-ink-2" width=".24" height=".24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M.12 0v.24M0 .12h.24" {...stroke} strokeWidth={.055}/></pattern>
  <pattern id="kt-ink-3" width=".21" height=".21" patternUnits="userSpaceOnUse"><path d="M.1 0v.21" {...stroke}/></pattern>
  <pattern id="kt-ink-4" width=".21" height=".21" patternUnits="userSpaceOnUse"><path d="M0 .1h.21" {...stroke}/></pattern>
  <pattern id="kt-ink-5" width=".32" height=".21" patternUnits="userSpaceOnUse"><path d="M-.02 .16L.08 .05.24 .16.34 .05" {...stroke} strokeWidth={.06}/></pattern>
  <pattern id="kt-ink-6" width=".32" height=".32" patternUnits="userSpaceOnUse"><circle cx=".16" cy=".16" r=".095" {...stroke} strokeWidth={.05}/></pattern>
  <pattern id="kt-ink-7" width=".28" height=".28" patternUnits="userSpaceOnUse"><path d="M0 0h.14v.14H0zM.14 .14h.14v.14H.14z" fill="white"/></pattern>
 </defs>;
}
