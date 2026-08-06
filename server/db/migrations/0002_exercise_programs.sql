CREATE TABLE `exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`provider_exercise_id` text,
	`name` text NOT NULL,
	`body_part` text NOT NULL,
	`target_muscle` text NOT NULL,
	`equipment` text NOT NULL,
	`difficulty` text,
	`instructions` text NOT NULL,
	`media_type` text NOT NULL,
	`media_url` text NOT NULL,
	`thumbnail_url` text,
	`attribution` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `exercises_name_idx` ON `exercises` (`name`);--> statement-breakpoint
CREATE INDEX `exercises_target_idx` ON `exercises` (`target_muscle`);--> statement-breakpoint
CREATE UNIQUE INDEX `exercises_provider_unique` ON `exercises` (`provider`,`provider_exercise_id`);--> statement-breakpoint
CREATE TABLE `programs` (
	`id` text PRIMARY KEY NOT NULL,
	`coach_id` text NOT NULL,
	`client_id` text,
	`title` text NOT NULL,
	`goal` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`coach_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `programs_coach_idx` ON `programs` (`coach_id`);--> statement-breakpoint
CREATE INDEX `programs_client_idx` ON `programs` (`client_id`);--> statement-breakpoint
CREATE TABLE `program_days` (
	`id` text PRIMARY KEY NOT NULL,
	`program_id` text NOT NULL,
	`day_number` integer NOT NULL,
	`title` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `program_days_program_idx` ON `program_days` (`program_id`);--> statement-breakpoint
CREATE TABLE `program_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`program_day_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	`sets` integer NOT NULL,
	`reps` text NOT NULL,
	`rir` integer,
	`rest_seconds` integer,
	`notes` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`program_day_id`) REFERENCES `program_days`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`exercise_id`) REFERENCES `exercises`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `program_exercises_day_idx` ON `program_exercises` (`program_day_id`);--> statement-breakpoint
CREATE INDEX `program_exercises_exercise_idx` ON `program_exercises` (`exercise_id`);--> statement-breakpoint
INSERT INTO `exercises` (
	`id`,
	`provider`,
	`provider_exercise_id`,
	`name`,
	`body_part`,
	`target_muscle`,
	`equipment`,
	`difficulty`,
	`instructions`,
	`media_type`,
	`media_url`,
	`thumbnail_url`,
	`attribution`,
	`created_at`,
	`updated_at`
) VALUES
	(
		'ex_demo_goblet_squat',
		'exercisedb_demo',
		'goblet-squat',
		'Goblet squat',
		'lower body',
		'quads',
		'dumbbell',
		'beginner',
		'["Hold the weight close to your chest.","Sit between your hips while keeping your torso tall.","Drive through the floor to stand tall."]',
		'video',
		'https://commons.wikimedia.org/wiki/Special:Redirect/file/Kettlebell_Goblet_Squat.webm',
		NULL,
		'Wikimedia Commons exercise demo',
		'2026-08-05T00:00:00.000Z',
		'2026-08-05T00:00:00.000Z'
	),
	(
		'ex_demo_rdl',
		'exercisedb_demo',
		'romanian-deadlift',
		'Romanian deadlift',
		'lower body',
		'hamstrings',
		'barbell',
		'intermediate',
		'["Start tall with soft knees.","Push your hips back while keeping the bar close.","Stand by squeezing glutes and hamstrings."]',
		'video',
		'https://commons.wikimedia.org/wiki/Special:Redirect/file/Deadlift_-_exercise_demonstration_video.webm',
		NULL,
		'Wikimedia Commons exercise demo',
		'2026-08-05T00:00:00.000Z',
		'2026-08-05T00:00:00.000Z'
	),
	(
		'ex_demo_incline_pushup',
		'exercisedb_demo',
		'incline-push-up',
		'Incline push-up',
		'upper body',
		'chest',
		'body weight',
		'beginner',
		'["Place hands on a stable elevated surface.","Keep ribs and hips stacked.","Lower under control and press away."]',
		'video',
		'https://commons.wikimedia.org/wiki/Special:Redirect/file/Muscle_Strengthening_at_Home_-_Push-ups.webm',
		NULL,
		'Wikimedia Commons exercise demo',
		'2026-08-05T00:00:00.000Z',
		'2026-08-05T00:00:00.000Z'
	),
	(
		'ex_demo_lat_pulldown',
		'exercisedb_demo',
		'lat-pulldown',
		'Lat pulldown',
		'back',
		'lats',
		'cable',
		'beginner',
		'["Start with arms long and shoulders set.","Pull elbows down toward your ribs.","Control the return without shrugging."]',
		'video',
		'https://commons.wikimedia.org/wiki/Special:Redirect/file/Common_Lat_Pulldown_Mistakes.webm',
		NULL,
		'Wikimedia Commons exercise demo',
		'2026-08-05T00:00:00.000Z',
		'2026-08-05T00:00:00.000Z'
	),
	(
		'ex_demo_plank',
		'exercisedb_demo',
		'front-plank',
		'Front plank',
		'core',
		'abs',
		'body weight',
		'beginner',
		'["Set elbows under shoulders.","Create a straight line from shoulders to ankles.","Breathe while keeping hips steady."]',
		'video',
		'https://commons.wikimedia.org/wiki/Special:Redirect/file/Pull-ups_-_exercise_demonstration_video.webm',
		NULL,
		'Wikimedia Commons exercise demo',
		'2026-08-05T00:00:00.000Z',
		'2026-08-05T00:00:00.000Z'
	);
