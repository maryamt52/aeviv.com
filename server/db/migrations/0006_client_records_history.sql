ALTER TABLE `client_profiles` ADD `emergency_contact` text;--> statement-breakpoint
ALTER TABLE `client_profiles` ADD `medical_notes` text;--> statement-breakpoint
CREATE TABLE `client_form_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text NOT NULL,
	`coach_id` text NOT NULL,
	`client_id` text NOT NULL,
	`status` text DEFAULT 'assigned' NOT NULL,
	`assigned_at` text NOT NULL,
	`submitted_at` text,
	`reviewed_at` text,
	FOREIGN KEY (`template_id`) REFERENCES `form_templates`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`coach_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `client_form_assignments_coach_idx` ON `client_form_assignments` (`coach_id`);--> statement-breakpoint
CREATE INDEX `client_form_assignments_client_idx` ON `client_form_assignments` (`client_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `client_form_assignments_unique` ON `client_form_assignments` (`template_id`,`client_id`,`status`);--> statement-breakpoint
CREATE TABLE `client_activity_events` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`coach_id` text,
	`event_type` text NOT NULL,
	`source_id` text,
	`metadata` text NOT NULL,
	`occurred_at` text NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`coach_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `client_activity_events_client_idx` ON `client_activity_events` (`client_id`);--> statement-breakpoint
CREATE INDEX `client_activity_events_coach_idx` ON `client_activity_events` (`coach_id`);--> statement-breakpoint
CREATE INDEX `client_activity_events_type_idx` ON `client_activity_events` (`event_type`);--> statement-breakpoint
CREATE TABLE `nutrition_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`logged_for_date` text NOT NULL,
	`source` text NOT NULL,
	`meal_name` text NOT NULL,
	`calories` integer NOT NULL,
	`protein_grams` integer NOT NULL,
	`carb_grams` integer NOT NULL,
	`fat_grams` integer NOT NULL,
	`confidence` integer,
	`raw_estimate` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `nutrition_logs_client_idx` ON `nutrition_logs` (`client_id`);--> statement-breakpoint
CREATE INDEX `nutrition_logs_date_idx` ON `nutrition_logs` (`logged_for_date`);
