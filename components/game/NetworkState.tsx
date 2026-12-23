'use client';
import {RefreshCw} from '@/components/ui/icons';
import {Button} from '@/components/ui/GameUI';
import {BirdState} from './BirdState';
/** A quiet notice inside a page that keeps working: what is missing right now and how to try again. */
export function NetworkState({onRetry}:{onRetry:()=>void}){
 return <div role="status"><BirdState small pose="sad" title="Arena bilgilerin gelmedi" action={<Button kind="secondary" onClick={onRetry}><RefreshCw size={18} aria-hidden="true"/>Yeniden dene</Button>}>Sunucuya ulaşamadım. Bağlantı gelince burada görünür.</BirdState></div>;
}
