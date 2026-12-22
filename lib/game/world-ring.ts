/** One arc per chapter around a world medallion (pathLength 360). Six-chapter worlds keep
 * their original arcs; longer worlds use shorter ones so round line ends never touch. */
export function ringArc(index:number,count:number,sixDash:number,sixOffset:number){
 const step=360/count,dash=count===6?sixDash:Math.max(1,step-(60-sixDash)*(count>12?.78:1)),offset=count===6?sixOffset:(step-dash)/2;
 return {strokeDasharray:`${dash} ${360-dash}`,angle:index*step-90+offset,dash};
}
