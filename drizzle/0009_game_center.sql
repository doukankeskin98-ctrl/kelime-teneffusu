CREATE TABLE `game_center_links` (
	`team_player_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created` integer NOT NULL,
	`last_seen` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_center_one_per_player` ON `game_center_links` (`user_id`);--> statement-breakpoint
CREATE TABLE `game_center_proofs` (
	`signature_digest` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `game_center_proof_expiry` ON `game_center_proofs` (`expires`);