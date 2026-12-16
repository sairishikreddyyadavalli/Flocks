import { Router } from 'express';
import crypto from 'crypto';
import { execute, queryAll, queryOne, runTransaction } from '../db';
import {
  generateId,
  getActiveFlockRole,
  requireAuth,
  requireFlockMember,
  requireFlockRole,
  sanitizePlainText,
  type AuthenticatedRequest,
} from '../auth';
import { createNotification, calculateCompatibilityScore } from '../services/compatibility';
import { pushNotificationToUser } from '../realtime';

const router = Router();

function syncFlockCapacityStatus(flockId: string) {
  const flock = queryOne<{ max_members: number; status: string }>('SELECT max_members, status FROM flocks WHERE id = ?', [
    flockId,
  ]);
  if (!flock || ['closed', 'completed', 'cancelled', 'draft'].includes(flock.status)) return;
  const countRow = queryOne<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM flock_members WHERE flock_id = ? AND status = 'joined'`,
    [flockId],
  );
  const count = Number(countRow?.cnt || 0);
  const nextStatus = count >= flock.max_members ? 'full' : 'open';
  if (nextStatus !== flock.status) {
    execute('UPDATE flocks SET status = ?, updated_at = ? WHERE id = ?', [nextStatus, new Date().toISOString(), flockId]);
  }
}

// Get members + pending join requests (for owners/admins) + compatibility
router.get('/flocks/:flockId/members', requireAuth, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const flock = queryOne<Record<string, unknown>>('SELECT * FROM flocks WHERE id = ?', [flockId]);
  if (!flock) {
    res.status(404).json({ error: 'Flock not found' });
    return;
  }

  const viewerRole = getActiveFlockRole(flockId, req.user!.id);
  if (flock.visibility === 'private' && !viewerRole) {
    res.status(403).json({ error: 'Private Flock member roster is restricted to members.' });
    return;
  }

  const memberRows = queryAll<Record<string, unknown>>(
    `SELECT fm.*, u.full_name, u.avatar_url, u.intro, u.home_city, u.show_home_city,
            u.travel_interests, u.preferred_travel_style, u.is_verified
     FROM flock_members fm
     JOIN users u ON u.id = fm.user_id
     WHERE fm.flock_id = ? AND fm.status = 'joined'
     ORDER BY CASE fm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, fm.joined_at ASC`,
    [flockId],
  );

  const members = memberRows.map((r) => {
    const interests: string[] = JSON.parse(String(r.travel_interests || '[]'));
    return {
      id: r.id,
      flock_id: r.flock_id,
      user_id: r.user_id,
      role: r.role,
      status: r.status,
      joined_at: r.joined_at,
      user: {
        id: String(r.user_id),
        full_name: String(r.full_name),
        avatar_url: String(r.avatar_url),
        intro: String(r.intro || ''),
        home_city: r.show_home_city ? String(r.home_city || '') : undefined,
        travel_interests: interests,
        preferred_travel_style: String(r.preferred_travel_style || ''),
        is_verified: Boolean(r.is_verified),
        compatibility_score: calculateCompatibilityScore(req.user!, {
          travel_interests: interests,
          preferred_travel_style: String(r.preferred_travel_style || ''),
        }),
      },
    };
  });

  let joinRequests: unknown[] = [];
  let invitations: unknown[] = [];
  if (viewerRole === 'owner' || viewerRole === 'admin') {
    const reqRows = queryAll<Record<string, unknown>>(
      `SELECT jr.*, u.full_name, u.avatar_url, u.intro, u.preferred_travel_style, u.travel_interests, u.is_verified
       FROM flock_join_requests jr
       JOIN users u ON u.id = jr.user_id
       WHERE jr.flock_id = ? AND jr.status = 'pending'
       ORDER BY jr.created_at DESC`,
      [flockId],
    );
    joinRequests = reqRows.map((r) => ({
      id: r.id,
      flock_id: r.flock_id,
      user_id: r.user_id,
      message: r.message,
      status: r.status,
      created_at: r.created_at,
      user: {
        id: r.user_id,
        full_name: r.full_name,
        avatar_url: r.avatar_url,
        intro: r.intro,
        preferred_travel_style: r.preferred_travel_style,
        travel_interests: JSON.parse(String(r.travel_interests || '[]')),
        is_verified: Boolean(r.is_verified),
      },
    }));

    invitations = queryAll(
      `SELECT fi.*, u.full_name AS invitee_name
       FROM flock_invitations fi
       LEFT JOIN users u ON u.id = fi.invitee_user_id
       WHERE fi.flock_id = ?
       ORDER BY fi.created_at DESC`,
      [flockId],
    );
  }

  res.json({ members, join_requests: joinRequests, invitations, viewer_role: viewerRole });
});

// Join or Request to Join
router.post('/flocks/:flockId/join', requireAuth, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const userId = req.user!.id;
  const flock = queryOne<Record<string, unknown>>('SELECT * FROM flocks WHERE id = ?', [flockId]);

  if (!flock) {
    res.status(404).json({ error: 'Flock not found' });
    return;
  }
  if (flock.status === 'draft') {
    res.status(400).json({ error: 'Cannot join an unpublished draft Flock.' });
    return;
  }
  if (['closed', 'completed', 'cancelled'].includes(String(flock.status))) {
    res.status(400).json({ error: `This Flock is ${flock.status} and no longer accepting members.` });
    return;
  }

  const existingMember = queryOne<{ id: string; status: string }>(
    'SELECT id, status FROM flock_members WHERE flock_id = ? AND user_id = ?',
    [flockId, userId],
  );
  if (existingMember && existingMember.status === 'joined') {
    res.status(409).json({ error: 'You are already a member of this Flock.' });
    return;
  }

  const countRow = queryOne<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM flock_members WHERE flock_id = ? AND status = 'joined'`,
    [flockId],
  );
  const currentMembers = Number(countRow?.cnt || 0);
  if (currentMembers >= Number(flock.max_members)) {
    res.status(400).json({ error: 'This Flock is already full.' });
    return;
  }

  const now = new Date().toISOString();

  if (flock.join_mode === 'instant' && flock.visibility === 'public') {
    runTransaction(() => {
      if (existingMember) {
        execute(
          `UPDATE flock_members SET status = 'joined', role = 'member', joined_at = ?, updated_at = ? WHERE id = ?`,
          [now, now, existingMember.id],
        );
      } else {
        execute(
          `INSERT INTO flock_members (id, flock_id, user_id, role, status, joined_at, updated_at)
           VALUES (?, ?, ?, 'member', 'joined', ?, ?)`,
          [generateId('mem'), flockId, userId, now, now],
        );
      }
      execute('UPDATE flocks SET trending_score = trending_score + 3, updated_at = ? WHERE id = ?', [now, flockId]);
    });
    syncFlockCapacityStatus(flockId);

    const notif = createNotification({
      user_id: String(flock.organizer_id),
      flock_id: flockId,
      type: 'join_approved',
      title: `${req.user!.full_name} joined ${flock.name}`,
      body: 'A new traveler just hopped into your Flock.',
      action_url: `/flocks/${flockId}/members`,
    });
    pushNotificationToUser(String(flock.organizer_id), notif);

    res.json({ status: 'joined', message: 'You have joined the Flock!' });
    return;
  }

  // Approval-based or private Flock -> create join request
  const pendingReq = queryOne<{ id: string }>(
    `SELECT id FROM flock_join_requests WHERE flock_id = ? AND user_id = ? AND status = 'pending'`,
    [flockId, userId],
  );
  if (pendingReq) {
    res.status(409).json({ error: 'You already have a pending join request for this Flock.' });
    return;
  }

  const message = typeof req.body?.message === 'string' ? sanitizePlainText(req.body.message).slice(0, 500) : '';
  const reqId = generateId('jreq');
  execute(
    `INSERT INTO flock_join_requests (id, flock_id, user_id, message, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'pending', ?, ?)`,
    [reqId, flockId, userId, message, now, now],
  );

  const notif = createNotification({
    user_id: String(flock.organizer_id),
    flock_id: flockId,
    type: 'join_request',
    title: `New join request for ${flock.name}`,
    body: `${req.user!.full_name} wants to join your trip${message ? `: "${message}"` : '.'}`,
    action_url: `/flocks/${flockId}/members`,
  });
  pushNotificationToUser(String(flock.organizer_id), notif);

  res.status(201).json({ status: 'pending', request_id: reqId, message: 'Join request sent to the Flock organizer.' });
});

