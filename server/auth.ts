import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { queryOne } from './db';
import type { FlockRole, UserProfile } from '../shared/types';

const JWT_SECRET = process.env.JWT_SECRET || 'xplorwing-flocks-dev-secret-change-in-prod';
export const AUTH_COOKIE_NAME = 'xplorwing_flock_token';

export interface AuthTokenPayload {
  userId: string;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
}

export function generateId(prefix = ''): string {
  const rand = crypto.randomUUID();
  return prefix ? `${prefix}_${rand}` : rand;
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export function signToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): AuthTokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
  } catch {
    return null;
  }
}

export function sanitizePlainText(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim();
}

export function mapUserRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    email: String(row.email),
    full_name: String(row.full_name),
    avatar_url: String(row.avatar_url || ''),
    intro: String(row.intro || ''),
    home_city: String(row.home_city || ''),
    travel_interests: JSON.parse(String(row.travel_interests || '[]')),
    preferred_travel_style: String(row.preferred_travel_style || 'Slow & Immersive'),
    previous_trips: JSON.parse(String(row.previous_trips || '[]')),
    is_verified: Boolean(row.is_verified),
    wing_pass_status: (row.wing_pass_status as UserProfile['wing_pass_status']) || 'none',
    show_home_city: Boolean(row.show_home_city),
    show_previous_trips: Boolean(row.show_previous_trips),
    email_notifications: Boolean(row.email_notifications),
    emergency_contact_name: String(row.emergency_contact_name || ''),
    emergency_contact_phone: String(row.emergency_contact_phone || ''),
    created_at: String(row.created_at),
  };
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (cookieToken && typeof cookieToken === 'string') {
    return cookieToken;
  }
  return null;
}

export function loadUserByToken(token: string | null): UserProfile | null {
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const row = queryOne('SELECT * FROM users WHERE id = ?', [payload.userId]);
  if (!row) return null;
  return mapUserRow(row);
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  const user = loadUserByToken(token);
  if (user) {
    req.user = user;
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractTokenFromRequest(req);
  const user = loadUserByToken(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}

export function getActiveFlockRole(flockId: string, userId: string): FlockRole | null {
  const row = queryOne<{ role: FlockRole }>(
    `SELECT role FROM flock_members WHERE flock_id = ? AND user_id = ? AND status = 'joined'`,
    [flockId, userId],
  );
  return row ? row.role : null;
}

export function requireFlockMember(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const flockId = String(req.params.flockId);
  const role = getActiveFlockRole(flockId, req.user.id);
  if (!role) {
    res.status(403).json({ error: 'Only active Flock members can access this resource.' });
    return;
  }
  next();
}

export function requireFlockRole(allowedRoles: FlockRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const flockId = String(req.params.flockId);
    const role = getActiveFlockRole(flockId, req.user.id);
    if (!role || !allowedRoles.includes(role)) {
      res.status(403).json({ error: `Insufficient permissions. Required role: ${allowedRoles.join(' or ')}.` });
      return;
    }
    next();
  };
}
