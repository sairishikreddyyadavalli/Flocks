import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Ban, Check, Copy, Link2, Shield, ShieldCheck, Sparkles, UserMinus, UserPlus, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockInvitation, FlockJoinRequest, FlockMemberRecord, FlockRole, FlockSummary } from '@shared/types';
import { FlockSubNav } from '@/components/FlockSubNav';
import { ErrorState, LoadingState } from '@/components/ui';

export function FlockMembersPage() {
  const { flockId } = useParams<{ flockId: string }>();
  const { user } = useAuth();

  const [flock, setFlock] = useState<FlockSummary | null>(null);
  const [members, setMembers] = useState<FlockMemberRecord[]>([]);
  const [requests, setRequests] = useState<FlockJoinRequest[]>([]);
  const [invitations, setInvitations] = useState<FlockInvitation[]>([]);
  const [viewerRole, setViewerRole] = useState<FlockRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [createdToken, setCreatedToken] = useState('');

  const loadData = async () => {
    if (!flockId) return;
    setLoading(true);
    setError('');
    try {
      const [detail, memRes] = await Promise.all([
        apiFetch<{ flock: FlockSummary }>(`/flocks/${flockId}`),
        apiFetch<{
          members: FlockMemberRecord[];
          join_requests: FlockJoinRequest[];
          invitations: FlockInvitation[];
          viewer_role: FlockRole | null;
        }>(`/flocks/${flockId}/members`),
      ]);
      setFlock(detail.flock);
      setMembers(memRes.members);
      setRequests(memRes.join_requests);
      setInvitations(memRes.invitations);
      setViewerRole(memRes.viewer_role);
    } catch (err: any) {
      setError(err.message || 'Could not load Flock members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [flockId, user?.id]);

  const handleDecision = async (requestId: string, decision: 'approve' | 'reject') => {
    await apiFetch(`/flocks/${flockId}/requests/${requestId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    await loadData();
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ invitation: FlockInvitation }>(`/flocks/${flockId}/invitations`, {
      method: 'POST',
      body: JSON.stringify({ invitee_email: inviteEmail.trim() || undefined }),
    });
    setCreatedToken(res.invitation.token);
    setInviteEmail('');
    await loadData();
  };

  const handleRoleChange = async (memberUserId: string, role: 'admin' | 'member') => {
    await apiFetch(`/flocks/${flockId}/members/${memberUserId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    await loadData();
  };

  const handleRemove = async (memberUserId: string) => {
    if (!confirm('Remove this member from the Flock?')) return;
    await apiFetch(`/flocks/${flockId}/members/${memberUserId}`, { method: 'DELETE' });
    await loadData();
  };

  const handleBlock = async (targetUserId: string) => {
    if (!confirm('Block this traveler? Their posts will be hidden from your feed.')) return;
    await apiFetch(`/blocks/${targetUserId}`, { method: 'POST' });
    alert('User blocked.');
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground mb-4">Sign in to view Flock members and travel compatibility.</p>
        <Link to="/auth" className="px-5 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold">Sign In</Link>
      </div>
    );
  }

  if (loading) return <LoadingState label="Loading Flock roster..." />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const isLeader = viewerRole === 'owner' || viewerRole === 'admin';

  return (
    <div>
      {flock && <FlockSubNav flockId={flock.id} flockName={flock.name} isMember={Boolean(viewerRole)} />}

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Leader Panel: Join Requests & Invites */}
        {isLeader && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <h2 className="font-display font-bold text-base">Pending Join Requests ({requests.length})</h2>
              {requests.length === 0 ? (
                <p className="text-xs text-muted-foreground">No pending requests right now.</p>
              ) : (
                <div className="space-y-3">
                  {requests.map((r) => (
                    <div key={r.id} className="p-3 rounded-xl border border-border bg-secondary/20 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Link to={`/profile/${r.user_id}`} className="flex items-center gap-2.5">
                          <img src={r.user?.avatar_url} alt="" className="h-8 w-8 rounded-full" />
                          <div>
                            <p className="text-xs font-bold flex items-center gap-1">
                              {r.user?.full_name}
                              {r.user?.is_verified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />}
                            </p>
                            <p className="text-[11px] text-muted-foreground">{r.user?.preferred_travel_style}</p>
                          </div>
                        </Link>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleDecision(r.id, 'approve')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E5F76D] text-[#003B30] text-xs font-bold"
                          >
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleDecision(r.id, 'reject')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-destructive/10 text-destructive text-xs font-bold"
                          >
                            <X className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      </div>
                      {r.message && <p className="text-xs text-muted-foreground italic">"{r.message}"</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <h2 className="font-display font-bold text-base flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-accent dark:text-primary" /> Invite Travelers & Links
              </h2>
              <form onSubmit={handleCreateInvite} className="flex gap-2">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Optional traveler email (e.g., ananya@xplorwing.com)"
                  className="flex-1 px-3 py-2 rounded-xl border border-input bg-background text-xs"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-accent text-accent-foreground text-xs font-bold">
                  Generate Invite
                </button>
              </form>
              {createdToken && (
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#E5F76D]/25 border border-[#005445]/30 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-mono truncate">
                    <Link2 className="h-3.5 w-3.5" /> Token: {createdToken}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(createdToken)}
                    className="inline-flex items-center gap-1 font-bold"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
              )}
              {invitations.length > 0 && (
                <div className="text-xs space-y-1 max-h-28 overflow-y-auto">
                  {invitations.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between text-muted-foreground py-1 border-b border-border/50">
                      <span>{inv.invitee_email || `Link (${inv.token.slice(0, 8)}...)`}</span>
                      <span className="uppercase font-bold text-[10px]">{inv.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Active Roster */}
        <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <h2 className="font-display font-bold text-lg">Flock Members ({members.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {members.map((m) => (
              <div key={m.id} className="p-4 rounded-xl border border-border flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-3">
                  <Link to={`/profile/${m.user_id}`} className="flex items-center gap-3 min-w-0">
                    <img src={m.user.avatar_url} alt={m.user.full_name} className="h-11 w-11 rounded-full bg-secondary" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold flex items-center gap-1 truncate">
                        {m.user.full_name}
                        {m.user.is_verified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-primary shrink-0" />}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {m.user.preferred_travel_style} {m.user.home_city ? `· ${m.user.home_city}` : ''}
                      </p>
                    </div>
                  </Link>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-secondary text-foreground">
                      {m.role}
                    </span>
                    {typeof m.user.compatibility_score === 'number' && m.user_id !== user.id && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-accent dark:text-primary">
                        <Sparkles className="h-3 w-3" /> {m.user.compatibility_score}% Match
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs text-muted-foreground line-clamp-2">{m.user.intro}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                  <div className="flex flex-wrap gap-1">
                    {m.user.travel_interests.slice(0, 3).map((tag) => (
                      <span key={tag} className="px-2 py-0.5 rounded-full bg-secondary text-[10px] font-medium">
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {viewerRole === 'owner' && m.role !== 'owner' && (
                      <button
                        type="button"
                        onClick={() => handleRoleChange(m.user_id, m.role === 'admin' ? 'member' : 'admin')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border text-[11px] font-semibold hover:bg-secondary"
                      >
                        <Shield className="h-3 w-3" /> {m.role === 'admin' ? 'Demote' : 'Make Admin'}
                      </button>
                    )}
                    {isLeader && m.role !== 'owner' && m.user_id !== user.id && (
                      <button
                        type="button"
                        onClick={() => handleRemove(m.user_id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-destructive hover:bg-destructive/10"
                      >
                        <UserMinus className="h-3 w-3" /> Remove
                      </button>
                    )}
                    {m.user_id !== user.id && (
                      <button
                        type="button"
                        onClick={() => handleBlock(m.user_id)}
                        title="Block user"
                        className="p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Ban className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
