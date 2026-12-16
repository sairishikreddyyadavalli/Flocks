import { Router } from 'express';
import { execute, queryAll, queryOne } from '../db';
import {
  generateId,
  getActiveFlockRole,
  requireAuth,
  requireFlockMember,
  requireFlockRole,
  sanitizePlainText,
  type AuthenticatedRequest,
} from '../auth';
import { createEventSchema } from '../../shared/schemas';
import { notifyFlockMembers } from '../services/compatibility';

const router = Router();

router.get('/flocks/:flockId/events', requireAuth, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const flock = queryOne<{ visibility: string }>('SELECT visibility FROM flocks WHERE id = ?', [flockId]);
  if (!flock) {
    res.status(404).json({ error: 'Flock not found' });
    return;
  }
  if (flock.visibility === 'private' && !getActiveFlockRole(flockId, req.user!.id)) {
    res.status(403).json({ error: 'Private Flock events are restricted to members.' });
    return;
  }

  const rows = queryAll<Record<string, unknown>>(
    `SELECT * FROM flock_events WHERE flock_id = ? ORDER BY event_date ASC, event_time ASC`,
    [flockId],
  );

  const events = rows.map((ev) => {
    const attendees = queryAll<Record<string, unknown>>(
      `SELECT ea.user_id, ea.rsvp_status, u.full_name, u.avatar_url
       FROM flock_event_attendees ea
       JOIN users u ON u.id = ea.user_id
       WHERE ea.event_id = ?`,
      [String(ev.id)],
    );
    const mine = attendees.find((a) => a.user_id === req.user!.id);
    return {
      ...ev,
      attendees,
      my_rsvp: mine ? mine.rsvp_status : null,
    };
  });

  res.json({ events });
});

router.post('/flocks/:flockId/events', requireAuth, requireFlockRole(['owner', 'admin']), (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const parsed = createEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid event data' });
    return;
  }
  const d = parsed.data;
  const id = generateId('evt');
  const now = new Date().toISOString();

  execute(
    `INSERT INTO flock_events (id, flock_id, creator_id, event_type, title, description, event_date, event_time, location, meeting_link, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      flockId,
      req.user!.id,
      d.event_type,
      sanitizePlainText(d.title),
      sanitizePlainText(d.description),
      d.event_date,
      d.event_time,
      sanitizePlainText(d.location),
      d.meeting_link ?? null,
      now,
      now,
    ],
  );

  execute(
    `INSERT INTO flock_event_attendees (id, event_id, user_id, rsvp_status, updated_at) VALUES (?, ?, ?, 'going', ?)`,
    [generateId('rsvp'), id, req.user!.id, now],
  );

  notifyFlockMembers(flockId, req.user!.id, {
    type: 'event',
    title: `New Meetup: ${d.title}`,
    body: `${d.event_date} at ${d.event_time} · ${d.location}`,
    action_url: `/flocks/${flockId}/events`,
  });

  res.status(201).json({ id });
});

router.post('/flocks/:flockId/events/:eventId/rsvp', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const eventId = String(req.params.eventId);
  const { rsvp_status } = req.body || {};
  if (!['going', 'maybe', 'not_going'].includes(rsvp_status)) {
    res.status(400).json({ error: 'rsvp_status must be going, maybe, or not_going' });
    return;
  }

  const now = new Date().toISOString();
  const existing = queryOne<{ id: string }>(
    'SELECT id FROM flock_event_attendees WHERE event_id = ? AND user_id = ?',
    [eventId, req.user!.id],
  );
  if (existing) {
    execute('UPDATE flock_event_attendees SET rsvp_status = ?, updated_at = ? WHERE id = ?', [
      rsvp_status,
      now,
      existing.id,
    ]);
  } else {
    execute(
      'INSERT INTO flock_event_attendees (id, event_id, user_id, rsvp_status, updated_at) VALUES (?, ?, ?, ?, ?)',
      [generateId('rsvp'), eventId, req.user!.id, rsvp_status, now],
    );
  }
  res.json({ rsvp_status });
});

router.delete('/flocks/:flockId/events/:eventId', requireAuth, requireFlockRole(['owner', 'admin']), (req, res) => {
  execute('DELETE FROM flock_events WHERE id = ? AND flock_id = ?', [String(req.params.eventId), String(req.params.flockId)]);
  res.json({ deleted: true });
});

export default router;
