import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Flag,
  LocateFixed,
  LogOut,
  MapPin,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockLocationShare, FlockReview, FlockSummary } from '@shared/types';
import { FlockSubNav } from '@/components/FlockSubNav';
import { ErrorState, LoadingState, StatusBadge, formatDateRange, formatINR } from '@/components/ui';

interface DetailMember {
  id: string;
  user_id: string;
  role: string;
  full_name: string;
  avatar_url: string;
  preferred_travel_style: string;
  is_verified: boolean;
}

export function FlockDetailPage() {
  const { flockId } = useParams<{ flockId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [flock, setFlock] = useState<FlockSummary | null>(null);
  const [members, setMembers] = useState<DetailMember[]>([]);
  const [reviews, setReviews] = useState<FlockReview[]>([]);
  const [restricted, setRestricted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [joinNote, setJoinNote] = useState('');
  const [busy, setBusy] = useState(false);

  // Post-trip review state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Consent-based location sharing
  const [locationShares, setLocationShares] = useState<FlockLocationShare[]>([]);
  const [locConsent, setLocConsent] = useState(false);
  const [locLabel, setLocLabel] = useState('At base camp / pickup point');

  // Report modal inline
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('Inaccurate trip details');

  const loadDetail = async () => {
    if (!flockId) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{
        flock: FlockSummary;
        members: DetailMember[];
        reviews: FlockReview[];
        is_restricted_preview: boolean;
      }>(`/flocks/${flockId}`);
      setFlock(data.flock);
      setMembers(data.members);
      setReviews(data.reviews);
      setRestricted(data.is_restricted_preview);

      if (data.flock.user_membership_status === 'joined') {
        apiFetch<{ shares: FlockLocationShare[] }>(`/flocks/${flockId}/location-shares`)
          .then((r) => setLocationShares(r.shares))
          .catch(() => {});
      }
    } catch (err: any) {
      setError(err.message || 'Could not load Flock details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [flockId, user?.id]);

  const handleJoin = async () => {
    if (!user) {
      navigate('/auth');
      return;
    }
    setBusy(true);
    setActionMsg('');
    try {
      const res = await apiFetch<{ status: string; message: string }>(`/flocks/${flock!.id}/join`, {
        method: 'POST',
        body: JSON.stringify({ message: joinNote }),
      });
      setActionMsg(res.message);
      await loadDetail();
    } catch (err: any) {
      setActionMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!flock || !confirm('Are you sure you want to leave this Flock?')) return;
    setBusy(true);
    try {
      await apiFetch(`/flocks/${flock.id}/leave`, { method: 'POST' });
      setActionMsg('You have left this Flock.');
      await loadDetail();
    } catch (err: any) {
      setActionMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setActionMsg('Flock invite link copied to clipboard!');
    } catch {
      setActionMsg(`Share URL: ${shareUrl}`);
    }
  };

  const handleCompleteTrip = async () => {
    if (!flock) return;
    await apiFetch(`/flocks/${flock.id}/complete`, { method: 'POST' });
    setActionMsg('Trip marked as completed! Members can now leave reviews.');
    await loadDetail();
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flock) return;
    await apiFetch(`/flocks/${flock.id}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating: reviewRating, comment: reviewComment, highlights: ['Great Group Vibe'] }),
    });
    setReviewComment('');
    setActionMsg('Review published!');
    await loadDetail();
  };

  const handleShareLocation = () => {
    if (!flock || !locConsent) {
      setActionMsg('Please check the explicit consent box before sharing location.');
      return;
    }
    navigator.geolocation?.getCurrentPosition(
      async (pos) => {
        await apiFetch(`/flocks/${flock.id}/location-shares`, {
          method: 'POST',
          body: JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            label: locLabel,
            duration_minutes: 120,
            consent_confirmed: true,
          }),
        });
        setActionMsg('Live location shared with active Flock members for 2 hours.');
        await loadDetail();
      },
      () => setActionMsg('Browser location permission declined.'),
    );
  };

  const handleStopLocation = async () => {
    if (!flock) return;
    await apiFetch(`/flocks/${flock.id}/location-shares`, { method: 'DELETE' });
    setActionMsg('Location sharing stopped.');
    await loadDetail();
  };

  const handleReportFlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flock) return;
    await apiFetch('/reports', {
      method: 'POST',
      body: JSON.stringify({ target_type: 'flock', target_id: flock.id, flock_id: flock.id, reason: reportReason }),
    });
    setShowReport(false);
    setActionMsg('Safety report submitted to Xplorwing moderation.');
  };

  if (loading) return <LoadingState label="Loading Flock workspace..." />;
  if (error || !flock) return <ErrorState message={error || 'Flock not found'} onRetry={loadDetail} />;

  const isMember = flock.user_membership_status === 'joined';
  const isLeader = flock.user_role === 'owner' || flock.user_role === 'admin';

  return (
    <div>
      <FlockSubNav flockId={flock.id} flockName={flock.name} isMember={isMember} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Hero Cover */}
        <div className="relative rounded-2xl overflow-hidden border border-border shadow-medium h-72 sm:h-96">
          <img src={flock.cover_image_url} alt={flock.name} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 text-white flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#E5F76D] text-[#003B30] text-xs font-extrabold">
                  {flock.travel_category}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm text-xs font-semibold">
                  {flock.travel_style}
                </span>
                <StatusBadge status={flock.status} />
                {flock.compatibility_score !== null && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/90 text-white text-xs font-bold">
                    <Sparkles className="h-3 w-3" /> {flock.compatibility_score}% Compatibility
                  </span>
                )}
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-4xl leading-tight">{flock.name}</h1>
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-white/90">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#E5F76D]" /> {flock.destination} (from {flock.starting_location})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[#E5F76D]" /> {formatDateRange(flock.departure_date, flock.return_date)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm text-xs font-bold"
              >
                <Share2 className="h-4 w-4" /> Share
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => setShowReport(!showReport)}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/15 hover:bg-rose-500/60 backdrop-blur-sm text-xs font-bold"
                >
                  <Flag className="h-4 w-4" /> Report
                </button>
              )}
            </div>
          </div>
        </div>

        {actionMsg && (
          <div className="rounded-xl border border-[#005445]/30 bg-[#E5F76D]/25 px-4 py-3 text-xs font-semibold text-foreground">
            {actionMsg}
          </div>
        )}

        {showReport && (
          <form onSubmit={handleReportFlock} className="rounded-xl border border-rose-300 bg-rose-500/5 p-4 flex flex-wrap items-center gap-3">
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="px-3 py-2 rounded-lg border border-input bg-background text-xs"
            >
              <option>Inaccurate trip details</option>
              <option>Suspicious pricing or scam concern</option>
              <option>Harassment or unsafe guidelines</option>
              <option>Spam listing</option>
            </select>
            <button type="submit" className="px-4 py-2 rounded-lg bg-destructive text-destructive-foreground text-xs font-bold">
              Submit Safety Report
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          {/* Left 2 Columns */}
          <div className="lg:col-span-2 space-y-6">
            <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <h2 className="font-display font-bold text-lg">About This Flock</h2>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{flock.description}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-border text-xs">
                <div>
                  <span className="text-muted-foreground block">Transport Preference</span>
                  <strong className="text-foreground">{flock.transport_preference || 'Flexible'}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block">Accommodation Preference</span>
                  <strong className="text-foreground">{flock.accommodation_preference || 'Flexible'}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block">Member Requirements</span>
                  <strong className="text-foreground">{flock.member_requirements || 'Open to friendly travelers'}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block">Visibility & Join Mode</span>
                  <strong className="text-foreground capitalize">
                    {flock.visibility} · {flock.join_mode === 'instant' ? 'Instant Join' : 'Organizer Approval'}
                  </strong>
                </div>
              </div>
            </section>

            {restricted ? (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-6 text-sm">
                <h3 className="font-bold mb-1">Private Flock Details Protected</h3>
                <p className="text-xs text-muted-foreground">
                  Full itinerary, budget breakdown, member roster, and conversations are only visible to approved Flock members.
                </p>
              </div>
            ) : (
              <>
                {/* Budget Breakdown */}
                {flock.budget_breakdown.length > 0 && (
                  <section className="rounded-2xl border border-border bg-card p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="font-display font-bold text-lg">Estimated Budget Breakdown</h2>
                      <span className="text-sm font-extrabold text-accent dark:text-primary">
                        {formatINR(flock.estimated_budget)} / person
                      </span>
                    </div>
                    <div className="space-y-2">
                      {flock.budget_breakdown.map((b, i) => (
                        <div key={i} className="flex items-center justify-between text-xs py-2 border-b border-border/60 last:border-0">
                          <span className="text-foreground font-medium">{b.label}</span>
                          <span className="font-bold">{formatINR(b.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Itinerary */}
                {flock.itinerary.length > 0 && (
                  <section className="rounded-2xl border border-border bg-card p-6">
                    <h2 className="font-display font-bold text-lg mb-4">Planned Itinerary</h2>
                    <div className="space-y-4">
                      {flock.itinerary.map((day) => (
                        <div key={day.day} className="flex gap-4">
                          <div className="h-8 w-8 rounded-full bg-[#E5F76D] text-[#003B30] font-extrabold text-xs flex items-center justify-center shrink-0">
                            D{day.day}
                          </div>
                          <div>
                            <h3 className="text-sm font-bold">{day.title}</h3>
                            <p className="text-xs text-muted-foreground mt-0.5">{day.activities}</p>
                            {day.stay_note && (
                              <p className="text-[11px] text-accent dark:text-primary font-semibold mt-1">
                                Stay: {day.stay_note}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Community Guidelines & Safety */}
                <section className="rounded-2xl border border-border bg-card p-6 space-y-3">
                  <h2 className="font-display font-bold text-lg flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500" /> Guidelines & Travel Safety
                  </h2>
                  <p className="text-xs text-muted-foreground">{flock.community_guidelines}</p>
                  {flock.emergency_info && (
                    <div className="rounded-xl bg-secondary/50 p-3 text-xs">
                      <strong className="block mb-0.5">Emergency Medical & Helpline Info:</strong>
                      {flock.emergency_info}
                    </div>
                  )}
                </section>

                {/* Consent-based Live Location Sharing (Active Members) */}
                {isMember && (
                  <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display font-bold text-lg flex items-center gap-2">
                        <LocateFixed className="h-4 w-4 text-accent dark:text-primary" /> Trip Location Check-In (Opt-In)
                      </h2>
                      <span className="text-[11px] text-muted-foreground">Auto-expires in 2 hrs</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Precise location is never shared without explicit consent. Enable during departures or meetups so your Flock can coordinate pickups safely.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={locConsent}
                          onChange={(e) => setLocConsent(e.target.checked)}
                        />
                        I consent to share my current coordinates with active members of this Flock
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={locLabel}
                        onChange={(e) => setLocLabel(e.target.value)}
                        className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-input bg-background text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleShareLocation}
                        className="px-4 py-2 rounded-lg bg-accent text-accent-foreground text-xs font-bold"
                      >
                        Check In Location
                      </button>
                      <button
                        type="button"
                        onClick={handleStopLocation}
                        className="px-3 py-2 rounded-lg border border-border text-xs font-semibold"
                      >
                        Stop Sharing
                      </button>
                    </div>
                    {locationShares.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-border">
                        {locationShares.map((s) => (
                          <div key={s.id} className="flex items-center justify-between text-xs bg-secondary/40 p-2.5 rounded-lg">
                            <span className="font-semibold">{s.full_name} · {s.label}</span>
                            <span className="text-muted-foreground">
                              {s.lat.toFixed(3)}, {s.lng.toFixed(3)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Post-Trip Reviews */}
                {flock.status === 'completed' && (
                  <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
                    <h2 className="font-display font-bold text-lg flex items-center gap-2">
                      <Star className="h-4 w-4 text-amber-500" /> Post-Trip Flock Reviews
                    </h2>
                    {isMember && (
                      <form onSubmit={handleReviewSubmit} className="space-y-3 p-4 rounded-xl bg-secondary/30 border border-border">
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <span>Rating:</span>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setReviewRating(n)}
                              className={`px-2 py-1 rounded ${reviewRating >= n ? 'bg-[#E5F76D] text-[#003B30]' : 'bg-card'}`}
                            >
                              {n}★
                            </button>
                          ))}
                        </div>
                        <textarea
                          rows={2}
                          required
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder="Share how the group dynamics, safety, and itinerary went..."
                          className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                        />
                        <button type="submit" className="px-4 py-2 rounded-lg bg-[#E5F76D] text-[#003B30] text-xs font-bold">
                          Publish Review
                        </button>
                      </form>
                    )}
                    <div className="space-y-3">
                      {reviews.length === 0 && <p className="text-xs text-muted-foreground">No reviews yet.</p>}
                      {reviews.map((rv) => (
                        <div key={rv.id} className="p-3 rounded-xl border border-border">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold">{rv.reviewer.full_name}</span>
                            <span className="text-xs font-bold text-amber-500">{'★'.repeat(rv.rating)}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">{rv.comment}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>

          {/* Right Sidebar: Join Action, Organizer, Members */}
          <aside className="space-y-6">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-subtle space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Estimated / person</p>
                  <p className="text-2xl font-display font-extrabold">{formatINR(flock.estimated_budget)}</p>
                </div>
                <StatusBadge status={flock.user_membership_status === 'not_joined' ? flock.status : flock.user_membership_status} />
              </div>

              <div className="text-xs flex items-center justify-between py-2 border-y border-border">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Users className="h-4 w-4 text-accent dark:text-primary" />
                  {flock.current_members} / {flock.max_members} joined
                </span>
                <span className="font-bold text-accent dark:text-primary">
                  {flock.remaining_seats} seats left
                </span>
              </div>

              {!isMember && flock.user_membership_status !== 'pending' && flock.status === 'open' && flock.remaining_seats > 0 && (
                <div className="space-y-2">
                  {(flock.join_mode === 'approval' || flock.visibility === 'private') && (
                    <textarea
                      rows={2}
                      value={joinNote}
                      onChange={(e) => setJoinNote(e.target.value)}
                      placeholder="Introduce yourself to the organizer (optional)..."
                      className="w-full px-3 py-2 rounded-xl border border-input bg-background text-xs"
                    />
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleJoin}
                    className="w-full py-3 rounded-xl bg-[#E5F76D] text-[#003B30] font-extrabold text-sm hover:opacity-90 transition disabled:opacity-50"
                  >
                    {busy
                      ? 'Processing...'
                      : flock.join_mode === 'instant' && flock.visibility === 'public'
                      ? 'Join Flock Instantly'
                      : 'Request to Join'}
                  </button>
                </div>
              )}

              {flock.user_membership_status === 'pending' && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  Request pending organizer review. You will receive a notification once approved.
                </div>
              )}

              {isMember && (
                <div className="space-y-2">
                  <Link
                    to={`/flocks/${flock.id}/chat`}
                    className="block w-full text-center py-2.5 rounded-xl bg-accent text-accent-foreground text-xs font-bold hover:opacity-90"
                  >
                    Open Private Flock Chat
                  </Link>
                  <Link
                    to={`/flocks/${flock.id}/expenses`}
                    className="block w-full text-center py-2.5 rounded-xl border border-border text-xs font-bold hover:bg-secondary"
                  >
                    Shared Expenses & Balances
                  </Link>
                  {isLeader && flock.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={handleCompleteTrip}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-500/10"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark Trip Completed
                    </button>
                  )}
                  {flock.user_role !== 'owner' && (
                    <button
                      type="button"
                      onClick={handleLeave}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Leave Flock
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Organizer Card */}
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Organizer</h3>
              <Link to={`/profile/${flock.organizer.id}`} className="flex items-center gap-3 group">
                <img
                  src={flock.organizer.avatar_url}
                  alt={flock.organizer.full_name}
                  className="h-11 w-11 rounded-full bg-secondary"
                />
                <div>
                  <p className="text-sm font-bold group-hover:underline flex items-center gap-1">
                    {flock.organizer.full_name}
                    {flock.organizer.is_verified && <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-primary" />}
                  </p>
                  <p className="text-xs text-muted-foreground">{flock.organizer.preferred_travel_style}</p>
                </div>
              </Link>
            </div>

            {/* Member List Preview */}
            {!restricted && (
              <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Members ({members.length})
                  </h3>
                  <Link to={`/flocks/${flock.id}/members`} className="text-xs font-bold text-accent dark:text-primary hover:underline">
                    Manage / View All
                  </Link>
                </div>
                <div className="space-y-2">
                  {members.slice(0, 6).map((m) => (
                    <Link key={m.user_id} to={`/profile/${m.user_id}`} className="flex items-center justify-between gap-2 py-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <img src={m.avatar_url} alt={m.full_name} className="h-7 w-7 rounded-full bg-secondary" />
                        <span className="text-xs font-semibold truncate">{m.full_name}</span>
                      </div>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-secondary text-muted-foreground">
                        {m.role}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
