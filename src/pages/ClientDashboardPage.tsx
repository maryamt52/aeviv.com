import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api } from '../lib/api';

interface Exercise {
  id: string;
  name: string;
  targetMuscle: string;
  equipment: string;
  mediaType: 'video' | 'gif';
  mediaUrl: string;
}

interface ClientProgram {
  id: string;
  title: string;
  goal: string;
  goalCategory: 'fat_loss' | 'maintenance' | 'muscle_gain' | null;
  days: Array<{
    id: string;
    title: string;
    exercises: Array<{
      id: string;
      sets: number;
      reps: string;
      rir: number | null;
      restSeconds: number | null;
      completedToday?: boolean;
      exercise: Exercise;
    }>;
  }>;
}

interface RequiredForm {
  id: string;
  title: string;
  description: string;
  submitted: boolean;
  flaggedForReview: boolean;
  fields: Array<{
    id: string;
    label: string;
    type: 'yes_no' | 'textarea';
    required?: boolean;
  }>;
}

interface ActivityEvent {
  id: string;
  eventType: 'form_submitted' | 'program_assigned' | 'exercise_completed' | 'nutrition_logged' | 'macro_updated';
  metadata: Record<string, unknown>;
  occurredAt: string;
}

interface NutritionLog {
  id: string;
  loggedForDate: string;
  source: 'manual' | 'meal_photo' | 'coach';
  mealName: string;
  calories: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  confidence: number | null;
}

type CalculatorMethod = 'method1' | 'method2';
type Units = 'metric' | 'imperial';
type Sex = 'female' | 'male';
type ExerciseRpe = 'easy' | 'moderate' | 'hard';

interface BodyInputs {
  sex: Sex;
  age: string;
  units: Units;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  weightKg: string;
  weightLb: string;
}

interface ExerciseEntry {
  id: string;
  type: keyof typeof EXERCISE_MET_BY_RPE;
  minutes: string;
  rpe: ExerciseRpe;
}

const ACTIVITY_MULTIPLIERS = {
  sedentary: { label: 'Sedentary', detail: 'Desk-based, low movement', value: 1.2 },
  lowActive: { label: 'Low active', detail: 'Some movement, light activity', value: 1.35 },
  active: { label: 'Active', detail: 'Regular movement or training', value: 1.5 },
  veryActive: { label: 'Very active', detail: 'High movement or demanding training', value: 1.7 },
  extraActive: { label: 'Extra active', detail: 'Athlete-level or very high movement', value: 1.9 },
} as const;

const STEP_CALORIE_ASSUMPTIONS = {
  strideMeters: 0.74,
  netKcalPerKgPerKm: 0.48,
};

const METHOD_2_BASELINE_MULTIPLIER = 1.1;

