-- Custom SQL migration file, put your code below! --
-- TEMPORARY SAMPLE DATA. No commercial exercise-video license has been
-- purchased or approved (see the ExerciseDB vs exercisedb.io comparison in
-- the Milestone 1 PR description). video_url and image_url are intentionally
-- NULL — nothing here should be mistaken for licensed media. Replace this
-- provider row and its exercises once a real provider is approved; the
-- provider abstraction (server/exercises/provider.ts) is what makes that a
-- data swap, not a code rewrite.
INSERT INTO exercise_providers (id, name, type, attribution_text, created_at)
VALUES ('provider_sample', 'Aeviv Sample Data (temporary, not licensed)', 'sample', NULL, '2026-08-05T00:00:00.000Z')
ON CONFLICT (id) DO NOTHING;

INSERT INTO exercises (
  id, provider_id, external_id, name, instructions, equipment,
  primary_muscles, secondary_muscles, movement_pattern, difficulty,
  image_url, video_url, license_metadata, sync_status, created_at, updated_at
) VALUES
  ('ex_bodyweight_squat', 'provider_sample', NULL, 'Bodyweight Squat',
   'Stand with feet shoulder-width apart. Bend knees and hips to lower into a squat, keeping chest up and knees tracking over toes. Descend until thighs are roughly parallel to the floor, then drive through the heels to stand.',
   '["none"]', '["quadriceps","glutes"]', '["hamstrings","calves"]', 'squat', 'beginner',
   NULL, NULL, 'temporary_sample_data', 'sample', '2026-08-05T00:00:00.000Z', '2026-08-05T00:00:00.000Z'),

  ('ex_push_up', 'provider_sample', NULL, 'Push-Up',
   'Start in a plank position with hands under shoulders. Lower your chest toward the floor by bending the elbows, keeping the body in a straight line, then press back up to full arm extension.',
   '["none"]', '["chest","triceps"]', '["shoulders","core"]', 'push', 'beginner',
   NULL, NULL, 'temporary_sample_data', 'sample', '2026-08-05T00:00:00.000Z', '2026-08-05T00:00:00.000Z'),

  ('ex_plank', 'provider_sample', NULL, 'Plank',
   'Support your body on forearms and toes with elbows under shoulders. Keep hips level with shoulders and heels, forming a straight line from head to feet. Hold, breathing steadily, without letting the hips sag or pike.',
   '["none"]', '["core"]', '["shoulders","glutes"]', 'isometric_hold', 'beginner',
   NULL, NULL, 'temporary_sample_data', 'sample', '2026-08-05T00:00:00.000Z', '2026-08-05T00:00:00.000Z'),

  ('ex_glute_bridge', 'provider_sample', NULL, 'Glute Bridge',
   'Lie on your back with knees bent and feet flat on the floor. Drive through your heels to lift your hips until your body forms a straight line from shoulders to knees, squeezing the glutes at the top, then lower with control.',
   '["none"]', '["glutes"]', '["hamstrings","core"]', 'hip_hinge', 'beginner',
   NULL, NULL, 'temporary_sample_data', 'sample', '2026-08-05T00:00:00.000Z', '2026-08-05T00:00:00.000Z'),

  ('ex_reverse_lunge', 'provider_sample', NULL, 'Reverse Lunge',
   'Stand tall, then step one foot backward and lower until both knees are bent near 90 degrees, front knee tracking over the ankle. Push through the front heel to return to standing, then alternate legs.',
   '["none"]', '["quadriceps","glutes"]', '["hamstrings","core"]', 'lunge', 'intermediate',
   NULL, NULL, 'temporary_sample_data', 'sample', '2026-08-05T00:00:00.000Z', '2026-08-05T00:00:00.000Z'),

  ('ex_dumbbell_row', 'provider_sample', NULL, 'Dumbbell Bent-Over Row',
   'Hinge at the hips with a slight knee bend, holding a dumbbell in each hand, back flat. Pull the dumbbells toward your hips, squeezing the shoulder blades together, then lower under control.',
   '["dumbbells"]', '["back"]', '["biceps","shoulders"]', 'pull', 'intermediate',
   NULL, NULL, 'temporary_sample_data', 'sample', '2026-08-05T00:00:00.000Z', '2026-08-05T00:00:00.000Z'),

  ('ex_dead_bug', 'provider_sample', NULL, 'Dead Bug',
   'Lie on your back with arms reaching toward the ceiling and knees bent at 90 degrees. Slowly lower one arm overhead and the opposite leg toward the floor while keeping your lower back pressed down, then return and switch sides.',
   '["none"]', '["core"]', '["hip_flexors"]', 'core_stability', 'beginner',
   NULL, NULL, 'temporary_sample_data', 'sample', '2026-08-05T00:00:00.000Z', '2026-08-05T00:00:00.000Z'),

  ('ex_romanian_deadlift', 'provider_sample', NULL, 'Dumbbell Romanian Deadlift',
   'Hold dumbbells in front of your thighs, feet hip-width apart. With a soft knee bend, hinge at the hips and lower the weights along your legs while keeping your back flat, until you feel a stretch in the hamstrings, then drive your hips forward to stand.',
   '["dumbbells"]', '["hamstrings","glutes"]', '["back"]', 'hip_hinge', 'intermediate',
   NULL, NULL, 'temporary_sample_data', 'sample', '2026-08-05T00:00:00.000Z', '2026-08-05T00:00:00.000Z')
ON CONFLICT (id) DO NOTHING;