/** Daily puzzle is hidden from players (10 Dec 2026). Code and server stay, so it can return with one line. */
export const DAILY_PUZZLE_ENABLED=false;
/** Hidden-theme mode ("Gizli tema") is hidden from players (11 Dec 2026): small board, guessable answer.
 * Code, saves and earned unlocks stay; existing challenge links still resolve.
 * Its clue-card styles were removed in 0.9.3 (restore from app/modes.css at 34a840a if re-enabled). */
export const MYSTERY_ENABLED=false;
/** English, German, Spanish and French are a trial on the phone. They have their own journey, albums, notebook, Arena,
 * challenges, quick rounds, stories, free play, clue hunt and practice. The season calendar and the dated extra chapters
 * are written around Turkish days and stay Turkish only.
 * Game Center keeps the best number a player reached in any language. */
export {TRIAL as TRIAL_LANGUAGE} from '../i18n/language.ts';