const EXERCISE_MET_BY_RPE = {
  walkingTreadmill: { label: 'Walking treadmill', easy: 2.8, moderate: 4.3, hard: 5.0 },
  walkingOutdoor: { label: 'Walking outdoor', easy: 2.8, moderate: 4.3, hard: 5.0 },
  inclineTreadmillWalking: { label: 'Incline treadmill walking', easy: 4.0, moderate: 5.5, hard: 7.0 },
  runningJoggingTreadmill: { label: 'Running / jogging treadmill', easy: 7.0, moderate: 9.8, hard: 11.0 },
  runningOutdoor: { label: 'Running outdoor', easy: 7.0, moderate: 9.8, hard: 11.0 },
  stationaryBikeUpright: { label: 'Stationary bike upright', easy: 4.0, moderate: 6.8, hard: 8.0 },
  recumbentBike: { label: 'Recumbent bike', easy: 3.5, moderate: 5.5, hard: 7.0 },
  outdoorCycling: { label: 'Outdoor cycling', easy: 4.0, moderate: 6.8, hard: 8.0 },
  elliptical: { label: 'Elliptical', easy: 4.5, moderate: 5.5, hard: 7.0 },
  stairClimberStepMachine: { label: 'Stair climber / step machine', easy: 4.0, moderate: 6.0, hard: 8.8 },
  rowingMachine: { label: 'Rowing machine', easy: 5.0, moderate: 7.0, hard: 8.5 },
  swimmingLaps: { label: 'Swimming laps', easy: 6.0, moderate: 8.0, hard: 9.5 },
  waterAerobics: { label: 'Water aerobics', easy: 4.0, moderate: 5.5, hard: 6.8 },
  resistanceMachinesFreeWeights: { label: 'Resistance training machines / free weights', easy: 3.5, moderate: 5.0, hard: 6.0 },
  bodyweightTraining: { label: 'Bodyweight training', easy: 3.8, moderate: 5.0, hard: 6.5 },
  circuitTraining: { label: 'Circuit training', easy: 5.0, moderate: 5.8, hard: 7.5 },
  hiit: { label: 'HIIT', easy: 6.0, moderate: 7.0, hard: 8.5 },
  functionalTrainingBootcamp: { label: 'Functional training / bootcamp', easy: 5.0, moderate: 6.5, hard: 8.0 },
  crossTrainingMixedConditioning: { label: 'Cross-training / mixed conditioning', easy: 5.0, moderate: 6.5, hard: 8.5 },
  yoga: { label: 'Yoga', easy: 2.3, moderate: 3.0, hard: 4.0 },
  mobilityStretching: { label: 'Mobility / stretching', easy: 2.0, moderate: 2.5, hard: 3.0 },
  pilates: { label: 'Pilates', easy: 3.0, moderate: 4.0, hard: 5.0 },
  danceCardio: { label: 'Dance cardio', easy: 5.0, moderate: 6.5, hard: 7.5 },
  boxingFitness: { label: 'Boxing fitness', easy: 6.0, moderate: 7.8, hard: 10.0 },
  jumpRope: { label: 'Jump rope', easy: 8.0, moderate: 10.0, hard: 12.3 },
  hiking: { label: 'Hiking', easy: 5.0, moderate: 6.0, hard: 7.0 },
  generalGymWorkout: { label: 'General gym workout', easy: 4.0, moderate: 5.5, hard: 7.0 },
  tennisSingles: { label: 'Tennis singles', easy: 6.0, moderate: 7.3, hard: 8.0 },
  basketballRecreational: { label: 'Basketball recreational', easy: 6.0, moderate: 7.0, hard: 8.0 },
  otherCardio: { label: 'Other cardio', easy: 4.5, moderate: 6.0, hard: 7.5 },
} as const;

const macroRows = [
  ['Calories', '2,185 kcal', '+145 from yesterday'],
  ['Protein', '145 g', 'coach locked'],
  ['Carbs', '255 g', 'activity adjusted'],
  ['Fat', '70 g', 'minimum protected'],
];

const socialLinks = [
  ['Instagram', 'https://www.instagram.com/'],
  ['Facebook', 'https://www.facebook.com/'],
] as const;

