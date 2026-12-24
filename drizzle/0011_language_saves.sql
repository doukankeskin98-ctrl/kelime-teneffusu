CREATE TABLE `language_saves` (
	`user_id` text NOT NULL,
	`language` text NOT NULL,
	`data` text NOT NULL,
	`revision` integer NOT NULL,
	`updated` integer NOT NULL,
	PRIMARY KEY(`user_id`, `language`)
);
--> statement-breakpoint
CREATE TRIGGER erased_language_saves_insert BEFORE INSERT ON language_saves WHEN EXISTS(SELECT 1 FROM deleted_players d WHERE d.user_id=NEW.user_id) BEGIN SELECT RAISE(ABORT,'PLAYER_ERASED'); END;
