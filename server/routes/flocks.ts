import { Router } from 'express';
import { execute, queryAll, queryOne, runTransaction } from '../db';
import {
  generateId,
  getActiveFlockRole,
  optionalAuth,
  requireAuth,
  requireFlockMember,
  requireFlockRole,
  sanitizePlainText,
  type AuthenticatedRequest,
} from '../auth';
import { createReportSchema, createReviewSchema, flockPayloadSchema } from '../../shared/schemas';
import type { FlockSummary, MembershipBadgeStatus, UserProfile } from '../../shared/types';
import { calculateCompatibilityScore, haversineDistanceKm, notifyFlockMembers } from '../services/compatibility';

const router = Router();

function buildFlockSummary(row: Record<string, unknown>, viewer: UserProfile | undefined, viewerLat?: number, viewerLng?: number): FlockSummary {
  const flockId = String(row.id);
  const countRow = queryOne<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM flock_members WHERE flock_id = ? AND status = 'joined'`,
    [flockId],
  );
  const currentMembers = Number(countRow?.cnt || 0);
  const maxMembers = Number(row.max_members);
  const remainingSeats = Math.max(0, maxMembers - currentMembers);

  let membershipStatus: MembershipBadgeStatus = 'not_joined';
  let userRole = null;

  if (viewer) {
    const role = getActiveFlockRole(flockId, viewer.id);
    if (role) {
      membershipStatus = 'joined';
      userRole = role;
    } else {
      const reqRow = queryOne<{ status: string }>(
        `SELECT status FROM flock_join_requests WHERE flock_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 1`,
        [flockId, viewer.id],
      );
      if (reqRow?.status === 'pending') membershipStatus = 'pending';
      else if (reqRow?.status === 'approved') membershipStatus = 'approved';
      else if (reqRow?.status === 'rejected') membershipStatus = 'rejected';
    }
  }

  if (membershipStatus === 'not_joined') {
    if (['closed', 'completed', 'cancelled'].includes(String(row.status))) {
      membershipStatus = 'closed';
    } else if (remainingSeats === 0 || row.status === 'full') {
      membershipStatus = 'full';
    }
  }

  const orgInterests: string[] = JSON.parse(String(row.org_interests || '[]'));
  const compatibilityScore = viewer
    ? calculateCompatibilityScore(viewer, {
        travel_interests: orgInterests,
        travel_style: String(row.travel_style),
        starting_location: String(row.starting_location),
        travel_category: String(row.travel_category),
      })
    : null;

  let distanceKm: number | null = null;
  if (
    typeof viewerLat === 'number' &&
    typeof viewerLng === 'number' &&
    row.destination_lat !== null &&
    row.destination_lng !== null
  ) {
    distanceKm = haversineDistanceKm(viewerLat, viewerLng, Number(row.destination_lat), Number(row.destination_lng));
  }

  return {
    id: flockId,
    slug: String(row.slug),
    organizer_id: String(row.organizer_id),
    name: String(row.name),
    description: String(row.description),
    cover_image_url: String(row.cover_image_url),
    travel_category: String(row.travel_category),
    destination: String(row.destination),
    destination_lat: row.destination_lat !== null ? Number(row.destination_lat) : null,
    destination_lng: row.destination_lng !== null ? Number(row.destination_lng) : null,
    starting_location: String(row.starting_location),
    departure_date: String(row.departure_date),
    return_date: String(row.return_date),
    estimated_budget: Number(row.estimated_budget),
    budget_breakdown: JSON.parse(String(row.budget_breakdown || '[]')),
    transport_preference: String(row.transport_preference || ''),
    accommodation_preference: String(row.accommodation_preference || ''),
    itinerary: JSON.parse(String(row.itinerary || '[]')),
    min_members: Number(row.min_members),
    max_members: maxMembers,
    visibility: row.visibility as 'public' | 'private',
    join_mode: row.join_mode as 'instant' | 'approval',
    gender_preference: (row.gender_preference as 'any' | 'women_only' | 'men_only') || 'any',
    travel_style: String(row.travel_style),
    member_requirements: String(row.member_requirements || ''),
    community_guidelines: String(row.community_guidelines || ''),
    emergency_info: String(row.emergency_info || ''),
    status: row.status as FlockSummary['status'],
    is_featured: Boolean(row.is_featured),
    trending_score: Number(row.trending_score || 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    current_members: currentMembers,
    remaining_seats: remainingSeats,
    organizer: {
      id: String(row.organizer_id),
      full_name: String(row.org_name),
      avatar_url: String(row.org_avatar),
      is_verified: Boolean(row.org_verified),
      preferred_travel_style: String(row.org_style || ''),
      home_city: row.org_show_city ? String(row.org_city || '') : undefined,
    },
    user_membership_status: membershipStatus,
    user_role: userRole,
    compatibility_score: compatibilityScore,
    distance_km: distanceKm,
  };
}

// Discover & filter Flocks
router.get('/flocks', optionalAuth, (req: AuthenticatedRequest, res) => {
  const {
    q,
    destination,
    starting_location,
    departure_after,
    return_before,
    budget_min,
    budget_max,
    min_seats,
    travel_category,
    gender_preference,
    travel_style,
    visibility,
    section,
    lat,
    lng,
  } = req.query;

  const where: string[] = [`f.status != 'draft'`];
  const params: (string | number)[] = [];

  // Hide private flocks from search unless user is a member or specifically filtering public/private
  if (req.user) {
    where.push(`(f.visibility = 'public' OR EXISTS (SELECT 1 FROM flock_members fm WHERE fm.flock_id = f.id AND fm.user_id = ? AND fm.status = 'joined'))`);
    params.push(req.user.id);
  } else {
    where.push(`f.visibility = 'public'`);
  }

  if (typeof q === 'string' && q.trim()) {
    const term = `%${q.trim().toLowerCase()}%`;
    where.push(`(LOWER(f.name) LIKE ? OR LOWER(f.destination) LIKE ? OR LOWER(f.description) LIKE ? OR LOWER(f.travel_category) LIKE ?)`);
    params.push(term, term, term, term);
  }
  if (typeof destination === 'string' && destination.trim()) {
    where.push(`LOWER(f.destination) LIKE ?`);
    params.push(`%${destination.trim().toLowerCase()}%`);
  }
  if (typeof starting_location === 'string' && starting_location.trim()) {
    where.push(`LOWER(f.starting_location) LIKE ?`);
    params.push(`%${starting_location.trim().toLowerCase()}%`);
  }
  if (typeof departure_after === 'string' && departure_after.trim()) {
    where.push(`f.departure_date >= ?`);
    params.push(departure_after.trim());
  }
  if (typeof return_before === 'string' && return_before.trim()) {
    where.push(`f.return_date <= ?`);
    params.push(return_before.trim());
  }
  if (budget_min !== undefined && budget_min !== '' && !Number.isNaN(Number(budget_min))) {
    where.push(`f.estimated_budget >= ?`);
    params.push(Number(budget_min));
  }
  if (budget_max !== undefined && budget_max !== '' && !Number.isNaN(Number(budget_max))) {
    where.push(`f.estimated_budget <= ?`);
    params.push(Number(budget_max));
  }
  if (typeof travel_category === 'string' && travel_category.trim() && travel_category !== 'all') {
    where.push(`f.travel_category = ?`);
    params.push(travel_category.trim());
  }
  if (typeof gender_preference === 'string' && gender_preference.trim() && gender_preference !== 'all') {
    where.push(`f.gender_preference = ?`);
    params.push(gender_preference.trim());
  }
  if (typeof travel_style === 'string' && travel_style.trim() && travel_style !== 'all') {
    where.push(`f.travel_style = ?`);
    params.push(travel_style.trim());
  }
  if (typeof visibility === 'string' && (visibility === 'public' || visibility === 'private')) {
    where.push(`f.visibility = ?`);
    params.push(visibility);
  }

  let orderBy = 'f.is_featured DESC, f.trending_score DESC, f.departure_date ASC';
  if (section === 'new') orderBy = 'f.created_at DESC';
  else if (section === 'upcoming') orderBy = 'f.departure_date ASC';
  else if (section === 'trending') orderBy = 'f.trending_score DESC';

  const rows = queryAll<Record<string, unknown>>(
    `SELECT f.*, u.full_name AS org_name, u.avatar_url AS org_avatar, u.is_verified AS org_verified,
            u.preferred_travel_style AS org_style, u.travel_interests AS org_interests,
            u.home_city AS org_city, u.show_home_city AS org_show_city
     FROM flocks f
     JOIN users u ON u.id = f.organizer_id
     WHERE ${where.join(' AND ')}
     ORDER BY ${orderBy}`,
    params,
  );

  const viewerLat = lat !== undefined && !Number.isNaN(Number(lat)) ? Number(lat) : undefined;
  const viewerLng = lng !== undefined && !Number.isNaN(Number(lng)) ? Number(lng) : undefined;

  let results = rows.map((r) => buildFlockSummary(r, req.user, viewerLat, viewerLng));

  if (min_seats !== undefined && min_seats !== '' && !Number.isNaN(Number(min_seats))) {
    const seats = Number(min_seats);
    results = results.filter((f) => f.remaining_seats >= seats);
  }

  if (section === 'featured') results = results.filter((f) => f.is_featured);
  else if (section === 'looking') results = results.filter((f) => f.status === 'open' && f.remaining_seats > 0);
  else if (section === 'recommended' && req.user) {
    results = [...results].sort((a, b) => (b.compatibility_score || 0) - (a.compatibility_score || 0));
  } else if (section === 'nearby' && viewerLat !== undefined && viewerLng !== undefined) {
    results = results
      .filter((f) => f.distance_km !== null && f.distance_km !== undefined)
      .sort((a, b) => (a.distance_km ?? 99999) - (b.distance_km ?? 99999));
  }

  res.json({ flocks: results });
});

// My Flocks (joined, organizing, pending, drafts)
router.get('/my-flocks', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const joinedRows = queryAll<Record<string, unknown>>(
    `SELECT f.*, u.full_name AS org_name, u.avatar_url AS org_avatar, u.is_verified AS org_verified,
            u.preferred_travel_style AS org_style, u.travel_interests AS org_interests,
            u.home_city AS org_city, u.show_home_city AS org_show_city
     FROM flocks f
     JOIN users u ON u.id = f.organizer_id
     JOIN flock_members fm ON fm.flock_id = f.id
     WHERE fm.user_id = ? AND fm.status = 'joined' AND f.status != 'draft'
     ORDER BY f.departure_date ASC`,
    [userId],
  );

  const draftRows = queryAll<Record<string, unknown>>(
    `SELECT f.*, u.full_name AS org_name, u.avatar_url AS org_avatar, u.is_verified AS org_verified,
            u.preferred_travel_style AS org_style, u.travel_interests AS org_interests,
            u.home_city AS org_city, u.show_home_city AS org_show_city
     FROM flocks f
     JOIN users u ON u.id = f.organizer_id
     WHERE f.organizer_id = ? AND f.status = 'draft'
     ORDER BY f.updated_at DESC`,
    [userId],
  );

  const pendingRows = queryAll<Record<string, unknown>>(
    `SELECT f.*, u.full_name AS org_name, u.avatar_url AS org_avatar, u.is_verified AS org_verified,
            u.preferred_travel_style AS org_style, u.travel_interests AS org_interests,
            u.home_city AS org_city, u.show_home_city AS org_show_city
     FROM flocks f
     JOIN users u ON u.id = f.organizer_id
     JOIN flock_join_requests jr ON jr.flock_id = f.id
     WHERE jr.user_id = ? AND jr.status = 'pending'
     ORDER BY jr.created_at DESC`,
    [userId],
  );

  const joined = joinedRows.map((r) => buildFlockSummary(r, req.user));
  res.json({
    organizing: joined.filter((f) => f.organizer_id === userId),
    joined: joined.filter((f) => f.organizer_id !== userId && f.status !== 'completed'),
    completed: joined.filter((f) => f.status === 'completed'),
    drafts: draftRows.map((r) => buildFlockSummary(r, req.user)),
    pending: pendingRows.map((r) => buildFlockSummary(r, req.user)),
  });
});

// Leaderboard of active & helpful organizers
router.get('/leaderboard', (_req, res) => {
  const rows = queryAll<Record<string, unknown>>(
    `SELECT u.id, u.full_name, u.avatar_url, u.is_verified, u.home_city, u.show_home_city, u.preferred_travel_style,
            COUNT(DISTINCT f.id) AS flocks_organized,
            COUNT(DISTINCT CASE WHEN f.status = 'completed' THEN f.id END) AS completed_trips,
            COALESCE(ROUND(AVG(rev.rating), 1), 0) AS avg_rating,
            COUNT(DISTINCT rev.id) AS review_count
     FROM users u
     JOIN flocks f ON f.organizer_id = u.id AND f.status != 'draft'
     LEFT JOIN flock_reviews rev ON rev.flock_id = f.id
     GROUP BY u.id
     ORDER BY completed_trips DESC, avg_rating DESC, flocks_organized DESC
     LIMIT 12`,
  );

  res.json({
    organizers: rows.map((r) => ({
      id: r.id,
      full_name: r.full_name,
      avatar_url: r.avatar_url,
      is_verified: Boolean(r.is_verified),
      home_city: r.show_home_city ? r.home_city : null,
      preferred_travel_style: r.preferred_travel_style,
      flocks_organized: Number(r.flocks_organized),
      completed_trips: Number(r.completed_trips),
      avg_rating: Number(r.avg_rating),
      review_count: Number(r.review_count),
    })),
  });
});

// Travel Companion Discovery
router.get('/companions', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const rows = queryAll<Record<string, unknown>>(
    `SELECT * FROM users WHERE id != ? ORDER BY is_verified DESC, created_at ASC LIMIT 30`,
    [userId],
  );
  const companions = rows
    .map((r) => {
      const interests: string[] = JSON.parse(String(r.travel_interests || '[]'));
      const score = calculateCompatibilityScore(req.user!, {
        travel_interests: interests,
        preferred_travel_style: String(r.preferred_travel_style || ''),
        starting_location: String(r.home_city || ''),
      });
      return {
        id: r.id,
        full_name: r.full_name,
        avatar_url: r.avatar_url,
        intro: r.intro,
        home_city: r.show_home_city ? r.home_city : null,
        travel_interests: interests,
        preferred_travel_style: r.preferred_travel_style,
        previous_trips: r.show_previous_trips ? JSON.parse(String(r.previous_trips || '[]')) : [],
        is_verified: Boolean(r.is_verified),
        compatibility_score: score,
      };
    })
    .sort((a, b) => b.compatibility_score - a.compatibility_score);

  res.json({ companions });
});

// Create Flock or Save Draft
router.post('/flocks', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = flockPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed', issues: parsed.error.issues });
    return;
  }
  const d = parsed.data;
  const id = generateId('flk');
  const slugBase = d.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const slug = `${slugBase}-${id.slice(-6)}`;
  const now = new Date().toISOString();

  runTransaction(() => {
    execute(
      `INSERT INTO flocks (
        id, slug, organizer_id, name, description, cover_image_url, travel_category,
        destination, destination_lat, destination_lng, starting_location,
        departure_date, return_date, estimated_budget, budget_breakdown,
        transport_preference, accommodation_preference, itinerary,
        min_members, max_members, visibility, join_mode, gender_preference,
        travel_style, member_requirements, community_guidelines, emergency_info,
        status, is_featured, trending_score, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 10, ?, ?)`,
      [
        id,
        slug,
        req.user!.id,
        sanitizePlainText(d.name),
        sanitizePlainText(d.description),
        d.cover_image_url.trim(),
        d.travel_category,
        sanitizePlainText(d.destination),
        d.destination_lat ?? null,
        d.destination_lng ?? null,
        sanitizePlainText(d.starting_location),
        d.departure_date,
        d.return_date,
        d.estimated_budget,
        JSON.stringify(d.budget_breakdown),
        sanitizePlainText(d.transport_preference),
        sanitizePlainText(d.accommodation_preference),
        JSON.stringify(d.itinerary),
        d.min_members,
        d.max_members,
        d.visibility,
        d.join_mode,
        d.gender_preference,
        d.travel_style,
        sanitizePlainText(d.member_requirements),
        sanitizePlainText(d.community_guidelines),
        sanitizePlainText(d.emergency_info),
        d.status,
        now,
        now,
      ],
    );

    execute(
      `INSERT INTO flock_members (id, flock_id, user_id, role, status, joined_at, updated_at)
       VALUES (?, ?, ?, 'owner', 'joined', ?, ?)`,
      [generateId('mem'), id, req.user!.id, now, now],
    );
  });

  const created = queryOne<Record<string, unknown>>(
    `SELECT f.*, u.full_name AS org_name, u.avatar_url AS org_avatar, u.is_verified AS org_verified,
            u.preferred_travel_style AS org_style, u.travel_interests AS org_interests,
            u.home_city AS org_city, u.show_home_city AS org_show_city
     FROM flocks f JOIN users u ON u.id = f.organizer_id WHERE f.id = ?`,
    [id],
  )!;

  res.status(201).json({ flock: buildFlockSummary(created, req.user) });
});

// Update / Publish Draft Flock
router.patch('/flocks/:flockId', requireAuth, requireFlockRole(['owner', 'admin']), (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const parsed = flockPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Validation failed' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();

  execute(
    `UPDATE flocks SET
      name = ?, description = ?, cover_image_url = ?, travel_category = ?,
      destination = ?, destination_lat = ?, destination_lng = ?, starting_location = ?,
      departure_date = ?, return_date = ?, estimated_budget = ?, budget_breakdown = ?,
      transport_preference = ?, accommodation_preference = ?, itinerary = ?,
      min_members = ?, max_members = ?, visibility = ?, join_mode = ?,
      gender_preference = ?, travel_style = ?, member_requirements = ?,
      community_guidelines = ?, emergency_info = ?, status = ?, updated_at = ?
     WHERE id = ?`,
    [
      sanitizePlainText(d.name),
      sanitizePlainText(d.description),
      d.cover_image_url.trim(),
      d.travel_category,
      sanitizePlainText(d.destination),
      d.destination_lat ?? null,
      d.destination_lng ?? null,
      sanitizePlainText(d.starting_location),
      d.departure_date,
      d.return_date,
      d.estimated_budget,
      JSON.stringify(d.budget_breakdown),
      sanitizePlainText(d.transport_preference),
      sanitizePlainText(d.accommodation_preference),
      JSON.stringify(d.itinerary),
      d.min_members,
      d.max_members,
      d.visibility,
      d.join_mode,
      d.gender_preference,
      d.travel_style,
      sanitizePlainText(d.member_requirements),
      sanitizePlainText(d.community_guidelines),
      sanitizePlainText(d.emergency_info),
      d.status,
      now,
      flockId,
    ],
  );

  const updated = queryOne<Record<string, unknown>>(
    `SELECT f.*, u.full_name AS org_name, u.avatar_url AS org_avatar, u.is_verified AS org_verified,
            u.preferred_travel_style AS org_style, u.travel_interests AS org_interests,
            u.home_city AS org_city, u.show_home_city AS org_show_city
     FROM flocks f JOIN users u ON u.id = f.organizer_id WHERE f.id = ?`,
    [flockId],
  )!;

  res.json({ flock: buildFlockSummary(updated, req.user) });
});

// Get Single Flock Detail (enforces private Flock authorization!)
router.get('/flocks/:flockId', optionalAuth, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const row = queryOne<Record<string, unknown>>(
    `SELECT f.*, u.full_name AS org_name, u.avatar_url AS org_avatar, u.is_verified AS org_verified,
            u.preferred_travel_style AS org_style, u.travel_interests AS org_interests,
            u.home_city AS org_city, u.show_home_city AS org_show_city
     FROM flocks f JOIN users u ON u.id = f.organizer_id
     WHERE f.id = ? OR f.slug = ?`,
    [flockId, flockId],
  );
  if (!row) {
    res.status(404).json({ error: 'Flock not found' });
    return;
  }

  const realId = String(row.id);
  const viewerRole = req.user ? getActiveFlockRole(realId, req.user.id) : null;

  if (row.status === 'draft' && row.organizer_id !== req.user?.id) {
    res.status(404).json({ error: 'Flock not found' });
    return;
  }

  const summary = buildFlockSummary(row, req.user);

  // For private Flocks, non-members only see limited public preview card unless invited/member
  if (row.visibility === 'private' && !viewerRole) {
    res.json({
      flock: {
        ...summary,
        itinerary: [],
        budget_breakdown: [],
        emergency_info: '',
      },
      members: [],
      reviews: [],
      is_restricted_preview: true,
    });
    return;
  }

  const memberRows = queryAll<Record<string, unknown>>(
    `SELECT fm.id, fm.role, fm.joined_at, u.id AS user_id, u.full_name, u.avatar_url,
            u.intro, u.preferred_travel_style, u.is_verified
     FROM flock_members fm
     JOIN users u ON u.id = fm.user_id
     WHERE fm.flock_id = ? AND fm.status = 'joined'
     ORDER BY CASE fm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, fm.joined_at ASC`,
    [realId],
  );

  const reviewRows = queryAll<Record<string, unknown>>(
    `SELECT r.*, u.full_name, u.avatar_url, u.is_verified
     FROM flock_reviews r
     JOIN users u ON u.id = r.reviewer_id
     WHERE r.flock_id = ?
     ORDER BY r.created_at DESC`,
    [realId],
  );

  res.json({
    flock: summary,
    members: memberRows.map((m) => ({
      id: m.id,
      user_id: m.user_id,
      role: m.role,
      joined_at: m.joined_at,
      full_name: m.full_name,
      avatar_url: m.avatar_url,
      intro: m.intro,
      preferred_travel_style: m.preferred_travel_style,
      is_verified: Boolean(m.is_verified),
    })),
    reviews: reviewRows.map((rv) => ({
      id: rv.id,
      flock_id: rv.flock_id,
      reviewer_id: rv.reviewer_id,
      rating: Number(rv.rating),
      comment: rv.comment,
      highlights: JSON.parse(String(rv.highlights || '[]')),
      created_at: rv.created_at,
      reviewer: {
        id: rv.reviewer_id,
        full_name: rv.full_name,
        avatar_url: rv.avatar_url,
        is_verified: Boolean(rv.is_verified),
      },
    })),
    is_restricted_preview: false,
  });
});

// Mark Trip Completed (Owner/Admin)
router.post('/flocks/:flockId/complete', requireAuth, requireFlockRole(['owner', 'admin']), (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const flock = queryOne<Record<string, unknown>>('SELECT * FROM flocks WHERE id = ?', [flockId]);
  if (!flock) {
    res.status(404).json({ error: 'Flock not found' });
    return;
  }
  execute(`UPDATE flocks SET status = 'completed', updated_at = ? WHERE id = ?`, [new Date().toISOString(), flockId]);
  notifyFlockMembers(flockId, req.user!.id, {
    type: 'flock_update',
    title: `${flock.name} marked as completed!`,
    body: 'Share your post-trip review and photos with your Flock.',
    action_url: `/flocks/${flockId}`,
  });
  res.json({ status: 'completed' });
});

// Post-Trip Reviews
router.post('/flocks/:flockId/reviews', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const flock = queryOne<{ status: string }>('SELECT status FROM flocks WHERE id = ?', [flockId]);
  if (!flock || flock.status !== 'completed') {
    res.status(400).json({ error: 'Post-trip reviews can be submitted after the trip is marked completed.' });
    return;
  }
  const parsed = createReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review' });
    return;
  }

  const now = new Date().toISOString();
  const existing = queryOne<{ id: string }>(
    'SELECT id FROM flock_reviews WHERE flock_id = ? AND reviewer_id = ?',
    [flockId, req.user!.id],
  );
  if (existing) {
    execute(
      `UPDATE flock_reviews SET rating = ?, comment = ?, highlights = ?, updated_at = ? WHERE id = ?`,
      [parsed.data.rating, sanitizePlainText(parsed.data.comment), JSON.stringify(parsed.data.highlights), now, existing.id],
    );
  } else {
    execute(
      `INSERT INTO flock_reviews (id, flock_id, reviewer_id, rating, comment, highlights, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        generateId('rev'),
        flockId,
        req.user!.id,
        parsed.data.rating,
        sanitizePlainText(parsed.data.comment),
        JSON.stringify(parsed.data.highlights),
        now,
        now,
      ],
    );
  }
  res.status(201).json({ ok: true });
});

