import assert from 'node:assert/strict';
import {test} from 'node:test';
import {daysAway} from '../lib/game/welcome-back.ts';
const played=(...days:string[])=>({days,opened:[],spent:[]});
test('the swallow greets a player who has been away, and only then',()=>{
 assert.equal(daysAway(undefined,'2026-12-24'),0);assert.equal(daysAway(played(),'2026-12-24'),0);
 assert.equal(daysAway(played('2026-12-01','2026-12-24'),'2026-12-24'),0);assert.equal(daysAway(played('2026-12-22'),'2026-12-24'),0);
 assert.equal(daysAway(played('2026-12-21'),'2026-12-24'),3);assert.equal(daysAway(played('2026-10-01','2026-12-30'),'2027-01-05'),6);
 assert.equal(daysAway(played('2027-01-05'),'2026-12-24'),0);
});
