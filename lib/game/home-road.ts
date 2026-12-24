/** The road of the opening worlds on the map: three to a row, walked left to right and back again.
 * Presentation only. Numbers are percent across and pixels down, so the drawing and the pins agree. */
export const ROAD_COLUMNS=3,ROAD_ROW=118,/** Middle of a pin below the top of its row. */ROAD_PIN=38;
const column=(i:number)=>{const row=Math.floor(i/ROAD_COLUMNS),at=i%ROAD_COLUMNS;return row%2?ROAD_COLUMNS-1-at:at;};
export function roadPlace(i:number){
 const row=Math.floor(i/ROAD_COLUMNS),col=column(i);
 return {row:row+1,column:col+1,x:Math.round((col+.5)*10000/ROAD_COLUMNS)/100,y:row*ROAD_ROW+ROAD_PIN};
}
export const roadHeight=(count:number)=>Math.ceil(count/ROAD_COLUMNS)*ROAD_ROW;
/** The road from the first stop to stop `to`: a gentle wave along a row, a bend at its end. */
export function roadPath(to:number):string{
 if(to<1)return '';
 const start=roadPlace(0);let d=`M${start.x} ${start.y}`;
 for(let i=1;i<=to;i++){
  const a=roadPlace(i-1),b=roadPlace(i);
  if(a.row===b.row){const wave=i%2?9:-9;d+=`Q${Math.round((a.x+b.x)*50)/100} ${a.y+wave} ${b.x} ${b.y}`;}
  else{const side=a.x>50?100:0;d+=`C${side} ${a.y+8} ${side} ${b.y-8} ${b.x} ${b.y}`;}
 }
 return d;
}
