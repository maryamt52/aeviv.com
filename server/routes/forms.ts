import { Hono } from 'hono';
import { z } from 'zod';
import { and, desc, eq, isNull, or } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  auditLogs,
  clientActivityEvents,
  clientFormAssignments,
  clientFormSubmissions,
  coachClientRelationships,
  formTemplates,
  users,
} from '../db/schema';
import { requireAuth, requireRole, type AuthedUser } from '../auth/middleware';
import type { Env } from '../types';

const route = new Hono<{ Bindings: Env; Variables: { user: AuthedUser } }>();

route.use('*', requireAuth);

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

const createTemplateSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(500),
  questions: z.string().trim().min(2).max(3000),
});

const assignFormSchema = z.object({
  clientId: z.string().trim().min(1),
  templateId: z.string().trim().min(1),
});

route.get('/templates', requireRole('coach', 'admin'), async (c) => {
  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const rows = await db
    .select()
    .from(formTemplates)
    .where(or(isNull(formTemplates.coachId), eq(formTemplates.coachId, coachId)));

  return c.json({
    templates: rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      fields: parseJson(row.fields, []),
      system: row.coachId === null,
    })),
  });
});

route.post('/templates', requireRole('coach', 'admin'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createTemplateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.', issues: parsed.error.flatten() }, 400);

  const db = getDb(c.env);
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
  await db.insert(formTemplates).values({
    id,
    coachId: c.get('user').id,
    title: parsed.data.title,
    description: parsed.data.description,
    fields: JSON.stringify(fields),
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });

  return c.json({ template: { id, ...parsed.data, fields } }, 201);
});

route.post('/assignments', requireRole('coach', 'admin'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = assignFormSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.' }, 400);

  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const [relationship] = await db
    .select({ id: coachClientRelationships.id })
    .from(coachClientRelationships)
    .where(
      and(
        eq(coachClientRelationships.coachId, coachId),
        eq(coachClientRelationships.clientId, parsed.data.clientId),
        eq(coachClientRelationships.status, 'active'),
      ),
    )
    .limit(1);
  if (!relationship) return c.json({ error: 'Client is not attached to this coach.' }, 403);

  const [template] = await db
    .select({ id: formTemplates.id, coachId: formTemplates.coachId })
    .from(formTemplates)
    .where(eq(formTemplates.id, parsed.data.templateId))
    .limit(1);
  if (!template || (template.coachId && template.coachId !== coachId)) {
    return c.json({ error: 'Form template not found.' }, 404);
  }

  const [existingAssignment] = await db
    .select({ id: clientFormAssignments.id })
    .from(clientFormAssignments)
    .where(
      and(
        eq(clientFormAssignments.clientId, parsed.data.clientId),
        eq(clientFormAssignments.templateId, template.id),
        or(
          eq(clientFormAssignments.status, 'assigned'),
          eq(clientFormAssignments.status, 'submitted'),
        ),
      ),
    )
    .limit(1);
  if (existingAssignment) {
    return c.json({ error: 'This form is already assigned to the client.' }, 409);
  }

  const now = new Date().toISOString();
  const assignmentId = crypto.randomUUID();
  await db.insert(clientFormAssignments).values({
    id: assignmentId,
    templateId: template.id,
    coachId,
    clientId: parsed.data.clientId,
    status: 'assigned',
    assignedAt: now,
  });

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorUserId: coachId,
    action: 'form.assigned',
    targetType: 'client_form_assignment',
    targetId: assignmentId,
    metadata: JSON.stringify({ clientId: parsed.data.clientId, templateId: template.id }),
    createdAt: now,
  });

  return c.json({ assignment: { id: assignmentId } }, 201);
});

