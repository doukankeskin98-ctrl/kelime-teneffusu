import * as turkish from './authored-worlds-data.ts';
import {PILOT} from '../i18n/pilot.ts';

/** The dated worlds of the language that is being played. */
export const AUTHORED_WORLDS=PILOT?.worlds??turkish.AUTHORED_WORLDS;
export const AUTHORED_WORLD_LEVELS=PILOT?.levels??turkish.AUTHORED_WORLD_LEVELS;
