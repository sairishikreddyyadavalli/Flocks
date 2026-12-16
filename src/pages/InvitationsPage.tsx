import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, KeyRound, Mail, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockInvitation } from '@shared/types';
import { EmptyState, ErrorState, LoadingState, formatDateRange } from '@/components/ui';

export function InvitationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [invitations, setInvitations] = useState<FlockInvitation[]>([]);
  const [tokenInput, setTokenInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadInvitations = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ invitations: FlockInvitation[] }>('/invitations');
      setInvitations(res.invitations);
    } catch (err: any) {
      setError(err.message || 'Failed to load invitations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadInvitations();
  }, [user?.id]);

  const respond = async (tokenOrId: string, action: 'accept' | 'decline') => {
    setMsg('');
    try {
      const res = await apiFetch<{ status: string; flock_id?: string }>(`/invitations/${tokenOrId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      if (action === 'accept' && res.flock_id) {
        navigate(`/flocks/${res.flock_id}`);
        return;
      }
      setMsg('Invitation declined.');
      await loadInvitations();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground mb-4">Sign in to view your Flock invitations or redeem an invite token.</p>
        <Link to="/auth" className="px-5 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Flock Invitations</h1>
        <p className="text-xs text-muted-foreground mt-1">Accept invitations to join public or private Flocks, or redeem an invite token.</p>
      </div>

      {/* Redeem token */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (tokenInput.trim()) respond(tokenInput.trim(), 'accept');
        }}
        className="rounded-2xl border border-border bg-card p-5 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <KeyRound className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Paste invite token (e.g., ladakh-vip-2027)"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-input bg-background text-xs"
          />
        </div>
        <button type="submit" className="px-5 py-2 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-extrabold">
          Join with Token
        </button>
      </form>

      {msg && <div className="rounded-xl bg-secondary p-3 text-xs font-semibold">{msg}</div>}
      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={loadInvitations} />}

      {!loading && !error && invitations.length === 0 && (
        <EmptyState title="No invitations yet" description="When organizers invite you to private or curated Flocks, they appear here." />
      )}

      {!loading && !error && invitations.length > 0 && (
        <div className="space-y-4">
          {invitations.map((inv) => (
            <div key={inv.id} className="rounded-2xl border border-border bg-card p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={inv.flock?.cover_image_url}
                  alt={inv.flock?.name}
                  className="h-16 w-24 rounded-xl object-cover bg-secondary"
                />
                <div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-0.5">
                    <Mail className="h-3.5 w-3.5" />
                    <span>Invited by <strong>{inv.inviter?.full_name}</strong></span>
                  </div>
                  <h3 className="font-display font-bold text-base">{inv.flock?.name}</h3>
                  {inv.flock && (
                    <p className="text-xs text-muted-foreground">
                      {inv.flock.destination} · {formatDateRange(inv.flock.departure_date, inv.flock.return_date)}
                    </p>
                  )}
                </div>
              </div>

              {inv.status === 'pending' ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => respond(inv.id, 'accept')}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold"
                  >
                    <Check className="h-3.5 w-3.5" /> Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => respond(inv.id, 'decline')}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-border text-xs font-semibold"
                  >
                    <X className="h-3.5 w-3.5" /> Decline
                  </button>
                </div>
              ) : (
                <span className="px-3 py-1 rounded-full bg-secondary text-xs font-bold uppercase">{inv.status}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
