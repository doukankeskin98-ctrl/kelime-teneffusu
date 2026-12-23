CREATE TABLE `league_points` (
	`match_id` text NOT NULL,
	`user_id` text NOT NULL,
	`points` integer NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`match_id`, `user_id`)
);
--> statement-breakpoint
CREATE INDEX `league_points_player` ON `league_points` (`user_id`,`created`);--> statement-breakpoint
CREATE INDEX `league_points_week` ON `league_points` (`created`,`user_id`);--> statement-breakpoint
CREATE TABLE `league_seats` (
	`week` integer NOT NULL,
	`user_id` text NOT NULL,
	`tier` integer NOT NULL,
	`bracket` integer NOT NULL,
	PRIMARY KEY(`week`, `user_id`)
);
--> statement-breakpoint
CREATE INDEX `league_seat_group` ON `league_seats` (`week`,`tier`,`bracket`);--> statement-breakpoint
CREATE INDEX `league_seat_player` ON `league_seats` (`user_id`,`week`);--> statement-breakpoint
CREATE TRIGGER erased_league_points_insert BEFORE INSERT ON league_points WHEN EXISTS(SELECT 1 FROM deleted_players d WHERE d.user_id=NEW.user_id) BEGIN SELECT RAISE(ABORT,'PLAYER_ERASED'); END;
--> statement-breakpoint
CREATE TRIGGER erased_league_seats_insert BEFORE INSERT ON league_seats WHEN EXISTS(SELECT 1 FROM deleted_players d WHERE d.user_id=NEW.user_id) BEGIN SELECT RAISE(ABORT,'PLAYER_ERASED'); END;