// Consent-based Live Location Sharing during trips
router.get('/flocks/:flockId/location-shares', requireAuth, requireFlockMember, (req, res) => {
  const now = new Date().toISOString();
  const rows = queryAll<Record<string, unknown>>(
    `SELECT ls.*, u.full_name, u.avatar_url
     FROM flock_location_shares ls
     JOIN users u ON u.id = ls.user_id
     WHERE ls.flock_id = ? AND ls.expires_at > ?`,
    [String(req.params.flockId), now],
  );
  res.json({ shares: rows });
});

router.post('/flocks/:flockId/location-shares', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const { lat, lng, label, duration_minutes, consent_confirmed } = req.body || {};
  if (!consent_confirmed) {
    res.status(400).json({ error: 'Explicit location sharing consent is required.' });
    return;
  }
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    return;
  }
  const mins = Math.min(480, Math.max(15, Number(duration_minutes || 60)));
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + mins * 60 * 1000).toISOString();
  const existing = queryOne<{ id: string }>(
    'SELECT id FROM flock_location_shares WHERE flock_id = ? AND user_id = ?',
    [flockId, req.user!.id],
  );
  if (existing) {
    execute(
      `UPDATE flock_location_shares SET lat = ?, lng = ?, label = ?, expires_at = ?, updated_at = ? WHERE id = ?`,
      [lat, lng, sanitizePlainText(String(label || 'Live trip check-in')), expiresAt, now, existing.id],
    );
  } else {
    execute(
      `INSERT INTO flock_location_shares (id, flock_id, user_id, lat, lng, label, expires_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [generateId('loc'), flockId, req.user!.id, lat, lng, sanitizePlainText(String(label || 'Live trip check-in')), expiresAt, now],
    );
  }
  res.json({ ok: true, expires_at: expiresAt });
});

router.delete('/flocks/:flockId/location-shares', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  execute('DELETE FROM flock_location_shares WHERE flock_id = ? AND user_id = ?', [String(req.params.flockId), req.user!.id]);
  res.json({ ok: true });
});

// Safety: Report & Block
router.post('/reports', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = createReportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid report payload' });
    return;
  }
  const now = new Date().toISOString();
  const id = generateId('rep');
  execute(
    `INSERT INTO flock_reports (id, reporter_id, target_type, target_id, flock_id, reason, details, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
    [
      id,
      req.user!.id,
      parsed.data.target_type,
      parsed.data.target_id,
      typeof req.body?.flock_id === 'string' ? req.body.flock_id : null,
      sanitizePlainText(parsed.data.reason),
      sanitizePlainText(parsed.data.details),
      now,
      now,
    ],
  );
  res.status(201).json({ report_id: id, message: 'Report submitted for safety review.' });
});

router.post('/blocks/:targetUserId', requireAuth, (req: AuthenticatedRequest, res) => {
  const targetUserId = String(req.params.targetUserId);
  if (targetUserId === req.user!.id) {
    res.status(400).json({ error: 'Cannot block yourself.' });
    return;
  }
  const existing = queryOne('SELECT id FROM flock_blocks WHERE blocker_id = ? AND blocked_user_id = ?', [
    req.user!.id,
    targetUserId,
  ]);
  if (!existing) {
    execute('INSERT INTO flock_blocks (id, blocker_id, blocked_user_id, created_at) VALUES (?, ?, ?, ?)', [
      generateId('blk'),
      req.user!.id,
      targetUserId,
      new Date().toISOString(),
    ]);
  }
  res.json({ blocked: true });
});

export default router;
