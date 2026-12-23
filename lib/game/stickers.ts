import {expeditionById} from './discovery.ts';
import {paintedPiece} from './travel-content.ts';
/** Album stickers: one painted picture for each album piece. The picture belongs to the piece's own
 * name, so "Cep pusulası" is the same compass in every album. Presentation only: which stickers a
 * player owns is still counted from finished chapters in discovery.ts. */
export const stickerSlug=(piece:string)=>piece.toLocaleLowerCase('tr').replaceAll('ı','i').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-');
/** The painted sticker, or null for a place that does not exist. Every piece has its picture on
 * disk (tests/premium-feel.test.ts), so a new world cannot ship without its six stickers. */
export function stickerImage(worldId:string,index:number):string|null{
 const piece=Number.isInteger(index)?expeditionById(worldId)?.pieces[index]:undefined;
 return piece?`/art/stickers/${stickerSlug(paintedPiece(worldId,index)??piece)}-v1.webp`:null;
}
