CREATE TABLE `client_invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`coach_id` text NOT NULL,
	`email` text,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text NOT NULL,
	`consumed_at` text,
	`consumed_by_user_id` text,
	FOREIGN KEY (`coach_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`consumed_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `client_invitations_coach_idx` ON `client_invitations` (`coach_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `client_invitations_token_unique` ON `client_invitations` (`token_hash`);--> statement-breakpoint
CREATE TABLE `form_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`coach_id` text,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`fields` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`coach_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `form_templates_coach_idx` ON `form_templates` (`coach_id`);--> statement-breakpoint
CREATE TABLE `client_form_submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text NOT NULL,
	`client_id` text NOT NULL,
	`answers` text NOT NULL,
	`flagged_for_review` integer DEFAULT false NOT NULL,
	`submitted_at` text NOT NULL,
	FOREIGN KEY (`template_id`) REFERENCES `form_templates`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `client_form_submissions_client_idx` ON `client_form_submissions` (`client_id`);--> statement-breakpoint
CREATE INDEX `client_form_submissions_template_idx` ON `client_form_submissions` (`template_id`);--> statement-breakpoint
INSERT INTO `form_templates` (
	`id`,
	`coach_id`,
	`title`,
	`description`,
	`fields`,
	`status`,
	`created_at`,
	`updated_at`
) VALUES (
	'form_parq_default',
	NULL,
	'PAR-Q readiness form',
	'Health and readiness questions that must be reviewed before coaching begins.',
	'[
		{"id":"heart_condition","label":"Has a doctor ever said you have a heart condition or that you should only do physical activity recommended by a doctor?","type":"yes_no","required":true,"reviewOnYes":true},
		{"id":"chest_pain_activity","label":"Do you feel pain in your chest when you do physical activity?","type":"yes_no","required":true,"reviewOnYes":true},
		{"id":"chest_pain_rest","label":"In the past month, have you had chest pain when you were not doing physical activity?","type":"yes_no","required":true,"reviewOnYes":true},
		{"id":"balance_dizziness","label":"Do you lose balance because of dizziness, or do you ever lose consciousness?","type":"yes_no","required":true,"reviewOnYes":true},
		{"id":"bone_joint","label":"Do you have a bone or joint problem that could be made worse by physical activity?","type":"yes_no","required":true,"reviewOnYes":true},
		{"id":"blood_pressure_meds","label":"Is a doctor currently prescribing medication for blood pressure or a heart condition?","type":"yes_no","required":true,"reviewOnYes":true},
		{"id":"other_reason","label":"Do you know of any other reason why you should not do physical activity?","type":"yes_no","required":true,"reviewOnYes":true},
		{"id":"notes","label":"Anything your coach should know before building your plan?","type":"textarea","required":false}
	]',
	'active',
	'2026-08-05T00:00:00.000Z',
	'2026-08-05T00:00:00.000Z'
);
