import { Router } from 'express';
import { execute, queryAll, queryOne } from '../db';
import {
  AUTH_COOKIE_NAME,
  generateId,
  hashPassword,
  mapUserRow,
  optionalAuth,
  requireAuth,
  sanitizePlainText,
  signToken,
  verifyPassword,
  type AuthenticatedRequest,
} from '../auth';
import { loginSchema, registerSchema } from '../../shared/schemas';

const router = Router();

function setAuthCookie(res: Parameters<typeof router.get>[1] extends never ? never : any, token: string) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

router.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data' });
    return;
  }
  const { email, password, full_name, home_city, preferred_travel_style, travel_interests } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  const existing = queryOne('SELECT id FROM users WHERE email = ?', [normalizedEmail]);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const id = generateId('usr');
  const now = new Date().toISOString();
  const avatarUrl = `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(full_name)}`;

  execute(
    `INSERT INTO users (
      id, email, password_hash, full_name, avatar_url, intro, home_city,
      travel_interests, preferred_travel_style, previous_trips, is_verified, wing_pass_status,
      show_home_city, show_previous_trips, email_notifications, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 0, 'none', 1, 1, 1, ?, ?)`,
    [
      id,
      normalizedEmail,
      hashPassword(password),
      sanitizePlainText(full_name),
      avatarUrl,
      'Explorer on Xplorwing Flocks',
      sanitizePlainText(home_city || ''),
      JSON.stringify(travel_interests || []),
      preferred_travel_style || 'Slow & Immersive',
      now,
      now,
    ],
  );

  const user = mapUserRow(queryOne('SELECT * FROM users WHERE id = ?', [id])!);
  const token = signToken({ userId: user.id, email: user.email });
  setAuthCookie(res, token);
  res.status(201).json({ user, token });
});

router.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required' });
    return;
  }
  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const row = queryOne<Record<string, unknown>>('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
  if (!row || !verifyPassword(parsed.data.password, String(row.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = mapUserRow(row);
  const token = signToken({ userId: user.id, email: user.email });
  setAuthCookie(res, token);
  res.json({ user, token });
});

router.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

router.get('/demo-users', (_req, res) => {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT id, email, full_name, avatar_url, home_city, preferred_travel_style, is_verified FROM users ORDER BY created_at ASC LIMIT 8',
  );
  res.json({
    users: rows.map((r) => ({
      ...r,
      is_verified: Boolean(r.is_verified),
    })),
  });
});

router.patch('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const body = req.body || {};
  const now = new Date().toISOString();

  const fullName = typeof body.full_name === 'string' && body.full_name.trim().length >= 2
    ? sanitizePlainText(body.full_name)
    : req.user!.full_name;
  const intro = typeof body.intro === 'string' ? sanitizePlainText(body.intro).slice(0, 400) : req.user!.intro;
  const homeCity = typeof body.home_city === 'string' ? sanitizePlainText(body.home_city).slice(0, 80) : req.user!.home_city;
  const preferredStyle =
    typeof body.preferred_travel_style === 'string' ? sanitizePlainText(body.preferred_travel_style) : req.user!.preferred_travel_style;
  const interests = Array.isArray(body.travel_interests)
    ? body.travel_interests.slice(0, 12).map((x: unknown) => sanitizePlainText(String(x)))
    : req.user!.travel_interests;
  const previousTrips = Array.isArray(body.previous_trips)
    ? body.previous_trips.slice(0, 20).map((x: unknown) => sanitizePlainText(String(x)))
    : req.user!.previous_trips;
  const showHomeCity = typeof body.show_home_city === 'boolean' ? (body.show_home_city ? 1 : 0) : req.user!.show_home_city ? 1 : 0;
  const showPreviousTrips =
    typeof body.show_previous_trips === 'boolean' ? (body.show_previous_trips ? 1 : 0) : req.user!.show_previous_trips ? 1 : 0;
  const emailNotifications =
    typeof body.email_notifications === 'boolean' ? (body.email_notifications ? 1 : 0) : req.user!.email_notifications ? 1 : 0;
  const emergencyName =
    typeof body.emergency_contact_name === 'string'
      ? sanitizePlainText(body.emergency_contact_name).slice(0, 80)
      : req.user!.emergency_contact_name;
  const emergencyPhone =
    typeof body.emergency_contact_phone === 'string'
      ? sanitizePlainText(body.emergency_contact_phone).slice(0, 30)
      : req.user!.emergency_contact_phone;

  execute(
    `UPDATE users SET
      full_name = ?, intro = ?, home_city = ?, preferred_travel_style = ?,
      travel_interests = ?, previous_trips = ?, show_home_city = ?,
      show_previous_trips = ?, email_notifications = ?,
      emergency_contact_name = ?, emergency_contact_phone = ?, updated_at = ?
    WHERE id = ?`,
    [
      fullName,
      intro,
      homeCity,
      preferredStyle,
      JSON.stringify(interests),
      JSON.stringify(previousTrips),
      showHomeCity,
      showPreviousTrips,
      emailNotifications,
      emergencyName,
      emergencyPhone,
      now,
      userId,
    ],
  );

  const updated = mapUserRow(queryOne('SELECT * FROM users WHERE id = ?', [userId])!);
  res.json({ user: updated });
});

router.post('/verify-wing-pass', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const now = new Date().toISOString();
  const { document_type, document_last4 } = req.body || {};
  if (!document_type || !document_last4 || String(document_last4).trim().length < 4) {
    res.status(400).json({ error: 'Provide document type and last 4 digits to verify WingPass KYC.' });
    return;
  }
  execute(
    `UPDATE users SET is_verified = 1, wing_pass_status = 'verified', updated_at = ? WHERE id = ?`,
    [now, userId],
  );
  const updated = mapUserRow(queryOne('SELECT * FROM users WHERE id = ?', [userId])!);
  res.json({ user: updated, message: 'WingPass identity verified.' });
});

router.get('/users/:userId', optionalAuth, (req: AuthenticatedRequest, res) => {
  const row = queryOne<Record<string, unknown>>('SELECT * FROM users WHERE id = ?', [String(req.params.userId)]);
  if (!row) {
    res.status(404).json({ error: 'Traveler profile not found.' });
    return;
  }
  const u = mapUserRow(row);
  const isSelf = req.user?.id === u.id;

  const joinedFlocks = queryAll<Record<string, unknown>>(
    `SELECT f.id, f.name, f.destination, f.departure_date, f.return_date, f.cover_image_url, f.status, fm.role
     FROM flock_members fm
     JOIN flocks f ON f.id = fm.flock_id
     WHERE fm.user_id = ? AND fm.status = 'joined' AND (f.visibility = 'public' OR ?)
     ORDER BY f.departure_date DESC`,
    [u.id, isSelf ? 1 : 0],
  );

  res.json({
    profile: {
      id: u.id,
      full_name: u.full_name,
      avatar_url: u.avatar_url,
      intro: u.intro,
      home_city: u.show_home_city || isSelf ? u.home_city : null,
      travel_interests: u.travel_interests,
      preferred_travel_style: u.preferred_travel_style,
      previous_trips: u.show_previous_trips || isSelf ? u.previous_trips : null,
      is_verified: u.is_verified,
      wing_pass_status: u.wing_pass_status,
      show_home_city: u.show_home_city,
      show_previous_trips: u.show_previous_trips,
      created_at: u.created_at,
    },
    joined_flocks: joinedFlocks,
  });
});

export default router;
