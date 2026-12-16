import { Router } from 'express';
import { execute, queryAll, queryOne } from '../db';
import { requireAuth, type AuthenticatedRequest } from '../auth';

const router = Router();

router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = queryAll<Record<string, unknown>>(
    `SELECT * FROM flock_notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 80`,
    [req.user!.id],
  );
  const unreadRow = queryOne<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM flock_notifications WHERE user_id = ? AND is_read = 0`,
    [req.user!.id],
  );
  res.json({
    notifications: rows.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
    unread_count: Number(unreadRow?.cnt || 0),
  });
});

router.post('/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
  execute('UPDATE flock_notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [String(req.params.id), req.user!.id]);
  res.json({ ok: true });
});

router.post('/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
  execute('UPDATE flock_notifications SET is_read = 1 WHERE user_id = ?', [req.user!.id]);
  res.json({ ok: true });
});

export default router;
