import {readErrorBucket} from './error-place.ts';
/** Server-side allow list for anonymous counters (day, event, bucket only). */
const EVENTS=new Set(['story_start','story_step','story_complete','first_word','level_start','level_complete','selection_miss','challenge_start','challenge_complete','invite_share','arena_start','arena_complete','auth_complete','input_feedback','frame_sample','client_error','app_open','cohort_start','retention_day1','retention_day7','chapter_start','chapter_finish']);
const CHAPTER_EVENTS=new Set(['chapter_start','chapter_finish']),BUCKETS=new Set(['count','under17','under34','under50','under100','under250','under1000','over1000','under15s','under30s','under60s','over60s','under120s','over120s']);
/** Chapter events carry only a chapter number (n1–n999); a fault carries a known screen and a spot in our code;
 * every other event uses the fixed buckets. */
export function validMetric(event:unknown,bucket:unknown){return typeof event==='string'&&EVENTS.has(event)&&typeof bucket==='string'&&(CHAPTER_EVENTS.has(event)?/^n[1-9]\d{0,2}$/.test(bucket):BUCKETS.has(bucket)||event==='client_error'&&readErrorBucket(bucket)!==null);}
