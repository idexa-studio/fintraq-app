CREATE TABLE `goal_contributions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`goal_id` integer NOT NULL,
	`amount` real NOT NULL,
	`day` text NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`goal_id`) REFERENCES `goals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `goal_contributions_goal_id_idx` ON `goal_contributions` (`goal_id`);--> statement-breakpoint
CREATE TABLE `goals` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`icon` text DEFAULT 'flag' NOT NULL,
	`color` integer NOT NULL,
	`currency` text NOT NULL,
	`target_amount` real NOT NULL,
	`target_date` text,
	`source` text DEFAULT 'account' NOT NULL,
	`account_id` integer,
	`opening_amount` real DEFAULT 0 NOT NULL,
	`reached_on` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "goals_source_check" CHECK("goals"."source" = 'account' OR ("goals"."source" = 'hand' AND "goals"."account_id" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `goals_account_id_idx` ON `goals` (`account_id`);