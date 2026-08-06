import { Hono } from 'hono';
import { z } from 'zod';
import { parseJsonValue, supabaseService, type FormTemplateRow } from '../db/supabase';
import { requireAuth, requireRole, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

const route = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

route.use('*', requireAuth);

const createTemplateSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(500),
  questions: z.string().trim().min(2).max(3000),
});

const assignFormSchema = z.object({
  clientId: z.string().trim().min(1),
  templateId: z.string().trim().min(1),
});

async function coachOwnsClient(env: Env, coachId: string, clientId: string) {
  const { data, error } = await supabaseService(env)
    .from('coach_client_relationships')
    .select('id')
    .eq('coach_id', coachId)
    .eq('client_id', clientId)
    .eq('status', 'active')
    .maybeSingle<{ id: string }>();
  if (error) throw error;
  return Boolean(data);
}

route.get('/templates', requireRole('coach', 'admin'), async (c) => {
  const db = supabaseService(c.env);
  const coachId = c.get('user').id;
  const { data, error } = await db
    .from('form_templates')
    .select('*')
    .or(`coach_id.is.null,coach_id.eq.${coachId}`)
    .eq('status', 'active')
    .returns<FormTemplateRow[]>();
  if (error) return c.json({ error: 'Unable to load form templates.' }, 500);

  return c.json({
    templates: (data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      fields: parseJsonValue(row.fields, []),
      system: row.coach_id === null,
    })),
  });
});

route.post('/templates', requireRole('coach', 'admin'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createTemplateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);

  const db = supabaseService(c.env);
  const now = new Date().toISOString();
  const fields = parsed.data.questions
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((label, index) => ({
      id: `q_${index + 1}`,
      label,
      type: 'textarea',
      required: false,
    }));

  const id = crypto.randomUUID();
  const { error } = await db.from('form_templates').insert({
    id,
    coach_id: c.get('user').id,
    title: parsed.data.title,
    description: parsed.data.description,
    fields,
    status: 'active',
    created_at: now,
    updated_at: now,
  });
  if (error) return c.json({ error: 'Unable to create form template.' }, 500);

  return c.json({ template: { id, ...parsed.data, fields } }, 201);
});

route.post('/assignments', requireRole('coach', 'admin'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = assignFormSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.' }, 400);

  const db = supabaseService(c.env);
  const coachId = c.get('user').id;
  if (!(await coachOwnsClient(c.env, coachId, parsed.data.clientId))) {
    return c.json({ error: 'Client is not attached to this coach.' }, 403);
  }

  const { data: template, error: templateError } = await db
    .from('form_templates')
    .select('id,coach_id')
    .eq('id', parsed.data.templateId)
    .maybeSingle<{ id: string; coach_id: string | null }>();
  if (templateError) return c.json({ error: 'Unable to assign form.' }, 500);
  if (!template || (template.coach_id && template.coach_id !== coachId)) {
    return c.json({ error: 'Form template not found.' }, 404);
  }

  const { data: existingAssignment, error: existingError } = await db
    .from('client_form_assignments')
    .select('id')
    .eq('client_id', parsed.data.clientId)
    .eq('template_id', template.id)
    .in('status', ['assigned', 'submitted'])
    .maybeSingle<{ id: string }>();
  if (existingError) return c.json({ error: 'Unable to assign form.' }, 500);
  if (existingAssignment) {
    return c.json({ error: 'This form is already assigned to the client.' }, 409);
  }

  const now = new Date().toISOString();
  const assignmentId = crypto.randomUUID();
  const { error } = await db.from('client_form_assignments').insert({
    id: assignmentId,
    template_id: template.id,
    coach_id: coachId,
    client_id: parsed.data.clientId,
    status: 'assigned',
    assigned_at: now,
  });
  if (error) return c.json({ error: 'Unable to assign form.' }, 500);

  await db.from('audit_logs').insert({
    id: crypto.randomUUID(),
    actor_user_id: coachId,
    action: 'form.assigned',
    target_type: 'client_form_assignment',
    target_id: assignmentId,
    metadata: { clientId: parsed.data.clientId, templateId: template.id },
    created_at: now,
  });

  return c.json({ assignment: { id: assignmentId } }, 201);
});

