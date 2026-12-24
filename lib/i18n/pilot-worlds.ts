import type {Pilot} from './pilot.ts';
import {LANGUAGE} from './language.ts';
import {pilotWorlds} from './pilot-data.ts';
import {pilotCards} from './pilot-cards.ts';

export const PILOT:Pilot|null=LANGUAGE==='tr'?null:{...pilotWorlds(LANGUAGE),cards:pilotCards(LANGUAGE)};
