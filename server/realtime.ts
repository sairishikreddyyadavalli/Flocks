import type { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { getActiveFlockRole, loadUserByToken } from './auth';

interface ClientSocket extends WebSocket {
  userId?: string;
  subscribedFlocks?: Set<string>;
}

const flockRooms = new Map<string, Set<ClientSocket>>();
const userSockets = new Map<string, Set<ClientSocket>>();

export function setupRealtimeServer(httpServer: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: ClientSocket, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const tokenFromQuery = url.searchParams.get('token');
    const cookieHeader = req.headers.cookie || '';
    const cookieMatch = cookieHeader.match(/xplorwing_flock_token=([^;]+)/);
    const token = tokenFromQuery || (cookieMatch ? decodeURIComponent(cookieMatch[1]) : null);

    const user = loadUserByToken(token);
    if (!user) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    ws.userId = user.id;
    ws.subscribedFlocks = new Set();

    if (!userSockets.has(user.id)) {
      userSockets.set(user.id, new Set());
    }
    userSockets.get(user.id)!.add(ws);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'subscribe_flock' && typeof msg.flockId === 'string') {
          const role = getActiveFlockRole(msg.flockId, user.id);
          if (!role) {
            ws.send(JSON.stringify({ type: 'error', error: 'Forbidden: Not an active member of this Flock' }));
            return;
          }
          if (!flockRooms.has(msg.flockId)) {
            flockRooms.set(msg.flockId, new Set());
          }
          flockRooms.get(msg.flockId)!.add(ws);
          ws.subscribedFlocks!.add(msg.flockId);
          ws.send(JSON.stringify({ type: 'subscribed', flockId: msg.flockId }));
        } else if (msg.type === 'unsubscribe_flock' && typeof msg.flockId === 'string') {
          flockRooms.get(msg.flockId)?.delete(ws);
          ws.subscribedFlocks?.delete(msg.flockId);
        }
      } catch {
        // Ignore malformed payloads
      }
    });

    ws.on('close', () => {
      if (ws.userId) {
        userSockets.get(ws.userId)?.delete(ws);
      }
      ws.subscribedFlocks?.forEach((fid) => {
        flockRooms.get(fid)?.delete(ws);
      });
    });
  });

  return wss;
}

export function broadcastToFlockRoom(flockId: string, event: Record<string, unknown>): void {
  const clients = flockRooms.get(flockId);
  if (!clients) return;
  const payload = JSON.stringify(event);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

export function pushNotificationToUser(userId: string, notification: unknown): void {
  const clients = userSockets.get(userId);
  if (!clients) return;
  const payload = JSON.stringify({ type: 'notification', notification });
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}
