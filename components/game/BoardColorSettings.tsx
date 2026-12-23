'use client';
import {Check} from '@/components/ui/icons';
import {BOARD_COLORS,type BoardColor} from '@/lib/game/board-color';
export function BoardColorSettings({value='white',onChange}:{value?:BoardColor;onChange:(color:BoardColor)=>void}){
 return <fieldset className="board-color-settings"><legend>Tahta rengi</legend><p>Tercihin profilinle saklanır.</p><div className="board-color-options">{BOARD_COLORS.map(color=><button type="button" key={color.id} aria-pressed={value===color.id} onClick={()=>onChange(color.id)}><span className="board-color-preview grid place-content-center rounded-md px-1" style={{background:color.paper}} aria-hidden="true">A B<br/>C Ç</span><b>{color.name}</b><small aria-hidden="true">{value===color.id?<Check size={18}/>:null}</small></button>)}</div></fieldset>;
}
