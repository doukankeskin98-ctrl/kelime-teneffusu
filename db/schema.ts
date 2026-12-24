import { sqliteTable, text, integer, primaryKey, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
export const players=sqliteTable('players',{id:text('id').primaryKey(),nickname:text('nickname').notNull(),created:integer('created').notNull()});
export const rooms=sqliteTable('rooms',{id:text('id').primaryKey(),code:text('code').notNull().unique(),kind:text('kind').notNull(),phase:text('phase').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(0),expires:integer('expires').notNull(),updated:integer('updated').notNull()},t=>[index('room_queue').on(t.kind,t.phase,t.expires)]);
export const members=sqliteTable('members',{roomId:text('room_id').notNull(),userId:text('user_id').notNull(),active:integer('active').notNull().default(1)},t=>[primaryKey({columns:[t.roomId,t.userId]}),uniqueIndex('one_active_room_per_player').on(t.userId).where(sql`${t.active}=1`)]);
export const results=sqliteTable('results',{roomId:text('room_id').notNull(),userId:text('user_id').notNull(),nickname:text('nickname').notNull(),score:integer('score').notNull(),win:integer('win').notNull(),created:integer('created').notNull()},t=>[primaryKey({columns:[t.roomId,t.userId]})]);
export const dailies=sqliteTable('dailies',{id:text('id').primaryKey(),userId:text('user_id').notNull(),nickname:text('nickname').notNull(),day:text('day').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(0),completed:integer('completed').notNull().default(0),duration:integer('duration').notNull().default(0),created:integer('created').notNull()},t=>[uniqueIndex('one_daily_attempt').on(t.userId,t.day),index('daily_ranking').on(t.day,t.completed,t.duration)]);

export const accounts=sqliteTable('accounts',{providerId:text('provider_id').primaryKey(),gameUserId:text('game_user_id').notNull().unique(),username:text('username').notNull().unique(),created:integer('created').notNull()});

export const gameSessions=sqliteTable('game_sessions',{tokenHash:text('token_hash').primaryKey(),userId:text('user_id').notNull(),created:integer('created').notNull(),expires:integer('expires').notNull()},t=>[index('session_expiry').on(t.expires)]);
/** Game Center team-scoped id → our own player id. A lookup key only; never the player id itself. */
export const gameCenterLinks=sqliteTable('game_center_links',{teamPlayerId:text('team_player_id').primaryKey(),userId:text('user_id').notNull(),created:integer('created').notNull(),lastSeen:integer('last_seen').notNull()},t=>[uniqueIndex('game_center_one_per_player').on(t.userId)]);
/** Each Apple signature is accepted once, so a captured proof cannot be replayed. */
export const gameCenterProofs=sqliteTable('game_center_proofs',{signatureDigest:text('signature_digest').primaryKey(),expires:integer('expires').notNull()},t=>[index('game_center_proof_expiry').on(t.expires)]);
export const campaignSaves=sqliteTable('campaign_saves',{userId:text('user_id').primaryKey(),data:text('data').notNull(),revision:integer('revision').notNull().default(0),updated:integer('updated').notNull()});
export const challenges=sqliteTable('challenges',{content:text('content'),id:text('id').primaryKey(),code:text('code').notNull().unique(),creatorId:text('creator_id').notNull(),themeId:text('theme_id').notNull(),level:integer('level').notNull(),seed:integer('seed').notNull(),created:integer('created').notNull(),expires:integer('expires').notNull()});
export const challengeRuns=sqliteTable('challenge_runs',{id:text('id').primaryKey(),challengeId:text('challenge_id').notNull(),userId:text('user_id').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(0),finished:integer('finished').notNull().default(0),duration:integer('duration').notNull().default(0),created:integer('created').notNull()},t=>[uniqueIndex('one_challenge_attempt').on(t.challengeId,t.userId),index('challenge_results').on(t.challengeId,t.finished,t.duration)]);
export const friendInvites=sqliteTable('friend_invites',{code:text('code').primaryKey(),userId:text('user_id').notNull(),created:integer('created').notNull(),expires:integer('expires').notNull()},t=>[index('friend_invite_owner').on(t.userId)]);
export const friendships=sqliteTable('friendships',{userId:text('user_id').notNull(),friendId:text('friend_id').notNull(),created:integer('created').notNull()},t=>[primaryKey({columns:[t.userId,t.friendId]})]);
export const ratings=sqliteTable('ratings',{userId:text('user_id').primaryKey(),value:integer('value').notNull().default(1000),played:integer('played').notNull().default(0),updated:integer('updated').notNull()});
export const ratingEvents=sqliteTable('rating_events',{roomId:text('room_id').primaryKey(),created:integer('created').notNull()});
/** One receipt per counted match and player; the weekly table is always summed from these. */
export const leaguePoints=sqliteTable('league_points',{matchId:text('match_id').notNull(),userId:text('user_id').notNull(),points:integer('points').notNull(),created:integer('created').notNull()},t=>[primaryKey({columns:[t.matchId,t.userId]}),index('league_points_player').on(t.userId,t.created),index('league_points_week').on(t.created,t.userId)]);
/** Which league group a player races in, one row a week. Kept, because next week's league follows from it. */
export const leagueSeats=sqliteTable('league_seats',{week:integer('week').notNull(),userId:text('user_id').notNull(),tier:integer('tier').notNull(),bracket:integer('bracket').notNull()},t=>[primaryKey({columns:[t.week,t.userId]}),index('league_seat_group').on(t.week,t.tier,t.bracket),index('league_seat_player').on(t.userId,t.week)]);
/** One journey per player and language other than Turkish. The phone merges them: the server keeps the text as it came and only guards its revision. */
export const languageSaves=sqliteTable('language_saves',{userId:text('user_id').notNull(),language:text('language').notNull(),data:text('data').notNull(),revision:integer('revision').notNull(),updated:integer('updated').notNull()},t=>[primaryKey({columns:[t.userId,t.language]})]);
export const rateLimits=sqliteTable('rate_limits',{key:text('key').notNull(),window:integer('window').notNull(),count:integer('count').notNull().default(0)},t=>[primaryKey({columns:[t.key,t.window]}),index('rate_window').on(t.window)]);
export const metrics=sqliteTable('metrics',{day:text('day').notNull(),event:text('event').notNull(),bucket:text('bucket').notNull(),count:integer('count').notNull().default(0)},t=>[primaryKey({columns:[t.day,t.event,t.bucket]})]);

export const adminOwners=sqliteTable('admin_owners',{slot:text('slot').primaryKey(),userId:text('user_id').notNull().unique(),created:integer('created').notNull(),claimOperation:text('claim_operation').notNull()});
export const adminAudit=sqliteTable('admin_audit',{id:text('id').primaryKey(),actorId:text('actor_id').notNull(),action:text('action').notNull(),entityId:text('entity_id').notNull(),summary:text('summary').notNull(),created:integer('created').notNull()},t=>[index('admin_audit_time').on(t.created)]);
export const studioChapters=sqliteTable('studio_chapters',{id:text('id').primaryKey(),status:text('status').notNull().default('draft'),spec:text('spec').notNull(),board:text('board').notNull(),contentHash:text('content_hash').notNull(),searchText:text('search_text').notNull(),revision:integer('revision').notNull().default(1),created:integer('created').notNull(),updated:integer('updated').notNull(),published:integer('published'),lastOperation:text('last_operation').notNull()},t=>[index('studio_public_catalogue').on(t.status,t.published)]);
export const chapterSaves=sqliteTable('chapter_saves',{userId:text('user_id').notNull(),chapterId:text('chapter_id').notNull(),data:text('data').notNull(),revision:integer('revision').notNull().default(1),complete:integer('complete').notNull().default(0),created:integer('created').notNull(),updated:integer('updated').notNull(),completedAt:integer('completed_at')},t=>[primaryKey({columns:[t.userId,t.chapterId]}),index('chapter_progress_totals').on(t.chapterId,t.complete)]);
export const operationalFaults=sqliteTable('operational_faults',{day:text('day').notNull(),area:text('area').notNull(),code:text('code').notNull(),count:integer('count').notNull().default(0),reviewedCount:integer('reviewed_count').notNull().default(0),firstSeen:integer('first_seen').notNull(),lastSeen:integer('last_seen').notNull(),lastOperation:text('last_operation').notNull()},t=>[primaryKey({columns:[t.day,t.area,t.code]})]);

// Permanent content receipts, independent of browser sessions and room leases.
export const arenaSeen=sqliteTable('arena_seen',{userId:text('user_id').notNull(),wordsKey:text('words_key').notNull(),gridKey:text('grid_key').notNull(),roomId:text('room_id').notNull(),round:integer('round').notNull(),created:integer('created').notNull()},t=>[primaryKey({columns:[t.userId,t.wordsKey]}),uniqueIndex('arena_seen_grid').on(t.userId,t.gridKey)]);
export const arenaPool=sqliteTable('arena_pool',{id:text('id').primaryKey(),next:integer('next').notNull().default(0),claim:text('claim').notNull().default('')});

// Opaque erasure receipt also fences in-flight writes. No email, token or password is stored.
export const deletedPlayers=sqliteTable('deleted_players',{userId:text('user_id').primaryKey(),providerId:text('provider_id').unique(),receiptHash:text('receipt_hash').notNull().unique(),providerDone:integer('provider_done').notNull().default(0),created:integer('created').notNull()});
export const playerBlocks=sqliteTable('player_blocks',{userId:text('user_id').notNull(),blockedId:text('blocked_id').notNull(),created:integer('created').notNull()},t=>[primaryKey({columns:[t.userId,t.blockedId]})]);
export const playerReports=sqliteTable('player_reports',{id:text('id').primaryKey(),reporterId:text('reporter_id').notNull(),targetId:text('target_id').notNull(),reason:text('reason').notNull(),nameSnapshot:text('name_snapshot').notNull(),status:text('status').notNull().default('open'),created:integer('created').notNull(),reviewed:integer('reviewed'),reviewerId:text('reviewer_id'),reviewOperation:text('review_operation')},t=>[uniqueIndex('one_open_player_report').on(t.reporterId,t.targetId,t.reason).where(sql`${t.status}='open'`),index('reports_queue').on(t.status,t.created)]);
export const playerRestrictions=sqliteTable('player_restrictions',{userId:text('user_id').primaryKey(),nameLocked:integer('name_locked').notNull().default(1),created:integer('created').notNull()});

// Reader-first migration audit; exact legacy backup is retained only at activation.
export const campaignSaveMigrations = sqliteTable('campaign_save_migrations', {
 userId: text('user_id').primaryKey(),
 sourceRevision: integer('source_revision').notNull(),
 sourceData: text('source_data').notNull(),
 compactData: text('compact_data').notNull(),
 backupData: text('backup_data'),
 backupRevision: integer('backup_revision'),
 updated: integer('updated').notNull(),
});