route.get('/submissions', requireRole('coach', 'admin'), async (c) => {
  const db = supabaseService(c.env);
  const coachId = c.get('user').id;
  const { data, error } = await db
    .from('client_form_assignments')
    .select(`
      id,
      template_id,
      client_id,
      status,
      assigned_at,
      submitted_at,
      template:form_templates(title),
      client:app_users!client_form_assignments_client_id_fkey(id,email,full_name)
    `)
    .eq('coach_id', coachId)
    .order('assigned_at', { ascending: false });
  if (error) return c.json({ error: 'Unable to load form submissions.' }, 500);

  const clientIds = [...new Set((data ?? []).map((row) => row.client_id))];
  const { data: submissions, error: submissionError } = clientIds.length
    ? await db
        .from('client_form_submissions')
        .select('id,template_id,client_id,answers,flagged_for_review,submitted_at')
        .in('client_id', clientIds)
    : { data: [], error: null };
  if (submissionError) return c.json({ error: 'Unable to load form submissions.' }, 500);
  const submissionByPair = new Map(
    (submissions ?? []).map((submission) => [`${submission.client_id}:${submission.template_id}`, submission]),
  );

  return c.json({
    submissions: (data ?? []).map((row) => {
      const template = Array.isArray(row.template) ? row.template[0] : row.template;
      const client = Array.isArray(row.client) ? row.client[0] : row.client;
      const submission = submissionByPair.get(`${row.client_id}:${row.template_id}`);
      return {
        assignmentId: row.id,
        templateTitle: template?.title ?? 'Untitled form',
        clientId: client?.id,
        clientName: client?.full_name,
        clientEmail: client?.email,
        status: row.status,
        submittedAt: submission?.submitted_at ?? row.submitted_at ?? null,
        flaggedForReview: submission?.flagged_for_review ?? false,
        answers: submission?.answers ?? null,
      };
    }),
  });
});

route.get('/client/required', requireRole('client'), async (c) => {
  const db = supabaseService(c.env);
  const clientId = c.get('user').id;
  const { data, error } = await db
    .from('client_form_assignments')
    .select(`
      id,
      template_id,
      status,
      template:form_templates(id,title,description,fields)
    `)
    .eq('client_id', clientId)
    .in('status', ['assigned', 'submitted']);
  if (error) return c.json({ error: 'Unable to load required forms.' }, 500);

  const { data: submissions, error: submissionError } = await db
    .from('client_form_submissions')
    .select('id,template_id,flagged_for_review')
    .eq('client_id', clientId);
  if (submissionError) return c.json({ error: 'Unable to load required forms.' }, 500);
  const submissionByTemplate = new Map((submissions ?? []).map((submission) => [submission.template_id, submission]));

  return c.json({
    forms: (data ?? []).map((row) => {
      const template = Array.isArray(row.template) ? row.template[0] : row.template;
      const submission = submissionByTemplate.get(row.template_id);
      return {
        id: template.id,
        assignmentId: row.id,
        title: template.title,
        description: template.description,
        fields: parseJsonValue(template.fields, []),
        submitted: Boolean(submission),
        flaggedForReview: submission?.flagged_for_review ?? false,
      };
    }),
  });
});

route.post('/client/submissions', requireRole('client'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = z.object({
    templateId: z.string().trim().min(1),
    answers: z.record(z.string(), z.unknown()),
  }).safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.' }, 400);

  const db = supabaseService(c.env);
  const clientId = c.get('user').id;
  const { data: assignmentRow, error: assignmentError } = await db
    .from('client_form_assignments')
    .select('id,coach_id,template:form_templates(id,fields)')
    .eq('client_id', clientId)
    .eq('template_id', parsed.data.templateId)
    .eq('status', 'assigned')
    .maybeSingle();
  if (assignmentError) return c.json({ error: 'Unable to submit this form.' }, 500);
  if (!assignmentRow) return c.json({ error: 'Form is not assigned to this client.' }, 404);

  const template = Array.isArray(assignmentRow.template) ? assignmentRow.template[0] : assignmentRow.template;
  const fields = parseJsonValue<Array<{ id: string; reviewOnYes?: boolean }>>(template.fields, []);
  const flagged = fields.some((field) => field.reviewOnYes && parsed.data.answers[field.id] === 'yes');
  const now = new Date().toISOString();
  const submissionId = crypto.randomUUID();

  const { error: insertError } = await db.from('client_form_submissions').insert({
    id: submissionId,
    template_id: template.id,
    client_id: clientId,
    answers: parsed.data.answers,
    flagged_for_review: flagged,
    submitted_at: now,
  });
  if (insertError) return c.json({ error: 'Unable to submit this form.' }, 500);

  await db
    .from('client_form_assignments')
    .update({ status: 'submitted', submitted_at: now })
    .eq('id', assignmentRow.id);

  await db.from('audit_logs').insert({
    id: crypto.randomUUID(),
    actor_user_id: clientId,
    action: 'form.submitted',
    target_type: 'form_template',
    target_id: template.id,
    metadata: { flagged },
    created_at: now,
  });
  await db.from('client_activity_events').insert({
    id: crypto.randomUUID(),
    client_id: clientId,
    coach_id: assignmentRow.coach_id,
    event_type: 'form_submitted',
    source_id: submissionId,
    metadata: { templateId: template.id, flagged },
    occurred_at: now,
  });

  return c.json({ ok: true, flaggedForReview: flagged }, 201);
});

export default route;
