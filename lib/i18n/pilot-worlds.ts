import type {Pilot} from './pilot.ts';
import {LANGUAGE} from './language.ts';
import {PILOT_WORLDS} from './pilot-data.ts';

export const PILOT:Pilot|null=LANGUAGE==='tr'?null:PILOT_WORLDS[LANGUAGE];
