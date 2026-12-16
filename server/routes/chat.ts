import { Router } from 'express';
import { execute, queryAll, queryOne } from '../db';
import {
  generateId,
  getActiveFlockRole,
  requireAuth,
  requireFlockMember,
  sanitizePlainText,
  type AuthenticatedRequest,
} from '../auth';
import { createMessageSchema } from '../../shared/schemas';
import { broadcastToFlockRoom, pushNotificationToUser } from '../realtime';
import { notifyFlockMembers } from '../services/compatibility';

const router = Router();

function formatMessageRow(m: Record<string, unknown>) {
  let replyPreview = null;
  if (m.reply_to_id) {
    const parent = queryOne<{ content: string; full_name: string; is_deleted: number }>(
      `SELECT pm.content, pm.is_deleted, pu.full_name
       FROM flock_messages pm JOIN users pu ON pu.id = pm.sender_id
       WHERE pm.id = ?`,
      [String(m.reply_to_id)],
    );
    if (parent) {
      replyPreview = {
        sender_name: parent.full_name,
        content: parent.is_deleted ? 'Message deleted' : parent.content.slice(0, 80),
      };
    }
  }
  const readRow = queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM flock_message_reads WHERE message_id = ?', [
    String(m.id),
  ]);

  return {
    id: m.id,
    flock_id: m.flock_id,
    sender_id: m.sender_id,
    content: m.is_deleted ? 'This message was deleted.' : m.content,
    image_url: m.is_deleted ? null : m.image_url,
    reply_to_id: m.reply_to_id,
    reply_preview: replyPreview,
    is_announcement: Boolean(m.is_announcement),
    is_deleted: Boolean(m.is_deleted),
    created_at: m.created_at,
    sender: {
      id: m.sender_id,
      full_name: m.full_name,
      avatar_url: m.avatar_url,
      role: m.sender_role || 'member',
    },
    read_by_count: Number(readRow?.cnt || 0),
  };
}

// Get private Flock chat messages (strictly authorized members only)
router.get('/flocks/:flockId/messages', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const rows = queryAll<Record<string, unknown>>(
    `SELECT m.*, u.full_name, u.avatar_url,
            (SELECT role FROM flock_members fm WHERE fm.flock_id = m.flock_id AND fm.user_id = m.sender_id LIMIT 1) AS sender_role
     FROM flock_messages m
     JOIN users u ON u.id = m.sender_id
     WHERE m.flock_id = ?
     ORDER BY m.created_at ASC
     LIMIT 200`,
    [flockId],
  );

  // Mark unread messages as read for this viewer
  const now = new Date().toISOString();
  for (const r of rows) {
    if (r.sender_id !== req.user!.id) {
      execute(
        `INSERT OR IGNORE INTO flock_message_reads (message_id, user_id, read_at) VALUES (?, ?, ?)`,
        [String(r.id), req.user!.id, now],
        false,
      );
    }
  }

  res.json({ messages: rows.map(formatMessageRow) });
});

// Send chat message
router.post('/flocks/:flockId/messages', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const parsed = createMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message' });
    return;
  }

  const role = getActiveFlockRole(flockId, req.user!.id)!;
  const isAnnouncement = Boolean(parsed.data.is_announcement);
  if (isAnnouncement && role !== 'owner' && role !== 'admin') {
    res.status(403).json({ error: 'Only organizers or admins can send announcements.' });
    return;
  }

  const id = generateId('msg');
  const now = new Date().toISOString();
  execute(
    `INSERT INTO flock_messages (id, flock_id, sender_id, content, image_url, reply_to_id, is_announcement, is_deleted, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      flockId,
      req.user!.id,
      sanitizePlainText(parsed.data.content),
      parsed.data.image_url ?? null,
      parsed.data.reply_to_id ?? null,
      isAnnouncement ? 1 : 0,
      now,
      now,
    ],
  );
  execute('INSERT OR IGNORE INTO flock_message_reads (message_id, user_id, read_at) VALUES (?, ?, ?)', [
    id,
    req.user!.id,
    now,
  ]);

  const row = queryOne<Record<string, unknown>>(
    `SELECT m.*, u.full_name, u.avatar_url,
            (SELECT role FROM flock_members fm WHERE fm.flock_id = m.flock_id AND fm.user_id = m.sender_id LIMIT 1) AS sender_role
     FROM flock_messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?`,
    [id],
  )!;
  const formatted = formatMessageRow(row);

  broadcastToFlockRoom(flockId, { type: 'chat_message', message: formatted });

  const notifs = notifyFlockMembers(flockId, req.user!.id, {
    type: isAnnouncement ? 'announcement' : 'new_message',
    title: isAnnouncement ? `Organizer Announcement` : `New message from ${req.user!.full_name}`,
    body: parsed.data.content.slice(0, 100),
    action_url: `/flocks/${flockId}/chat`,
  });
  for (const n of notifs) {
    pushNotificationToUser(n.user_id, n);
  }

  res.status(201).json({ message: formatted });
});

// Mark chat read
router.post('/flocks/:flockId/messages/read', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const now = new Date().toISOString();
  const rows = queryAll<{ id: string }>('SELECT id FROM flock_messages WHERE flock_id = ?', [flockId]);
  for (const r of rows) {
    execute('INSERT OR IGNORE INTO flock_message_reads (message_id, user_id, read_at) VALUES (?, ?, ?)', [
      r.id,
      req.user!.id,
      now,
    ]);
  }
  broadcastToFlockRoom(flockId, { type: 'chat_read', userId: req.user!.id });
  res.json({ ok: true });
});

// Delete message (Author or Owner/Admin)
router.delete('/flocks/:flockId/messages/:messageId', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const messageId = String(req.params.messageId);
  const msg = queryOne<{ id: string; sender_id: string }>(
    'SELECT id, sender_id FROM flock_messages WHERE id = ? AND flock_id = ?',
    [messageId, flockId],
  );
  if (!msg) {
    res.status(404).json({ error: 'Message not found' });
    return;
  }
  const role = getActiveFlockRole(flockId, req.user!.id);
  if (msg.sender_id !== req.user!.id && role !== 'owner' && role !== 'admin') {
    res.status(403).json({ error: 'You do not have permission to delete this message.' });
    return;
  }

  execute('UPDATE flock_messages SET is_deleted = 1, updated_at = ? WHERE id = ?', [new Date().toISOString(), messageId]);
  broadcastToFlockRoom(flockId, { type: 'chat_deleted', messageId });
  res.json({ deleted: true });
});

export default router;
