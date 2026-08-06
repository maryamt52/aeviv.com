ALTER TABLE `programs` ADD `goal_category` text;--> statement-breakpoint
CREATE TABLE `workout_completions` (
	`id` text PRIMARY KEY NOT NULL,
	`program_exercise_id` text NOT NULL,
	`client_id` text NOT NULL,
	`completed_for_date` text NOT NULL,
	`completed_at` text NOT NULL,
	FOREIGN KEY (`program_exercise_id`) REFERENCES `program_exercises`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `workout_completions_client_idx` ON `workout_completions` (`client_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `workout_completions_exercise_date_unique` ON `workout_completions` (`program_exercise_id`,`client_id`,`completed_for_date`);
