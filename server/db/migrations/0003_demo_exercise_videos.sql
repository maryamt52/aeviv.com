UPDATE `exercises`
SET
	`media_type` = 'video',
	`media_url` = 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Kettlebell_Goblet_Squat.webm',
	`attribution` = 'Wikimedia Commons exercise demo',
	`updated_at` = '2026-08-05T00:00:00.000Z'
WHERE `id` = 'ex_demo_goblet_squat';
--> statement-breakpoint
UPDATE `exercises`
SET
	`media_type` = 'video',
	`media_url` = 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Deadlift_-_exercise_demonstration_video.webm',
	`attribution` = 'Wikimedia Commons exercise demo',
	`updated_at` = '2026-08-05T00:00:00.000Z'
WHERE `id` = 'ex_demo_rdl';
--> statement-breakpoint
UPDATE `exercises`
SET
	`media_type` = 'video',
	`media_url` = 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Muscle_Strengthening_at_Home_-_Push-ups.webm',
	`attribution` = 'Wikimedia Commons exercise demo',
	`updated_at` = '2026-08-05T00:00:00.000Z'
WHERE `id` = 'ex_demo_incline_pushup';
--> statement-breakpoint
UPDATE `exercises`
SET
	`media_type` = 'video',
	`media_url` = 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Common_Lat_Pulldown_Mistakes.webm',
	`attribution` = 'Wikimedia Commons exercise demo',
	`updated_at` = '2026-08-05T00:00:00.000Z'
WHERE `id` = 'ex_demo_lat_pulldown';
--> statement-breakpoint
UPDATE `exercises`
SET
	`name` = 'Pull-up',
	`provider_exercise_id` = 'pull-up',
	`body_part` = 'back',
	`target_muscle` = 'lats',
	`equipment` = 'body weight',
	`instructions` = '["Start from a controlled hang.","Pull your chest toward the bar.","Lower with control to the starting position."]',
	`media_type` = 'video',
	`media_url` = 'https://commons.wikimedia.org/wiki/Special:Redirect/file/Pull-ups_-_exercise_demonstration_video.webm',
	`attribution` = 'Wikimedia Commons exercise demo',
	`updated_at` = '2026-08-05T00:00:00.000Z'
WHERE `id` = 'ex_demo_plank';
