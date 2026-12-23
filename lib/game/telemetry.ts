'use client';
import {appFetch} from '../platform/runtime.ts';
import {localJourneyPreview} from './progress-rollout.ts';
import {istanbulDay} from './engine.ts';
import {codePlace,errorBucket,harmlessNotice,type ErrorScreen} from './error-place.ts';
export const METRIC_EVENTS=['story_start','story_step','story_complete','first_word','level_start','level_complete','selection_miss','challenge_start','challenge_complete','invite_share','arena_start','arena_complete','auth_complete','input_feedback','frame_sample','client_error','app_open','cohort_start','retention_day1','retention_day7','chapter_start','chapter_finish'] as const;
/** Main-journey funnel: the bucket is only the chapter number (no player, device or timing). */
export const CHAPTER_EVENTS=new Set<MetricEvent>(['chapter_start','chapter_finish']);
export const chapterBucket=(n:number)=>Number.isSafeInteger(n)&&n>=1&&n<=999?'n'+n:null;
export type MetricEvent=typeof METRIC_EVENTS[number];
let consent=false;
const DAY=86400000;
const pilotKey='kt-local-chapter-metrics';
export function metricsConsent(value:boolean){consent=value;if(!value&&localJourneyPreview()){try{localStorage.removeItem(pilotKey);}catch{}}}
type PilotEvent='starts'|'finishes'|'misses'|'hints';
/** Offline aggregates for the opted-in playtest, with no paths, identity or upload. */
export function pilotMetric(chapter:string|undefined,event:PilotEvent,seconds=0){
 if(!consent||!chapter||!localJourneyPreview())return;
 try{
  const totals=JSON.parse(localStorage.getItem(pilotKey)??'{}');
  const item=totals[chapter]??{starts:0,finishes:0,misses:0,hints:0,times:[]};
  item[event]++;
  if(event==='finishes')item.times=[...item.times.slice(-49),Math.max(0,Math.round(seconds))];
  totals[chapter]=item;localStorage.setItem(pilotKey,JSON.stringify(totals));
 }catch{}
}
const startedKey='kt-metric-chapter-starts';
/** The funnel counts a chapter start once per device, so re-opening a chapter does not understate the finish rate. */
export function firstChapterStart(n:number,storage:()=>Pick<Storage,'getItem'|'setItem'>=()=>localStorage){
 try{const store=storage(),seen=new Set((store.getItem(startedKey)??'').split(',').filter(Boolean)),key=String(n);if(seen.has(key))return false;seen.add(key);store.setItem(startedKey,[...seen].join(','));return true;}catch{return true;}
}
export function track(event:MetricEvent,value?:number){
 if(!consent||localJourneyPreview()||typeof navigator==='undefined'||!navigator.onLine)return;
 const chapter=CHAPTER_EVENTS.has(event);if(chapter&&chapterBucket(value??0)===null)return;
 if(event==='chapter_start'&&!firstChapterStart(value!))return;
 const bucket=chapter?chapterBucket(value!)!:value===undefined?'count':event==='first_word'?(value<15000?'under15s':value<30000?'under30s':value<60000?'under60s':'over60s'):event==='level_complete'||event==='challenge_complete'?(value<60000?'under60s':value<120000?'under120s':'over120s'):(value<17?'under17':value<34?'under34':value<50?'under50':value<100?'under100':value<250?'under250':value<1000?'under1000':'over1000');
 send(event,bucket);
}
function send(event:MetricEvent,bucket:string){
 void appFetch('/api/metrics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,bucket}),keepalive:true}).catch(()=>{});
}
let screen:ErrorScreen='acilis';
/** Named while the screen is being drawn, so a fault in its very first drawing is counted under its own name. */
export function errorScreen(next:ErrorScreen){screen=next;}
const seen=new Set<string>();
/** Each place counts once per opening of the game: a fault repeating every frame is one fault. */
export function trackError(error:unknown,at?:Parameters<typeof codePlace>[1]){
 if(!consent||localJourneyPreview()||typeof navigator==='undefined'||!navigator.onLine)return;
 if(harmlessNotice(error instanceof Error?error.message:error))return;
 const bucket=errorBucket(screen,codePlace(error,at));if(seen.has(bucket)||seen.size>=20)return;
 seen.add(bucket);send('client_error',bucket);
}

export function recordVisit(){
 if(!consent)return;
 try{
  const today=istanbulDay();
  const raw=localStorage.getItem('kt-measurement-days'),state=raw?JSON.parse(raw) as {first:string;last:string;day1?:boolean;day7?:boolean}:null;
  if(!state||!/^\d{4}-\d{2}-\d{2}$/.test(state.first)){localStorage.setItem('kt-measurement-days',JSON.stringify({first:today,last:today}));track('cohort_start');track('app_open');return;}
  if(state.last===today)return;
  const days=Math.round((Date.parse(today+'T12:00:00Z')-Date.parse(state.first+'T12:00:00Z'))/DAY);
  if(days===1&&!state.day1){track('retention_day1');state.day1=true;}
  if(days===7&&!state.day7){track('retention_day7');state.day7=true;}
  state.last=today;localStorage.setItem('kt-measurement-days',JSON.stringify(state));track('app_open');
 }catch{}
}
