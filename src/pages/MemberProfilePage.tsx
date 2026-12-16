import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { TRAVEL_STYLES } from '@shared/schemas';
import { ErrorState, LoadingState } from '@/components/ui';

interface PublicProfile {
  id: string;
  full_name: string;
  avatar_url: string;
  intro: string;
  home_city: string | null;
  travel_interests: string[];
  preferred_travel_style: string;
  previous_trips: string[] | null;
  is_verified: boolean;
  wing_pass_status: string;
  show_home_city: boolean;
  show_previous_trips: boolean;
}

export function MemberProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [joinedFlocks, setJoinedFlocks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Self-edit state
  const [editing, setEditing] = useState(false);
  const [intro, setIntro] = useState('');
  const [homeCity, setHomeCity] = useState('');
  const [style, setStyle] = useState('');
  const [showCity, setShowCity] = useState(true);
  const [showTrips, setShowTrips] = useState(true);
  const [docLast4, setDocLast4] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadProfile = async () => {
    if (!userId) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ profile: PublicProfile; joined_flocks: any[] }>(`/auth/users/${userId}`);
      setProfile(data.profile);
      setJoinedFlocks(data.joined_flocks);
      setIntro(data.profile.intro || '');
      setHomeCity(data.profile.home_city || '');
      setStyle(data.profile.preferred_travel_style);
      setShowCity(data.profile.show_home_city);
      setShowTrips(data.profile.show_previous_trips);
    } catch (err: any) {
      setError(err.message || 'Profile not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [userId]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        intro,
        home_city: homeCity,
        preferred_travel_style: style,
        show_home_city: showCity,
        show_previous_trips: showTrips,
      }),
    });
    setEditing(false);
    setStatusMsg('Profile & privacy settings updated.');
    await refreshUser();
    await loadProfile();
  };

  const handleVerifyWingPass = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/auth/verify-wing-pass', {
      method: 'POST',
      body: JSON.stringify({ document_type: 'Aadhaar / Passport', document_last4: docLast4 }),
    });
    setDocLast4('');
    setStatusMsg('WingPass identity verified!');
    await refreshUser();
    await loadProfile();
  };

  if (loading) return <LoadingState label="Loading traveler profile..." />;
  if (error || !profile) return <ErrorState message={error || 'Profile not found'} onRetry={loadProfile} />;

  const isSelf = user?.id === profile.id;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {statusMsg && (
        <div className="rounded-xl bg-[#E5F76D]/25 border border-[#005445]/30 px-4 py-2.5 text-xs font-bold">
          {statusMsg}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-subtle space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img src={profile.avatar_url} alt={profile.full_name} className="h-20 w-20 rounded-full border-2 border-border bg-secondary" />
            <div>
              <h1 className="font-display font-extrabold text-2xl flex items-center gap-2">
                {profile.full_name}
                {profile.is_verified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 text-xs font-bold">
                    <ShieldCheck className="h-3.5 w-3.5" /> WingPass Verified
                  </span>
                )}
              </h1>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                <span>{profile.preferred_travel_style}</span>
                {profile.home_city && (
                  <span className="inline-flex items-center gap-1">
                    · <MapPin className="h-3.5 w-3.5" /> {profile.home_city}
                  </span>
                )}
              </p>
            </div>
          </div>

          {isSelf && (
            <button
              type="button"
              onClick={() => setEditing(!editing)}
              className="px-4 py-2 rounded-xl border border-border text-xs font-bold hover:bg-secondary self-start"
            >
              {editing ? 'Cancel' : 'Edit Profile & Privacy'}
            </button>
          )}
        </div>

        <p className="text-sm text-foreground leading-relaxed">{profile.intro}</p>

        <div className="flex flex-wrap gap-2">
          {profile.travel_interests.map((tag) => (
            <span key={tag} className="px-3 py-1 rounded-full bg-secondary text-xs font-semibold">
              {tag}
            </span>
          ))}
        </div>

        {profile.previous_trips && profile.previous_trips.length > 0 && (
          <div className="pt-3 border-t border-border">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Previous Trips</h3>
            <div className="flex flex-wrap gap-2">
              {profile.previous_trips.map((trip) => (
                <span key={trip} className="px-3 py-1 rounded-lg border border-border text-xs font-medium">
                  {trip}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {isSelf && editing && (
        <form onSubmit={handleSaveProfile} className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <h2 className="font-display font-bold text-lg">Update Profile & Privacy Controls</h2>
          <div>
            <label className="block text-xs font-bold mb-1">Short Introduction</label>
            <textarea rows={3} value={intro} onChange={(e) => setIntro(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-input bg-background text-xs" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Home City</label>
              <input type="text" value={homeCity} onChange={(e) => setHomeCity(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-input bg-background text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Preferred Travel Style</label>
              <select value={style} onChange={(e) => setStyle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-input bg-background text-xs">
                {TRAVEL_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showCity} onChange={(e) => setShowCity(e.target.checked)} />
              Show my home city on public traveler profile
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showTrips} onChange={(e) => setShowTrips(e.target.checked)} />
              Show my previous trips publicly
            </label>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-extrabold">
            Save Changes
          </button>
        </form>
      )}

      {isSelf && !profile.is_verified && (
        <form onSubmit={handleVerifyWingPass} className="rounded-2xl border border-border bg-card p-6 space-y-3">
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent dark:text-primary" /> WingPass Verified Traveller Workflow
          </h2>
          <p className="text-xs text-muted-foreground">
            Verify your identity to unlock the Verified Traveller badge and increase acceptance in approval-based Flocks.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              minLength={4}
              maxLength={4}
              value={docLast4}
              onChange={(e) => setDocLast4(e.target.value)}
              placeholder="Last 4 digits of ID"
              className="px-3 py-2 rounded-xl border border-input bg-background text-xs"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-accent text-accent-foreground text-xs font-bold">
              Complete Verification
            </button>
          </div>
        </form>
      )}

      {/* Joined Flocks */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-display font-bold text-lg">Flocks Joined ({joinedFlocks.length})</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {joinedFlocks.map((f) => (
            <Link key={f.id} to={`/flocks/${f.id}`} className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-secondary/40">
              <img src={f.cover_image_url} alt={f.name} className="h-14 w-20 rounded-lg object-cover" />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{f.name}</p>
                <p className="text-xs text-muted-foreground">{f.destination} · {f.role}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