route.get('/submissions', requireRole('coach', 'admin'), async (c) => {
  const db = getDb(c.env);
  const coachId = c.get('user').id;
  const rows = await db
    .select({
      submission: clientFormSubmissions,
      assignment: clientFormAssignments,
      template: formTemplates,
      client: users,
    })
    .from(clientFormAssignments)
    .innerJoin(formTemplates, eq(clientFormAssignments.templateId, formTemplates.id))
    .innerJoin(users, eq(clientFormAssignments.clientId, users.id))
    .leftJoin(
      clientFormSubmissions,
      and(
        eq(clientFormSubmissions.clientId, clientFormAssignments.clientId),
        eq(clientFormSubmissions.templateId, clientFormAssignments.templateId),
      ),
    )
    .where(eq(clientFormAssignments.coachId, coachId))
    .orderBy(desc(clientFormAssignments.assignedAt));

  return c.json({
    submissions: rows.map((row) => ({
      assignmentId: row.assignment.id,
      templateTitle: row.template.title,
      clientId: row.client.id,
      clientName: row.client.fullName,
      clientEmail: row.client.email,
      status: row.assignment.status,
      submittedAt: row.submission?.submittedAt ?? null,
      flaggedForReview: row.submission?.flaggedForReview ?? false,
      answers: row.submission ? parseJson(row.submission.answers, {}) : null,
    })),
  });
});

route.get('/client/required', requireRole('client'), async (c) => {
  const db = getDb(c.env);
  const clientId = c.get('user').id;
  const rows = await db
    .select({
      assignment: clientFormAssignments,
      template: formTemplates,
      submission: clientFormSubmissions,
    })
    .from(clientFormAssignments)
    .innerJoin(formTemplates, eq(clientFormAssignments.templateId, formTemplates.id))
    .leftJoin(
      clientFormSubmissions,
      and(
        eq(clientFormSubmissions.clientId, clientFormAssignments.clientId),
        eq(clientFormSubmissions.templateId, clientFormAssignments.templateId),
      ),
    )
    .where(
      and(
        eq(clientFormAssignments.clientId, clientId),
        or(
          eq(clientFormAssignments.status, 'assigned'),
          eq(clientFormAssignments.status, 'submitted'),
        ),
      ),
    );

  return c.json({
    forms: rows.map((row) => ({
      id: row.template.id,
      assignmentId: row.assignment.id,
      title: row.template.title,
      description: row.template.description,
      fields: parseJson(row.template.fields, []),
      submitted: Boolean(row.submission),
      flaggedForReview: row.submission?.flaggedForReview ?? false,
    })),
  });
});

route.post('/client/submissions', requireRole('client'), async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = z.object({
    templateId: z.string().trim().min(1),
    answers: z.record(z.string(), z.unknown()),
  }).safeParse(body);
  if (!parsed.success) return c.json({ error: 'Invalid input.' }, 400);

  const db = getDb(c.env);
  const clientId = c.get('user').id;
  const [assignmentRow] = await db
    .select({ assignment: clientFormAssignments, template: formTemplates })
    .from(clientFormAssignments)
    .innerJoin(formTemplates, eq(clientFormAssignments.templateId, formTemplates.id))
    .where(
      and(
        eq(clientFormAssignments.clientId, clientId),
        eq(clientFormAssignments.templateId, parsed.data.templateId),
        eq(clientFormAssignments.status, 'assigned'),
      ),
    )
    .limit(1);
  if (!assignmentRow) return c.json({ error: 'Form is not assigned to this client.' }, 404);

  const fields = parseJson<Array<{ id: string; reviewOnYes?: boolean }>>(assignmentRow.template.fields, []);
  const flagged = fields.some((field) => field.reviewOnYes && parsed.data.answers[field.id] === 'yes');
  const now = new Date().toISOString();
  const submissionId = crypto.randomUUID();

  await db.insert(clientFormSubmissions).values({
    id: submissionId,
    templateId: assignmentRow.template.id,
    clientId,
    answers: JSON.stringify(parsed.data.answers),
    flaggedForReview: flagged,
    submittedAt: now,
  });
  await db
    .update(clientFormAssignments)
    .set({ status: 'submitted', submittedAt: now })
    .where(eq(clientFormAssignments.id, assignmentRow.assignment.id));

  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorUserId: clientId,
    action: 'form.submitted',
    targetType: 'form_template',
    targetId: assignmentRow.template.id,
    metadata: JSON.stringify({ flagged }),
    createdAt: now,
  });
  await db.insert(clientActivityEvents).values({
    id: crypto.randomUUID(),
    clientId,
    coachId: assignmentRow.assignment.coachId,
    eventType: 'form_submitted',
    sourceId: submissionId,
    metadata: JSON.stringify({ templateId: assignmentRow.template.id, flagged }),
    occurredAt: now,
  });

  return c.json({ ok: true, flaggedForReview: flagged }, 201);
});

export default route;
