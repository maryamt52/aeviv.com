import { describe, expect, it } from 'vitest';
import { SampleProviderClient } from './sampleProviderClient';

describe('SampleProviderClient', () => {
  it('returns normalized exercises with no fabricated media URLs', async () => {
    const client = new SampleProviderClient();
    const exercises = await client.fetchExercises();

    expect(exercises.length).toBeGreaterThan(0);
    for (const ex of exercises) {
      expect(ex.imageUrl).toBeNull();
      expect(ex.videoUrl).toBeNull();
      expect(ex.licenseMetadata).toContain('temporary_sample_data');
      expect(ex.name.length).toBeGreaterThan(0);
      expect(ex.instructions.length).toBeGreaterThan(0);
      expect(ex.primaryMuscles.length).toBeGreaterThan(0);
    }
  });

  it('has unique, stable IDs', async () => {
    const client = new SampleProviderClient();
    const exercises = await client.fetchExercises();
    const ids = exercises.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
