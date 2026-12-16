import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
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
import { createCommentSchema, createPostSchema } from '../../shared/schemas';
import { notifyFlockMembers } from '../services/compatibility';

const router = Router();

const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '') || '.jpg';
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, WEBP, and GIF images are allowed'));
      return;
    }
    cb(null, true);
  },
});

router.post('/upload', requireAuth, upload.single('file'), (req: AuthenticatedRequest, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No image file uploaded' });
    return;
  }
  const fileUrl = `/uploads/${req.file.filename}`;
  const flockId = typeof req.body?.flock_id === 'string' ? req.body.flock_id : null;
  const context = typeof req.body?.context === 'string' ? req.body.context : 'post';

  execute(
    `INSERT INTO flock_media (id, flock_id, uploader_id, file_url, mime_type, size_bytes, context, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [generateId('med'), flockId, req.user!.id, fileUrl, req.file.mimetype, req.file.size, context, new Date().toISOString()],
  );
  res.status(201).json({ url: fileUrl });
});

// List community feed posts
router.get('/flocks/:flockId/posts', requireAuth, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const flock = queryOne<{ visibility: string }>('SELECT visibility FROM flocks WHERE id = ?', [flockId]);
  if (!flock) {
    res.status(404).json({ error: 'Flock not found' });
    return;
  }
  const viewerRole = getActiveFlockRole(flockId, req.user!.id);
  if (flock.visibility === 'private' && !viewerRole) {
    res.status(403).json({ error: 'Private Flock feed is only accessible to members.' });
    return;
  }

  const postRows = queryAll<Record<string, unknown>>(
    `SELECT p.*, u.full_name, u.avatar_url, u.is_verified,
            (SELECT role FROM flock_members fm WHERE fm.flock_id = p.flock_id AND fm.user_id = p.author_id AND fm.status = 'joined') AS author_role
     FROM flock_posts p
     JOIN users u ON u.id = p.author_id
     WHERE p.flock_id = ? AND p.is_hidden = 0
       AND NOT EXISTS (SELECT 1 FROM flock_blocks b WHERE b.blocker_id = ? AND b.blocked_user_id = p.author_id)
     ORDER BY p.is_pinned DESC, p.created_at DESC`,
    [flockId, req.user!.id],
  );

  const posts = postRows.map((p) => {
    const rxRows = queryAll<{ emoji: string; cnt: number }>(
      `SELECT emoji, COUNT(*) AS cnt FROM flock_reactions WHERE post_id = ? GROUP BY emoji`,
      [String(p.id)],
    );
    const myRxRows = queryAll<{ emoji: string }>(
      `SELECT emoji FROM flock_reactions WHERE post_id = ? AND user_id = ?`,
      [String(p.id), req.user!.id],
    );
    const myRxSet = new Set(myRxRows.map((r) => r.emoji));
    const cmtRow = queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM flock_comments WHERE post_id = ?', [String(p.id)]);

    return {
      id: p.id,
      flock_id: p.flock_id,
      author_id: p.author_id,
      post_type: p.post_type,
      content: p.content,
      image_url: p.image_url,
      is_pinned: Boolean(p.is_pinned),
      is_hidden: Boolean(p.is_hidden),
      created_at: p.created_at,
      updated_at: p.updated_at,
      author: {
        id: p.author_id,
        full_name: p.full_name,
        avatar_url: p.avatar_url,
        is_verified: Boolean(p.is_verified),
        role: p.author_role || 'member',
      },
      reactions: rxRows.map((r) => ({
        emoji: r.emoji,
        count: Number(r.cnt),
        reacted_by_me: myRxSet.has(r.emoji),
      })),
      comments_count: Number(cmtRow?.cnt || 0),
    };
  });

  res.json({ posts });
});

// Create post
router.post('/flocks/:flockId/posts', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const parsed = createPostSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post data' });
    return;
  }
  const role = getActiveFlockRole(flockId, req.user!.id);
  if (parsed.data.post_type === 'announcement' && role !== 'owner' && role !== 'admin') {
    res.status(403).json({ error: 'Only Flock owners or admins can publish announcements.' });
    return;
  }

  const id = generateId('pst');
  const now = new Date().toISOString();
  execute(
    `INSERT INTO flock_posts (id, flock_id, author_id, post_type, content, image_url, is_pinned, is_hidden, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
    [id, flockId, req.user!.id, parsed.data.post_type, sanitizePlainText(parsed.data.content), parsed.data.image_url ?? null, now, now],
  );

  notifyFlockMembers(flockId, req.user!.id, {
    type: parsed.data.post_type === 'announcement' ? 'announcement' : 'new_post',
    title: parsed.data.post_type === 'announcement' ? 'New Flock Announcement' : `New post from ${req.user!.full_name}`,
    body: parsed.data.content.slice(0, 120),
    action_url: `/flocks/${flockId}/community`,
  });

  res.status(201).json({ id, created_at: now });
});