// Approve or Reject Join Request
router.post(
  '/flocks/:flockId/requests/:requestId/decision',
  requireAuth,
  requireFlockRole(['owner', 'admin']),
  (req: AuthenticatedRequest, res) => {
    const flockId = String(req.params.flockId);
    const requestId = String(req.params.requestId);
    const { decision } = req.body || {};
    if (decision !== 'approve' && decision !== 'reject') {
      res.status(400).json({ error: 'Decision must be approve or reject.' });
      return;
    }

    const joinReq = queryOne<Record<string, unknown>>(
      `SELECT * FROM flock_join_requests WHERE id = ? AND flock_id = ?`,
      [requestId, flockId],
    );
    if (!joinReq || joinReq.status !== 'pending') {
      res.status(404).json({ error: 'Pending join request not found.' });
      return;
    }

    const flock = queryOne<Record<string, unknown>>('SELECT * FROM flocks WHERE id = ?', [flockId])!;
    const now = new Date().toISOString();

    if (decision === 'approve') {
      const countRow = queryOne<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM flock_members WHERE flock_id = ? AND status = 'joined'`,
        [flockId],
      );
      if (Number(countRow?.cnt || 0) >= Number(flock.max_members)) {
        res.status(400).json({ error: 'Flock is already at maximum capacity.' });
        return;
      }

      runTransaction(() => {
        execute(
          `UPDATE flock_join_requests SET status = 'approved', reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`,
          [req.user!.id, now, now, requestId],
        );
        const existingMember = queryOne<{ id: string }>(
          'SELECT id FROM flock_members WHERE flock_id = ? AND user_id = ?',
          [flockId, String(joinReq.user_id)],
        );
        if (existingMember) {
          execute(
            `UPDATE flock_members SET status = 'joined', role = 'member', joined_at = ?, updated_at = ? WHERE id = ?`,
            [now, now, existingMember.id],
          );
        } else {
          execute(
            `INSERT INTO flock_members (id, flock_id, user_id, role, status, joined_at, updated_at)
             VALUES (?, ?, ?, 'member', 'joined', ?, ?)`,
            [generateId('mem'), flockId, String(joinReq.user_id), now, now],
          );
        }
      });
      syncFlockCapacityStatus(flockId);

      const notif = createNotification({
        user_id: String(joinReq.user_id),
        flock_id: flockId,
        type: 'join_approved',
        title: `Welcome to ${flock.name}!`,
        body: 'Your join request was approved. Say hello in the Flock chat!',
        action_url: `/flocks/${flockId}`,
      });
      pushNotificationToUser(String(joinReq.user_id), notif);
      res.json({ status: 'approved' });
      return;
    }

    execute(
      `UPDATE flock_join_requests SET status = 'rejected', reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`,
      [req.user!.id, now, now, requestId],
    );
    const notif = createNotification({
      user_id: String(joinReq.user_id),
      flock_id: flockId,
      type: 'join_rejected',
      title: `Update on ${flock.name}`,
      body: 'Your join request was not approved this time. Explore other compatible Flocks!',
      action_url: `/flocks/discover`,
    });
    pushNotificationToUser(String(joinReq.user_id), notif);
    res.json({ status: 'rejected' });
  },
);

// Leave Flock
router.post('/flocks/:flockId/leave', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const role = getActiveFlockRole(flockId, req.user!.id);
  if (role === 'owner') {
    res.status(400).json({ error: 'The Flock owner cannot leave without closing or transferring ownership.' });
    return;
  }
  const now = new Date().toISOString();
  execute(
    `UPDATE flock_members SET status = 'left', updated_at = ? WHERE flock_id = ? AND user_id = ?`,
    [now, flockId, req.user!.id],
  );
  syncFlockCapacityStatus(flockId);
  res.json({ status: 'left' });
});

// Remove member (Owner/Admin)
router.delete(
  '/flocks/:flockId/members/:memberUserId',
  requireAuth,
  requireFlockRole(['owner', 'admin']),
  (req: AuthenticatedRequest, res) => {
    const flockId = String(req.params.flockId);
    const memberUserId = String(req.params.memberUserId);
    const targetRole = getActiveFlockRole(flockId, memberUserId);
    const actorRole = getActiveFlockRole(flockId, req.user!.id);
    if (!targetRole) {
      res.status(404).json({ error: 'Member not found in Flock.' });
      return;
    }
    if (targetRole === 'owner' || (targetRole === 'admin' && actorRole !== 'owner')) {
      res.status(403).json({ error: 'Cannot remove a member with equal or higher privileges.' });
      return;
    }
    execute(
      `UPDATE flock_members SET status = 'removed', updated_at = ? WHERE flock_id = ? AND user_id = ?`,
      [new Date().toISOString(), flockId, memberUserId],
    );
    syncFlockCapacityStatus(flockId);
    res.json({ removed: true });
  },
);

// Update role (Owner only)
router.patch(
  '/flocks/:flockId/members/:memberUserId/role',
  requireAuth,
  requireFlockRole(['owner']),
  (req: AuthenticatedRequest, res) => {
    const flockId = String(req.params.flockId);
    const memberUserId = String(req.params.memberUserId);
    const { role } = req.body || {};
    if (role !== 'admin' && role !== 'member') {
      res.status(400).json({ error: 'Role must be admin or member.' });
      return;
    }
    if (memberUserId === req.user!.id) {
      res.status(400).json({ error: 'Cannot demote yourself as owner.' });
      return;
    }
    execute(
      `UPDATE flock_members SET role = ?, updated_at = ? WHERE flock_id = ? AND user_id = ? AND status = 'joined'`,
      [role, new Date().toISOString(), flockId, memberUserId],
    );
    res.json({ ok: true, role });
  },
);

// Create Invitation / Invite Link
router.post(
  '/flocks/:flockId/invitations',
  requireAuth,
  requireFlockRole(['owner', 'admin']),
  (req: AuthenticatedRequest, res) => {
    const flockId = String(req.params.flockId);
    const { invitee_email, invitee_user_id } = req.body || {};
    const flock = queryOne<Record<string, unknown>>('SELECT * FROM flocks WHERE id = ?', [flockId]);
    if (!flock) {
      res.status(404).json({ error: 'Flock not found' });
      return;
    }

    let resolvedUserId: string | null = invitee_user_id || null;
    if (!resolvedUserId && typeof invitee_email === 'string' && invitee_email.trim()) {
      const targetUser = queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [
        invitee_email.trim().toLowerCase(),
      ]);
      if (targetUser) resolvedUserId = targetUser.id;
    }

    const token = crypto.randomBytes(12).toString('hex');
    const id = generateId('inv');
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

    execute(
      `INSERT INTO flock_invitations (id, flock_id, inviter_id, invitee_user_id, invitee_email, token, status, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [
        id,
        flockId,
        req.user!.id,
        resolvedUserId,
        typeof invitee_email === 'string' ? invitee_email.trim().toLowerCase() : null,
        token,
        expiresAt,
        now,
        now,
      ],
    );

    if (resolvedUserId) {
      const notif = createNotification({
        user_id: resolvedUserId,
        flock_id: flockId,
        type: 'invitation',
        title: `You're invited to ${flock.name}`,
        body: `${req.user!.full_name} invited you to join their Flock to ${flock.destination}.`,
        action_url: `/flock-invitations`,
      });
      pushNotificationToUser(resolvedUserId, notif);
    }

    res.status(201).json({
      invitation: {
        id,
        flock_id: flockId,
        token,
        invitee_email: invitee_email || null,
        invitee_user_id: resolvedUserId,
        status: 'pending',
        expires_at: expiresAt,
      },
    });
  },
);

// List user's invitations
router.get('/invitations', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const email = req.user!.email;
  const rows = queryAll<Record<string, unknown>>(
    `SELECT fi.*, f.name AS flock_name, f.destination, f.departure_date, f.return_date,
            f.cover_image_url, f.visibility, u.full_name AS inviter_name, u.avatar_url AS inviter_avatar
     FROM flock_invitations fi
     JOIN flocks f ON f.id = fi.flock_id
     JOIN users u ON u.id = fi.inviter_id
     WHERE fi.invitee_user_id = ? OR fi.invitee_email = ?
     ORDER BY fi.created_at DESC`,
    [userId, email],
  );
  res.json({
    invitations: rows.map((r) => ({
      id: r.id,
      flock_id: r.flock_id,
      token: r.token,
      status: r.status,
      expires_at: r.expires_at,
      created_at: r.created_at,
      flock: {
        id: r.flock_id,
        name: r.flock_name,
        destination: r.destination,
        departure_date: r.departure_date,
        return_date: r.return_date,
        cover_image_url: r.cover_image_url,
        visibility: r.visibility,
      },
      inviter: {
        id: r.inviter_id,
        full_name: r.inviter_name,
        avatar_url: r.inviter_avatar,
      },
    })),
  });
});

