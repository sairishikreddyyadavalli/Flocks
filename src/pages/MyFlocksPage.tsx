import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockSummary } from '@shared/types';
import { FlockCard } from '@/components/FlockCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui';

interface Companion {
  id: string;
  full_name: string;
  avatar_url: string;
  intro: string;
  home_city: string | null;
  travel_interests: string[];
  preferred_travel_style: string;
  is_verified: boolean;
  compatibility_score: number;
}

export function MyFlocksPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'organizing' | 'joined' | 'pending' | 'drafts' | 'completed' | 'companions'>('organizing');
  const [data, setData] = useState<{
    organizing: FlockSummary[];
    joined: FlockSummary[];
    completed: FlockSummary[];
    drafts: FlockSummary[];
    pending: FlockSummary[];
  } | null>(null);
  const [companions, setCompanions] = useState<Companion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [myRes, compRes] = await Promise.all([
        apiFetch<NonNullable<typeof data>>('/my-flocks'),
        apiFetch<{ companions: Companion[] }>('/companions'),
      ]);
      setData(myRes);
      setCompanions(compRes.companions);
    } catch (err: any) {
      setError(err.message || 'Unable to load your Flocks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [user?.id]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-extrabold text-2xl mb-2">My Travel Flocks</h1>
        <p className="text-sm text-muted-foreground mb-5">Sign in to manage your trips, drafts, and compatible travel companions.</p>
        <Link to="/auth" className="px-6 py-3 rounded-xl bg-[#E5F76D] text-[#003B30] font-bold text-sm">Sign In</Link>
      </div>
    );
  }

  if (loading) return <LoadingState label="Loading your Flocks..." />;
  if (error || !data) return <ErrorState message={error} onRetry={loadData} />;

  const tabs = [
    { id: 'organizing', label: `Organizing (${data.organizing.length})` },
    { id: 'joined', label: `Joined (${data.joined.length})` },
    { id: 'pending', label: `Pending (${data.pending.length})` },
    { id: 'drafts', label: `Drafts (${data.drafts.length})` },
    { id: 'completed', label: `Completed (${data.completed.length})` },
    { id: 'companions', label: `Companion Discovery (${companions.length})` },
  ] as const;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl">My Flocks & Companions</h1>
          <p className="text-xs text-muted-foreground mt-1">Manage groups you lead, trips you joined, saved drafts, and travel matches.</p>
        </div>
        <Link
          to="/flocks/create"
          className="px-4 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-extrabold self-start"
        >
          + New Flock
        </Link>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              tab === t.id
                ? 'bg-accent text-accent-foreground dark:bg-primary dark:text-primary-foreground'
                : 'bg-secondary/70 text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'drafts' && (
        <div className="space-y-4">
          {data.drafts.length === 0 ? (
            <EmptyState title="No saved drafts" description="Any Flock draft you save during creation will appear here." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {data.drafts.map((d) => (
                <div key={d.id} className="rounded-2xl border border-border bg-card p-5 space-y-3">
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 text-[10px] font-bold uppercase">
                    Draft
                  </span>
                  <h3 className="font-display font-bold text-base">{d.name}</h3>
                  <p className="text-xs text-muted-foreground">{d.destination} · {d.departure_date}</p>
                  <Link
                    to={`/flocks/create?draft=${d.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Resume & Publish
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'companions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {companions.map((c) => (
            <Link
              key={c.id}
              to={`/profile/${c.id}`}
              className="rounded-2xl border border-border bg-card p-5 space-y-3 hover:shadow-medium transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={c.avatar_url} alt={c.full_name} className="h-11 w-11 rounded-full bg-secondary" />
                  <div>
                    <p className="text-sm font-bold flex items-center gap-1">
                      {c.full_name}
                      {c.is_verified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-primary" />}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.preferred_travel_style} {c.home_city ? `· ${c.home_city}` : ''}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E5F76D] text-[#003B30] text-[11px] font-bold">
                  <Sparkles className="h-3 w-3" /> {c.compatibility_score}%
                </span>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">{c.intro}</p>
              <div className="flex flex-wrap gap-1.5">
                {c.travel_interests.map((tag) => (
                  <span key={tag} className="px-2 py-0.5 rounded-full bg-secondary text-[10px] font-medium">
                    {tag}
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}

      {tab !== 'drafts' && tab !== 'companions' && (
        <>
          {data[tab].length === 0 ? (
            <EmptyState
              title={`No Flocks in ${tab}`}
              description="Discover upcoming group trips or create your own Flock."
              action={
                <Link to="/flocks/discover" className="px-4 py-2 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold">
                  Explore Flocks
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {data[tab].map((flock) => (
                <FlockCard key={flock.id} flock={flock} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
