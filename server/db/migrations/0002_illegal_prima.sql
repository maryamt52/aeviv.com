CREATE TABLE `exercise_providers` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`attribution_text` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `exercise_set_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`workout_exercise_id` text NOT NULL,
	`client_id` text NOT NULL,
	`set_number` integer NOT NULL,
	`reps` integer,
	`weight` integer,
	`duration_seconds` integer,
	`distance_meters` integer,
	`rpe` integer,
	`rest_seconds` integer,
	`notes` text,
	`completed` integer DEFAULT false NOT NULL,
	`logged_at` text NOT NULL,
	FOREIGN KEY (`workout_exercise_id`) REFERENCES `workout_exercises`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `exercise_set_logs_workout_exercise_idx` ON `exercise_set_logs` (`workout_exercise_id`);--> statement-breakpoint
CREATE INDEX `exercise_set_logs_client_idx` ON `exercise_set_logs` (`client_id`);--> statement-breakpoint
CREATE TABLE `exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`provider_id` text NOT NULL,
	`external_id` text,
	`name` text NOT NULL,
	`instructions` text NOT NULL,
	`equipment` text,
	`primary_muscles` text NOT NULL,
	`secondary_muscles` text,
	`movement_pattern` text,
	`difficulty` text,
	`image_url` text,
	`video_url` text,
	`license_metadata` text NOT NULL,
	`sync_status` text DEFAULT 'sample' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`provider_id`) REFERENCES `exercise_providers`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `exercises_provider_idx` ON `exercises` (`provider_id`);--> statement-breakpoint
CREATE INDEX `exercises_name_idx` ON `exercises` (`name`);--> statement-breakpoint
CREATE TABLE `programs` (
	`id` text PRIMARY KEY NOT NULL,
	`coach_id` text NOT NULL,
	`client_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`coach_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `programs_client_idx` ON `programs` (`client_id`);--> statement-breakpoint
CREATE INDEX `programs_coach_idx` ON `programs` (`coach_id`);--> statement-breakpoint
CREATE TABLE `scheduled_workouts` (
	`id` text PRIMARY KEY NOT NULL,
	`program_id` text NOT NULL,
	`client_id` text NOT NULL,
	`title` text NOT NULL,
	`notes` text,
	`scheduled_at` text NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`completed_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `scheduled_workouts_client_idx` ON `scheduled_workouts` (`client_id`);--> statement-breakpoint
CREATE INDEX `scheduled_workouts_scheduled_at_idx` ON `scheduled_workouts` (`scheduled_at`);--> statement-breakpoint
CREATE TABLE `workout_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`scheduled_workout_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`order_index` integer NOT NULL,
	`target_sets` integer,
	`target_reps` integer,
	`target_weight` integer,
	`target_duration_seconds` integer,
	`target_distance_meters` integer,
	`rest_seconds` integer,
	`coach_instructions` text,
	FOREIGN KEY (`scheduled_workout_id`) REFERENCES `scheduled_workouts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `workout_exercises_workout_idx` ON `workout_exercises` (`scheduled_workout_id`);--> statement-breakpoint
CREATE INDEX `workout_exercises_exercise_idx` ON `workout_exercises` (`exercise_id`);