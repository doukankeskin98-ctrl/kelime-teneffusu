import {Star} from '@/components/ui/icons';

/** The stars of a finished game at the end of its row. */
export function RowStars({stars}:{stars:number}){
 return <span className="flex" role="img" aria-label={`${stars} yıldız`}>{[0,1,2].map(i=><Star key={i} size={13} fill={i<stars?'currentColor':'none'}/>)}</span>;
}
