import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Mail } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockNotification } from '@shared/types';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui';

export function NotificationsPage() {
  const { user, refreshUser, refreshUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState<FlockNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ notifications: FlockNotification[] }>('/notifications');
      setNotifications(res.notifications);
      await refreshUnreadCount();
    } catch (err: any) {
      setError(err.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadNotifications();
  }, [user?.id]);

  const markRead = async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'POST' });
    await loadNotifications();
  };

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'POST' });
    await loadNotifications();
  };

  const toggleEmailAlerts = async () => {
    if (!user) return;
    await apiFetch('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ email_notifications: !user.email_notifications }),
    });
    await refreshUser();
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground mb-4">Sign in to view your Flock notifications.</p>
        <Link to="/auth" className="px-5 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Flock Notifications</h1>
          <p className="text-xs text-muted-foreground mt-1">Join approvals, invites, messages, posts, and event updates.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleEmailAlerts}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold ${
              user.email_notifications ? 'border-[#005445] bg-[#E5F76D]/25' : 'border-border'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Email Alerts: {user.email_notifications ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent text-accent-foreground text-xs font-bold"
          >
            <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
          </button>
        </div>
      </div>

      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={loadNotifications} />}
      {!loading && !error && notifications.length === 0 && (
        <EmptyState title="All caught up!" description="You have no notifications yet." />
      )}

      {!loading && !error && notifications.length > 0 && (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 flex items-start justify-between gap-4 transition ${
                n.is_read ? 'border-border bg-card' : 'border-[#005445] bg-[#E5F76D]/15 dark:border-[#E5F76D]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-accent dark:text-primary shrink-0 mt-0.5">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold">{n.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{n.body}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.action_url && (
                  <Link
                    to={n.action_url}
                    onClick={() => !n.is_read && markRead(n.id)}
                    className="px-3 py-1.5 rounded-lg bg-secondary text-xs font-bold hover:opacity-90"
                  >
                    Open
                  </Link>
                )}
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="text-xs font-semibold text-accent dark:text-primary hover:underline"
                  >
                    Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