// Accept / Decline Invitation (by ID or Token)
router.post('/invitations/:tokenOrId/respond', requireAuth, (req: AuthenticatedRequest, res) => {
  const tokenOrId = String(req.params.tokenOrId);
  const { action } = req.body || {};
  if (action !== 'accept' && action !== 'decline') {
    res.status(400).json({ error: 'Action must be accept or decline.' });
    return;
  }

  const inv = queryOne<Record<string, unknown>>(
    `SELECT * FROM flock_invitations WHERE (id = ? OR token = ?) AND status = 'pending'`,
    [tokenOrId, tokenOrId],
  );
  if (!inv) {
    res.status(404).json({ error: 'Active invitation not found or already used.' });
    return;
  }
  if (new Date(String(inv.expires_at)).getTime() < Date.now()) {
    res.status(400).json({ error: 'This invitation link has expired.' });
    return;
  }
  if (inv.invitee_user_id && inv.invitee_user_id !== req.user!.id) {
    res.status(403).json({ error: 'This invitation belongs to another traveler.' });
    return;
  }

  const now = new Date().toISOString();
  if (action === 'decline') {
    execute(`UPDATE flock_invitations SET status = 'declined', updated_at = ? WHERE id = ?`, [now, String(inv.id)]);
    res.json({ status: 'declined' });
    return;
  }

  const flock = queryOne<Record<string, unknown>>('SELECT * FROM flocks WHERE id = ?', [String(inv.flock_id)]);
  if (!flock || ['closed', 'completed', 'cancelled'].includes(String(flock.status))) {
    res.status(400).json({ error: 'This Flock is no longer open for joining.' });
    return;
  }

  const countRow = queryOne<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM flock_members WHERE flock_id = ? AND status = 'joined'`,
    [String(inv.flock_id)],
  );
  if (Number(countRow?.cnt || 0) >= Number(flock.max_members)) {
    res.status(400).json({ error: 'Flock is already full.' });
    return;
  }

  runTransaction(() => {
    execute(`UPDATE flock_invitations SET status = 'accepted', updated_at = ? WHERE id = ?`, [now, String(inv.id)]);
    const existingMember = queryOne<{ id: string }>(
      'SELECT id FROM flock_members WHERE flock_id = ? AND user_id = ?',
      [String(inv.flock_id), req.user!.id],
    );
    if (existingMember) {
      execute(
        `UPDATE flock_members SET status = 'joined', role = 'member', joined_at = ?, updated_at = ? WHERE id = ?`,
        [now, now, existingMember.id],
      );
    } else {
      execute(
        `INSERT INTO flock_members (id, flock_id, user_id, role, status, joined_at, updated_at)
         VALUES (?, ?, ?, 'member', 'joined', ?, ?)`,
        [generateId('mem'), String(inv.flock_id), req.user!.id, now, now],
      );
    }
  });
  syncFlockCapacityStatus(String(inv.flock_id));

  res.json({ status: 'accepted', flock_id: inv.flock_id });
});

export default router;
