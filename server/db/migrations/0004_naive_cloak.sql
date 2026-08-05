CREATE TABLE `template_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`order_index` integer NOT NULL,
	`group_id` text,
	`group_type` text,
	`group_rounds` integer,
	`target_sets` integer,
	`target_reps` integer,
	`target_weight` integer,
	`target_duration_seconds` integer,
	`target_distance_meters` integer,
	`rest_seconds` integer,
	`coach_instructions` text,
	FOREIGN KEY (`template_id`) REFERENCES `workout_templates`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `template_exercises_template_idx` ON `template_exercises` (`template_id`);--> statement-breakpoint
CREATE TABLE `workout_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`coach_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`coach_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `workout_templates_coach_idx` ON `workout_templates` (`coach_id`);--> statement-breakpoint
ALTER TABLE `workout_exercises` ADD `group_id` text;--> statement-breakpoint
ALTER TABLE `workout_exercises` ADD `group_type` text;--> statement-breakpoint
ALTER TABLE `workout_exercises` ADD `group_rounds` integer;--> statement-breakpoint
CREATE INDEX `workout_exercises_group_idx` ON `workout_exercises` (`group_id`);