export function ClientDashboardPage() {
  const { user } = useAuth();
  const [program, setProgram] = useState<ClientProgram | null>(null);
  const [exercisePreview, setExercisePreview] = useState<Exercise[]>([]);
  const [requiredForms, setRequiredForms] = useState<RequiredForm[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'macros' | 'exercises' | 'chat'>('overview');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [formNotice, setFormNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([]);
  const [nutritionLogs, setNutritionLogs] = useState<NutritionLog[]>([]);
  const [nutritionNotice, setNutritionNotice] = useState('');
  const [nutritionError, setNutritionError] = useState('');
  const [mealDraft, setMealDraft] = useState({
    mealName: '',
    calories: '',
    proteinGrams: '',
    carbGrams: '',
    fatGrams: '',
  });
  const [calculatorMethod, setCalculatorMethod] = useState<CalculatorMethod>('method1');
  const [activityLevel, setActivityLevel] = useState<keyof typeof ACTIVITY_MULTIPLIERS>('active');
  const [dailySteps, setDailySteps] = useState('');
  const [exercisePeriod, setExercisePeriod] = useState<'daily' | 'weekly'>('weekly');
  const [calculatorError, setCalculatorError] = useState('');
  const [calculatorResult, setCalculatorResult] = useState<{ total: number; breakdown: Array<[string, string]> } | null>(null);
  const [bodyInputs, setBodyInputs] = useState<BodyInputs>({
    sex: 'female',
    age: '',
    units: 'metric',
    heightCm: '',
    heightFt: '',
    heightIn: '',
    weightKg: '',
    weightLb: '',
  });
  const [exerciseEntries, setExerciseEntries] = useState<ExerciseEntry[]>([
    { id: crypto.randomUUID(), type: 'walkingTreadmill', minutes: '', rpe: 'moderate' },
  ]);

  const loadActivity = useCallback(() => {
    api<{ events: ActivityEvent[] }>('/api/client-records/activity')
      .then((res) => setActivityEvents(res.events))
      .catch(() => setActivityEvents([]));
  }, []);

  const loadNutrition = useCallback(() => {
    api<{ logs: NutritionLog[] }>('/api/client-records/nutrition')
      .then((res) => setNutritionLogs(res.logs))
      .catch(() => setNutritionLogs([]));
  }, []);

  useEffect(() => {
    api<{ program: ClientProgram | null }>('/api/programs/client/today')
      .then((res) => setProgram(res.program))
      .catch(() => setProgram(null));
    api<{ exercises: Exercise[] }>('/api/exercises')
      .then((res) => setExercisePreview(res.exercises.slice(0, 3)))
      .catch(() => setExercisePreview([]));
    api<{ forms: RequiredForm[] }>('/api/forms/client/required')
      .then((res) => setRequiredForms(res.forms))
      .catch(() => setRequiredForms([]));
    loadActivity();
    loadNutrition();
  }, [loadActivity, loadNutrition]);

  const workoutExercises = program?.days[0]?.exercises ?? [];
  const firstIncompleteForm = requiredForms.find((form) => !form.submitted);
  const allFormsSubmitted = requiredForms.length > 0 && requiredForms.every((form) => form.submitted);
  const completedCount = workoutExercises.filter((item) => item.completedToday).length;

  async function handleSubmitForm(form: RequiredForm) {
    setFormError('');
    setFormNotice('');
    try {
      const res = await api<{ flaggedForReview: boolean }>('/api/forms/client/submissions', {
        method: 'POST',
        body: JSON.stringify({ templateId: form.id, answers }),
      });
      setFormNotice(
        res.flaggedForReview
          ? 'Submitted. Your coach will review this before training decisions are made.'
          : 'Submitted. Your coach can now review your intake.',
      );
      setRequiredForms((current) =>
        current.map((item) =>
          item.id === form.id ? { ...item, submitted: true, flaggedForReview: res.flaggedForReview } : item,
        ),
      );
      loadActivity();
    } catch {
      setFormError('Unable to submit this form.');
    }
  }

  async function handleCompleteExercise(programExerciseId: string) {
    await api('/api/programs/client/completions', {
      method: 'POST',
      body: JSON.stringify({ programExerciseId }),
    });
    setProgram((current) => {
      if (!current) return current;
      return {
        ...current,
        days: current.days.map((day) => ({
          ...day,
          exercises: day.exercises.map((item) =>
            item.id === programExerciseId ? { ...item, completedToday: true } : item,
          ),
        })),
      };
    });
    loadActivity();
  }

  async function handleLogNutrition(e: FormEvent) {
    e.preventDefault();
    setNutritionError('');
    setNutritionNotice('');
    try {
      await api('/api/client-records/nutrition', {
        method: 'POST',
        body: JSON.stringify({
          loggedForDate: new Date().toISOString().slice(0, 10),
          mealName: mealDraft.mealName,
          calories: Number(mealDraft.calories || 0),
          proteinGrams: Number(mealDraft.proteinGrams || 0),
          carbGrams: Number(mealDraft.carbGrams || 0),
          fatGrams: Number(mealDraft.fatGrams || 0),
        }),
      });
      setMealDraft({ mealName: '', calories: '', proteinGrams: '', carbGrams: '', fatGrams: '' });
      setNutritionNotice('Meal saved to your nutrition history.');
      loadNutrition();
      loadActivity();
    } catch {
      setNutritionError('Unable to save this meal.');
    }
  }

  function handleCalculateExpenditure(e: FormEvent) {
    e.preventDefault();
    const body = getCalculatorBody(bodyInputs);
    const bodyError = validateCalculatorBody(body);
    if (bodyError) {
      setCalculatorError(bodyError);
      setCalculatorResult(null);
      return;
    }

    const activityError = calculatorMethod === 'method2'
      ? validateCalculatorActivity(dailySteps, exerciseEntries, exercisePeriod)
      : '';
    if (activityError) {
      setCalculatorError(activityError);
      setCalculatorResult(null);
      return;
    }

    setCalculatorError('');
    setCalculatorResult(
      calculatorMethod === 'method1'
        ? calculateMultiplierMethod(body, activityLevel)
        : calculateStepsExerciseMethod(body, dailySteps, exerciseEntries, exercisePeriod),
    );
  }

  function updateBodyInput(key: keyof BodyInputs, value: string) {
    setBodyInputs((current) => ({ ...current, [key]: value }));
  }

  function updateExerciseEntry(id: string, updates: Partial<ExerciseEntry>) {
    setExerciseEntries((current) =>
      current.map((entry) => (entry.id === id ? { ...entry, ...updates } : entry)),
    );
  }

  function addExerciseEntry() {
    setExerciseEntries((current) => [
      ...current,
      { id: crypto.randomUUID(), type: 'walkingTreadmill', minutes: '', rpe: 'moderate' },
    ]);
  }

  function removeExerciseEntry(id: string) {
    setExerciseEntries((current) =>
      current.length === 1 ? current : current.filter((entry) => entry.id !== id),
    );
  }

  return (
    <main className="platform-shell">
      <section className="client-hero">
        <div>
          <span className="eyebrow">CLIENT JOURNEY</span>
          <h1>{getClientHeadline(user?.fullName.split(' ')[0] ?? 'there', firstIncompleteForm, program)}</h1>
          <p>
            {firstIncompleteForm
              ? 'Complete your assigned forms first. Your coach reviews them before opening your portal.'
              : program
                ? 'Your fitness plan, macros, expenditure tools, exercises and coach chat live here.'
                : 'Your forms are submitted. Your coach is preparing your plan and will open the portal when it is ready.'}
          </p>
        </div>
        <div className="hero-card portal-status-card">
          <span className="system-number">{program ? 'Open' : firstIncompleteForm ? 'Forms' : 'Waiting'}</span>
          <h2>{program ? formatGoalCategory(program.goalCategory) : 'Portal status'}</h2>
          <p>{program?.goal ?? 'Your portal opens after your coach prepares your fitness plan.'}</p>
          <div className="progress-line">
            <span style={{ width: program ? '100%' : allFormsSubmitted ? '66%' : '33%' }} />
          </div>
          <small>Invite accepted → forms submitted → plan prepared → portal access</small>
        </div>
      </section>

      {firstIncompleteForm && (
        <section className="panel intake-panel">
          <span className="eyebrow">FIRST STEP</span>
          <h2>{firstIncompleteForm.title}</h2>
          <p className="panel-hint">{firstIncompleteForm.description}</p>
          <div className="intake-fields">
            {firstIncompleteForm.fields.map((field) => (
              <label key={field.id} className="intake-field">
                <span>{field.label}</span>
                {field.type === 'yes_no' ? (
                  <select
                    value={answers[field.id] ?? ''}
                    onChange={(e) => setAnswers((current) => ({ ...current, [field.id]: e.target.value }))}
                  >
                    <option value="">Select</option>
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </select>
                ) : (
                  <textarea
                    value={answers[field.id] ?? ''}
                    onChange={(e) => setAnswers((current) => ({ ...current, [field.id]: e.target.value }))}
                  />
                )}
              </label>
            ))}
          </div>
          <button type="button" onClick={() => void handleSubmitForm(firstIncompleteForm)}>
            Submit intake form
          </button>
          {formError && <p className="error-message" role="alert">{formError}</p>}
          {formNotice && <p className="success-message">{formNotice}</p>}
        </section>
      )}

      {!firstIncompleteForm && !program && (
        <section className="panel waiting-panel">
          <span className="eyebrow">WAITING FOR COACH</span>
          <h2>Your forms are submitted</h2>
          <p className="panel-hint">
            You do not have portal access yet. Your coach will review your answers, choose fat
            loss, maintenance or muscle gain, then prepare your fitness plan.
          </p>
          <div className="waiting-steps">
            <span>Forms received</span>
            <span>Coach review</span>
            <span>Plan opens</span>
          </div>
        </section>
      )}

      {program && (
        <>
          <div className="portal-tabs" role="tablist" aria-label="Client portal">
            {(['overview', 'macros', 'exercises', 'chat'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                className={activeTab === tab ? 'active' : ''}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <section className="two-column-layout">
              <div className="panel feature-panel">
                <span className="eyebrow">TODAY</span>
                <h2>Daily plan completion</h2>
                <p className="panel-hint">
                  Finish each assigned exercise and confirm completion for today.
                </p>
                <div className="completion-ring">
                  <strong>{completedCount}/{workoutExercises.length}</strong>
                  <span>completed</span>
                </div>
              </div>
              <div className="panel feature-panel">
                <span className="eyebrow">SOCIAL</span>
                <h2>Coach updates</h2>
                <div className="social-grid">
                  {socialLinks.map(([label, href]) => (
                    <a key={label} href={href} target="_blank" rel="noreferrer">{label}</a>
                  ))}
                </div>
              </div>
              <div className="panel feature-panel">
                <span className="eyebrow">HISTORY</span>
                <h2>Recent activity</h2>
                <div className="history-list">
                  {activityEvents.slice(0, 5).map((event) => (
                    <div key={event.id}>
                      <strong>{formatActivityEvent(event)}</strong>
                      <span>{new Date(event.occurredAt).toLocaleString()}</span>
                    </div>
                  ))}
                  {activityEvents.length === 0 && <p className="panel-hint">Your history will appear here.</p>}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'macros' && (
            <section className="two-column-layout">
              <div className="macro-card hero-card" aria-label="Today's adaptive macros">
                <span className="system-number">Macros</span>
                <h2>Nutrient macro targets</h2>
                <p>Adjusted from yesterday's wearable expenditure when a device is connected.</p>
                <div className="macro-grid">
                  {macroRows.map(([label, value, note]) => (
                    <div key={label} className="macro-tile">
                      <span>{label}</span>
                      <strong>{value}</strong>
                      <small>{note}</small>
                    </div>
                  ))}
                </div>
              </div>
              <div className="panel feature-panel">
                <span className="eyebrow">EXPENDITURE</span>
                <h2>Calorie expenditure calculator</h2>
                <form className="expenditure-calculator" onSubmit={(e) => void handleCalculateExpenditure(e)}>
                  <div className="calculator-tabs" role="tablist" aria-label="Calculation method">
                    {([
                      ['method1', 'Activity multiplier'],
                      ['method2', 'Steps + exercise'],
                    ] as const).map(([method, label]) => (
                      <button
                        key={method}
                        type="button"
                        className={calculatorMethod === method ? 'active' : ''}
                        onClick={() => {
                          setCalculatorMethod(method);
                          setCalculatorResult(null);
                          setCalculatorError('');
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="calculator-grid">
                    <label>
                      <span>Sex</span>
                      <select value={bodyInputs.sex} onChange={(e) => updateBodyInput('sex', e.target.value)}>
                        <option value="female">Female</option>
                        <option value="male">Male</option>
                      </select>
                    </label>
                    <label>
                      <span>Age</span>
                      <input value={bodyInputs.age} onChange={(e) => updateBodyInput('age', e.target.value)} inputMode="numeric" />
                    </label>
                    <label>
                      <span>Units</span>
                      <select value={bodyInputs.units} onChange={(e) => updateBodyInput('units', e.target.value)}>
                        <option value="metric">Metric</option>
                        <option value="imperial">Imperial</option>
                      </select>
                    </label>
                    {bodyInputs.units === 'metric' ? (
                      <>
                        <label>
                          <span>Height (cm)</span>
                          <input value={bodyInputs.heightCm} onChange={(e) => updateBodyInput('heightCm', e.target.value)} inputMode="decimal" />
                        </label>
                        <label>
                          <span>Weight (kg)</span>
                          <input value={bodyInputs.weightKg} onChange={(e) => updateBodyInput('weightKg', e.target.value)} inputMode="decimal" />
                        </label>
                      </>
                    ) : (
                      <>
                        <label>
                          <span>Height (ft)</span>
                          <input value={bodyInputs.heightFt} onChange={(e) => updateBodyInput('heightFt', e.target.value)} inputMode="numeric" />
                        </label>
                        <label>
                          <span>Height (in)</span>
                          <input value={bodyInputs.heightIn} onChange={(e) => updateBodyInput('heightIn', e.target.value)} inputMode="numeric" />
                        </label>
                        <label>
                          <span>Weight (lb)</span>
                          <input value={bodyInputs.weightLb} onChange={(e) => updateBodyInput('weightLb', e.target.value)} inputMode="decimal" />
                        </label>
                      </>
                    )}
                    {calculatorMethod === 'method1' && (
                      <label className="wide-field">
                        <span>Activity level</span>
                        <select value={activityLevel} onChange={(e) => setActivityLevel(e.target.value as keyof typeof ACTIVITY_MULTIPLIERS)}>
                          {Object.entries(ACTIVITY_MULTIPLIERS).map(([key, item]) => (
                            <option key={key} value={key}>{item.label} - {item.detail}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>

                  {calculatorMethod === 'method2' && (
                    <div className="calculator-activity-block">
                      <div className="calculator-grid">
                        <label>
                          <span>Daily steps</span>
                          <input value={dailySteps} onChange={(e) => setDailySteps(e.target.value)} inputMode="numeric" placeholder="Optional" />
                        </label>
                        <label>
                          <span>Exercise period</span>
                          <select value={exercisePeriod} onChange={(e) => setExercisePeriod(e.target.value as 'daily' | 'weekly')}>
                            <option value="daily">Daily</option>
                            <option value="weekly">Weekly</option>
                          </select>
                        </label>
                      </div>
                      <div className="exercise-entry-list">
                        {exerciseEntries.map((entry) => (
                          <div key={entry.id} className="calculator-exercise-entry">
                            <label>
                              <span>Activity</span>
                              <select value={entry.type} onChange={(e) => updateExerciseEntry(entry.id, { type: e.target.value as ExerciseEntry['type'] })}>
                                {Object.entries(EXERCISE_MET_BY_RPE).map(([key, item]) => (
                                  <option key={key} value={key}>{item.label}</option>
                                ))}
                              </select>
                            </label>
                            <label>
                              <span>{exercisePeriod === 'daily' ? 'Daily minutes' : 'Weekly minutes'}</span>
                              <input value={entry.minutes} onChange={(e) => updateExerciseEntry(entry.id, { minutes: e.target.value })} inputMode="numeric" />
                            </label>
                            <label>
                              <span>Intensity</span>
                              <select value={entry.rpe} onChange={(e) => updateExerciseEntry(entry.id, { rpe: e.target.value as ExerciseRpe })}>
                                <option value="easy">Easy (RPE 3-4 / 10)</option>
                                <option value="moderate">Moderate (RPE 5-6 / 10)</option>
                                <option value="hard">Hard (RPE 7+ / 10)</option>
                              </select>
                            </label>
                            <button type="button" className="secondary compact-button" onClick={() => removeExerciseEntry(entry.id)}>
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                      <button type="button" className="secondary compact-button" onClick={addExerciseEntry}>
                        Add exercise
                      </button>
                    </div>
                  )}

                  <button type="submit">Calculate</button>
                  {calculatorError && <p className="error-message" role="alert">{calculatorError}</p>}
                </form>
                <div className="estimate-list">
                  <div><span>Total daily calories</span><strong>{calculatorResult ? `${formatNumber(calculatorResult.total)} kcal/day` : '--'}</strong></div>
                  {(calculatorResult?.breakdown ?? [
                    ['Wearable status', 'Not connected'],
                    ['Next step', 'Connect Apple Health, Fitbit or Garmin'],
                  ]).map(([label, value]) => (
                    <div key={label}><span>{label}</span><strong>{value}</strong></div>
                  ))}
                </div>
              </div>
              <div className="panel feature-panel">
                <span className="eyebrow">NUTRITION HISTORY</span>
                <h2>Meal log</h2>
                <form className="nutrition-form" onSubmit={(e) => void handleLogNutrition(e)}>
                  <input
                    value={mealDraft.mealName}
                    onChange={(e) => setMealDraft((current) => ({ ...current, mealName: e.target.value }))}
                    placeholder="Meal name"
                    required
                  />
                  <input
                    value={mealDraft.calories}
                    onChange={(e) => setMealDraft((current) => ({ ...current, calories: e.target.value }))}
                    placeholder="Calories"
                    inputMode="numeric"
                    required
                  />
                  <input
                    value={mealDraft.proteinGrams}
                    onChange={(e) => setMealDraft((current) => ({ ...current, proteinGrams: e.target.value }))}
                    placeholder="Protein g"
                    inputMode="numeric"
                  />
                  <input
                    value={mealDraft.carbGrams}
                    onChange={(e) => setMealDraft((current) => ({ ...current, carbGrams: e.target.value }))}
                    placeholder="Carbs g"
                    inputMode="numeric"
                  />
                  <input
                    value={mealDraft.fatGrams}
                    onChange={(e) => setMealDraft((current) => ({ ...current, fatGrams: e.target.value }))}
                    placeholder="Fat g"
                    inputMode="numeric"
                  />
                  <button type="submit">Save meal</button>
                </form>
                {nutritionError && <p className="error-message" role="alert">{nutritionError}</p>}
                {nutritionNotice && <p className="success-message">{nutritionNotice}</p>}
                <div className="history-list">
                  {nutritionLogs.slice(0, 5).map((log) => (
                    <div key={log.id}>
                      <strong>{log.mealName}</strong>
                      <span>
                        {log.calories} kcal · P {log.proteinGrams}g · C {log.carbGrams}g · F {log.fatGrams}g
                      </span>
                    </div>
                  ))}
                  {nutritionLogs.length === 0 && <p className="panel-hint">Saved meals will appear here.</p>}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'exercises' && (
            <section className="panel feature-panel">
              <div className="panel-heading-row">
                <div>
                  <span className="eyebrow">EXERCISES</span>
                  <h2>{program.title}</h2>
                </div>
                <span className="pill">Exercise videos</span>
              </div>
              <div className="exercise-stack">
                {workoutExercises.map((item) => (
                  <article key={item.id} className="exercise-card">
                    <ExerciseMedia exercise={item.exercise} />
                    <div>
                      <h3>{item.exercise.name}</h3>
                      <p>{item.exercise.targetMuscle} · {item.exercise.equipment}</p>
                      <strong>{item.sets} sets x {item.reps} reps · RIR {item.rir ?? 'coach'}</strong>
                      <small>{item.exercise.mediaType.toUpperCase()} API demo</small>
                      <button
                        type="button"
                        className={item.completedToday ? 'secondary compact-button' : 'compact-button'}
                        disabled={item.completedToday}
                        onClick={() => void handleCompleteExercise(item.id)}
                      >
                        {item.completedToday ? 'Completed today' : 'Confirm completion'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'chat' && (
            <section className="panel feature-panel">
              <span className="eyebrow">COMMUNICATION</span>
              <h2>Questions for your coach</h2>
              <div className="chat-placeholder">
                <p>Send questions about your plan, macros or exercises here.</p>
                <textarea placeholder="Write a message..." />
                <button type="button">Send message</button>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}

function getClientHeadline(name: string, firstIncompleteForm: RequiredForm | undefined, program: ClientProgram | null) {
  if (firstIncompleteForm) return `Welcome ${name}. Start with your forms.`;
  if (!program) return `Thanks ${name}. Your coach is reviewing your intake.`;
  return `Hi ${name}, your portal is ready.`;
}

function formatGoalCategory(category: ClientProgram['goalCategory']) {
  if (category === 'fat_loss') return 'Fat loss plan';
  if (category === 'maintenance') return 'Maintenance plan';
  if (category === 'muscle_gain') return 'Muscle gain plan';
  return 'Fitness plan';
}

function formatActivityEvent(event: ActivityEvent) {
  if (event.eventType === 'form_submitted') return 'Form submitted';
  if (event.eventType === 'program_assigned') return 'Plan assigned';
  if (event.eventType === 'exercise_completed') return 'Exercise completed';
  if (event.eventType === 'nutrition_logged') return 'Nutrition logged';
  if (event.eventType === 'macro_updated') return 'Macro targets updated';
  return 'Activity recorded';
}

function numberValue(value: string, fallback = Number.NaN) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function poundsToKg(pounds: number) {
  return pounds * 0.45359237;
}

function inchesToCm(feet: number, inches: number) {
  return ((feet * 12) + inches) * 2.54;
}

function getCalculatorBody(inputs: BodyInputs) {
  const age = numberValue(inputs.age);
  const heightCm = inputs.units === 'metric'
    ? numberValue(inputs.heightCm)
    : inchesToCm(numberValue(inputs.heightFt), numberValue(inputs.heightIn, 0));
  const weightKg = inputs.units === 'metric'
    ? numberValue(inputs.weightKg)
    : poundsToKg(numberValue(inputs.weightLb));
  return { sex: inputs.sex, age, heightCm, weightKg };
}

function validateCalculatorBody(body: ReturnType<typeof getCalculatorBody>) {
  if (![body.age, body.heightCm, body.weightKg].every(Number.isFinite)) {
    return 'Enter age, height, and weight before calculating.';
  }
  if (body.age < 13 || body.age > 100) return 'Age must be between 13 and 100.';
  if (body.heightCm < 120 || body.heightCm > 230) return 'Height must be between 120 and 230 cm.';
  if (body.weightKg < 35 || body.weightKg > 250) return 'Weight is outside the supported range.';
  return '';
}

function validateCalculatorActivity(
  stepsValue: string,
  entries: ExerciseEntry[],
  period: 'daily' | 'weekly',
) {
  const steps = numberValue(stepsValue, 0);
  if (steps < 0 || steps > 100000) return 'Daily steps must be between 0 and 100,000.';

  const maxMinutes = period === 'daily' ? 1440 : 10080;
  const invalidMinutes = entries.some((entry) => {
    if (entry.minutes.trim() === '') return false;
    const minutes = Number(entry.minutes);
    return !Number.isFinite(minutes) || minutes < 0 || minutes > maxMinutes;
  });
  if (!invalidMinutes) return '';
  return period === 'daily'
    ? 'Exercise minutes must be between 0 and 1,440 for a daily entry.'
    : 'Exercise minutes must be between 0 and 10,080 for a weekly entry.';
}

function mifflinStJeor({ sex, age, heightCm, weightKg }: ReturnType<typeof getCalculatorBody>) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

function estimateStepsCalories(weightKg: number, stepsValue: string) {
  const steps = numberValue(stepsValue, 0);
  if (!steps) return 0;
  const km = (steps * STEP_CALORIE_ASSUMPTIONS.strideMeters) / 1000;
  return km * weightKg * STEP_CALORIE_ASSUMPTIONS.netKcalPerKgPerKm;
}

function estimateExerciseCalories(weightKg: number, entries: ExerciseEntry[]) {
  return entries.reduce((total, entry) => {
    const minutes = numberValue(entry.minutes, 0);
    if (!minutes) return total;
    const met = EXERCISE_MET_BY_RPE[entry.type][entry.rpe];
    return total + Math.max(0, met - 1) * weightKg * (minutes / 60);
  }, 0);
}

function calculateMultiplierMethod(
  body: ReturnType<typeof getCalculatorBody>,
  activityLevel: keyof typeof ACTIVITY_MULTIPLIERS,
) {
  const bmr = mifflinStJeor(body);
  const activity = ACTIVITY_MULTIPLIERS[activityLevel];
  const total = bmr * activity.value;
  return {
    total,
    breakdown: [
      ['Estimated resting expenditure', `${formatNumber(bmr)} kcal`],
      [`Activity contribution (x${activity.value.toFixed(2)})`, `${formatNumber(total - bmr)} kcal`],
    ] as Array<[string, string]>,
  };
}

function calculateStepsExerciseMethod(
  body: ReturnType<typeof getCalculatorBody>,
  dailySteps: string,
  entries: ExerciseEntry[],
  exercisePeriod: 'daily' | 'weekly',
) {
  const bmr = mifflinStJeor(body);
  const baseline = bmr * METHOD_2_BASELINE_MULTIPLIER;
  const stepCalories = estimateStepsCalories(body.weightKg, dailySteps);
  const enteredExerciseCalories = estimateExerciseCalories(body.weightKg, entries);
  const dailyExerciseCalories = exercisePeriod === 'weekly'
    ? enteredExerciseCalories / 7
    : enteredExerciseCalories;
  const total = baseline + stepCalories + dailyExerciseCalories;

  return {
    total,
    breakdown: [
      ['Estimated resting expenditure', `${formatNumber(bmr)} kcal`],
      ['TEF + non-step baseline', `${formatNumber(baseline - bmr)} kcal`],
      ['Daily steps (net)', `${formatNumber(stepCalories)} kcal`],
      [`Logged exercise/day (net; ${exercisePeriod} entry)`, `${formatNumber(dailyExerciseCalories)} kcal`],
    ] as Array<[string, string]>,
  };
}

function formatNumber(value: number) {
  return Number.isFinite(value) ? Math.round(value).toLocaleString('en-US') : '--';
}

function ExerciseMedia({ exercise }: { exercise: Exercise }) {
  if (exercise.mediaType === 'video') {
    return <video className="exercise-media" src={exercise.mediaUrl} muted playsInline controls />;
  }
  return <img className="exercise-media" src={exercise.mediaUrl} alt={`${exercise.name} demo`} loading="lazy" />;
}
