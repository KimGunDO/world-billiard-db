CREATE TABLE `Game` (
	`game_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` integer NOT NULL,
	`players_json` text NOT NULL,
	`current_player` integer DEFAULT 0 NOT NULL,
	`inning` integer DEFAULT 1 NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`ended_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `PlaySession`(`session_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "player_range" CHECK("Game"."current_player" BETWEEN 0 AND 3),
	CONSTRAINT "inning_positive" CHECK("Game"."inning">0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `Game_session_id_unique` ON `Game` (`session_id`);--> statement-breakpoint
CREATE TABLE `ScoreEvent` (
	`event_id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`game_id` integer NOT NULL,
	`request_key` text NOT NULL,
	`player_index` integer NOT NULL,
	`delta` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `Game`(`game_id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "score_delta" CHECK("ScoreEvent"."delta" IN (-1,1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ScoreEvent_request_key_unique` ON `ScoreEvent` (`request_key`);--> statement-breakpoint
ALTER TABLE `PlaySession` ADD `stopped_at` text;