// Pin / Unpin or Hide post (Owner/Admin)
router.patch('/flocks/:flockId/posts/:postId', requireAuth, requireFlockRole(['owner', 'admin']), (req, res) => {
  const flockId = String(req.params.flockId);
  const postId = String(req.params.postId);
  const post = queryOne('SELECT id FROM flock_posts WHERE id = ? AND flock_id = ?', [postId, flockId]);
  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }
  const { is_pinned, is_hidden } = req.body || {};
  if (typeof is_pinned === 'boolean') {
    execute('UPDATE flock_posts SET is_pinned = ?, updated_at = ? WHERE id = ?', [is_pinned ? 1 : 0, new Date().toISOString(), postId]);
  }
  if (typeof is_hidden === 'boolean') {
    execute('UPDATE flock_posts SET is_hidden = ?, updated_at = ? WHERE id = ?', [is_hidden ? 1 : 0, new Date().toISOString(), postId]);
  }
  res.json({ ok: true });
});

// Toggle reaction
router.post('/flocks/:flockId/posts/:postId/reactions', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const postId = String(req.params.postId);
  const emoji = typeof req.body?.emoji === 'string' ? req.body.emoji.slice(0, 8) : '👍';
  const existing = queryOne<{ id: string }>(
    'SELECT id FROM flock_reactions WHERE post_id = ? AND user_id = ? AND emoji = ?',
    [postId, req.user!.id, emoji],
  );
  if (existing) {
    execute('DELETE FROM flock_reactions WHERE id = ?', [existing.id]);
    res.json({ active: false });
    return;
  }
  execute('INSERT INTO flock_reactions (id, post_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?, ?)', [
    generateId('rxn'),
    postId,
    req.user!.id,
    emoji,
    new Date().toISOString(),
  ]);
  res.json({ active: true });
});

// Comments
router.get('/flocks/:flockId/posts/:postId/comments', requireAuth, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const flock = queryOne<{ visibility: string }>('SELECT visibility FROM flocks WHERE id = ?', [flockId]);
  if (!flock) {
    res.status(404).json({ error: 'Flock not found' });
    return;
  }
  if (flock.visibility === 'private' && !getActiveFlockRole(flockId, req.user!.id)) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  const rows = queryAll<Record<string, unknown>>(
    `SELECT c.*, u.full_name, u.avatar_url, u.is_verified
     FROM flock_comments c
     JOIN users u ON u.id = c.author_id
     WHERE c.post_id = ?
     ORDER BY c.created_at ASC`,
    [String(req.params.postId)],
  );
  res.json({
    comments: rows.map((c) => ({
      id: c.id,
      post_id: c.post_id,
      author_id: c.author_id,
      content: c.content,
      created_at: c.created_at,
      author: {
        id: c.author_id,
        full_name: c.full_name,
        avatar_url: c.avatar_url,
        is_verified: Boolean(c.is_verified),
      },
    })),
  });
});

router.post('/flocks/:flockId/posts/:postId/comments', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const parsed = createCommentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Comment cannot be empty' });
    return;
  }
  const id = generateId('cmt');
  const now = new Date().toISOString();
  execute(
    'INSERT INTO flock_comments (id, post_id, author_id, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, String(req.params.postId), req.user!.id, sanitizePlainText(parsed.data.content), now, now],
  );
  res.status(201).json({ id, created_at: now });
});

export default router;
