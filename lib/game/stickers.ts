/** Album stickers: six per world, one for each album piece. Presentation only; the pieces
 * themselves are still counted from finished chapters in discovery.ts. */
const PAINTED:Record<string,string>={'amsterdam-bahar':'amsterdam'};
/** The painted sticker, or null while this world's set has not been drawn: the album then
 * shows a cut-out of the world's own scene instead (StickerArt). */
export function stickerImage(worldId:string,index:number):string|null{
 const set=PAINTED[worldId];
 return set&&Number.isInteger(index)&&index>=0&&index<6?`/art/stickers/${set}/${index+1}-v1.webp`:null;
}
/** Which part of the tall scene each unpainted sticker is cut from (x%, y%). */
export const STICKER_CUTS=[[24,30],[74,34],[50,48],[22,64],[76,66],[50,80]] as const;
