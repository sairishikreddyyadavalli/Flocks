import { execute, queryAll } from '../db';
import { generateId } from '../auth';
import type { FlockBalance, FlockNotification, UserProfile } from '../../shared/types';

export function calculateCompatibilityScore(
  user: Pick<UserProfile, 'travel_interests' | 'preferred_travel_style' | 'home_city'>,
  target: {
    travel_interests?: string[];
    travel_style?: string;
    preferred_travel_style?: string;
    starting_location?: string;
    travel_category?: string;
  },
): number {
  let score = 42; // Baseline for active travelers

  const targetStyle = target.travel_style || target.preferred_travel_style || '';
  if (user.preferred_travel_style && targetStyle && user.preferred_travel_style.toLowerCase() === targetStyle.toLowerCase()) {
    score += 24;
  }

  const userInterests = new Set(user.travel_interests.map((i) => i.toLowerCase()));
  const targetInterests = (target.travel_interests || []).map((i) => i.toLowerCase());

  if (target.travel_category) {
    const catWords = target.travel_category.toLowerCase().split(/[\s&,/]+/).filter(Boolean);
    for (const w of catWords) {
      if (Array.from(userInterests).some((ui) => ui.includes(w) || w.includes(ui))) {
        score += 14;
        break;
      }
    }
  }

  let overlap = 0;
  for (const ti of targetInterests) {
    if (userInterests.has(ti)) overlap += 1;
  }
  score += Math.min(overlap * 10, 26);

  if (
    user.home_city &&
    target.starting_location &&
    target.starting_location.toLowerCase().includes(user.home_city.toLowerCase())
  ) {
    score += 12;
  }

  return Math.min(99, Math.max(35, score));
}

export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function createNotification(input: {
  user_id: string;
  flock_id?: string | null;
  type: FlockNotification['type'];
  title: string;
  body: string;
  action_url?: string | null;
}): FlockNotification {
  const id = generateId('notif');
  const now = new Date().toISOString();
  execute(
    `INSERT INTO flock_notifications (id, user_id, flock_id, type, title, body, action_url, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [id, input.user_id, input.flock_id ?? null, input.type, input.title, input.body, input.action_url ?? null, now],
  );
  return {
    id,
    user_id: input.user_id,
    flock_id: input.flock_id ?? null,
    type: input.type,
    title: input.title,
    body: input.body,
    action_url: input.action_url ?? null,
    is_read: false,
    created_at: now,
  };
}

export function notifyFlockMembers(
  flockId: string,
  excludeUserId: string,
  input: Omit<Parameters<typeof createNotification>[0], 'user_id' | 'flock_id'>,
): FlockNotification[] {
  const members = queryAll<{ user_id: string }>(
    `SELECT user_id FROM flock_members WHERE flock_id = ? AND status = 'joined' AND user_id != ?`,
    [flockId, excludeUserId],
  );
  return members.map((m) =>
    createNotification({
      ...input,
      user_id: m.user_id,
      flock_id: flockId,
    }),
  );
}

export function computeFlockBalances(flockId: string): FlockBalance[] {
  const members = queryAll<{ user_id: string; full_name: string; avatar_url: string }>(
    `SELECT fm.user_id, u.full_name, u.avatar_url
     FROM flock_members fm
     JOIN users u ON u.id = fm.user_id
     WHERE fm.flock_id = ? AND fm.status = 'joined'`,
    [flockId],
  );

  const paidRows = queryAll<{ paid_by_user_id: string; total_paid: number }>(
    `SELECT paid_by_user_id, SUM(amount) AS total_paid
     FROM flock_expenses
     WHERE flock_id = ?
     GROUP BY paid_by_user_id`,
    [flockId],
  );
  const paidMap = new Map(paidRows.map((r) => [r.paid_by_user_id, Number(r.total_paid || 0)]));

  const owedRows = queryAll<{ user_id: string; total_owed: number }>(
    `SELECT s.user_id, SUM(s.share_amount) AS total_owed
     FROM flock_expense_splits s
     JOIN flock_expenses e ON e.id = s.expense_id
     WHERE e.flock_id = ? AND s.is_settled = 0
     GROUP BY s.user_id`,
    [flockId],
  );
  const owedMap = new Map(owedRows.map((r) => [r.user_id, Number(r.total_owed || 0)]));

  const allOwedRows = queryAll<{ user_id: string; total_share: number }>(
    `SELECT s.user_id, SUM(s.share_amount) AS total_share
     FROM flock_expense_splits s
     JOIN flock_expenses e ON e.id = s.expense_id
     WHERE e.flock_id = ?
     GROUP BY s.user_id`,
    [flockId],
  );
  const allShareMap = new Map(allOwedRows.map((r) => [r.user_id, Number(r.total_share || 0)]));

  return members.map((m) => {
    const totalPaid = Number((paidMap.get(m.user_id) || 0).toFixed(2));
    const totalShare = Number((allShareMap.get(m.user_id) || 0).toFixed(2));
    const unsettledOwed = Number((owedMap.get(m.user_id) || 0).toFixed(2));
    return {
      user_id: m.user_id,
      full_name: m.full_name,
      avatar_url: m.avatar_url,
      total_paid: totalPaid,
      total_owed: unsettledOwed,
      net_balance: Number((totalPaid - totalShare).toFixed(2)),
    };
  });
}
