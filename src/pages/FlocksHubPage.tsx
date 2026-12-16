import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Compass,
  Flame,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockSummary } from '@shared/types';
import { FlockCard } from '@/components/FlockCard';
import { ErrorState, LoadingState } from '@/components/ui';

interface LeaderboardOrg {
  id: string;
  full_name: string;
  avatar_url: string;
  is_verified: boolean;
  home_city: string | null;
  flocks_organized: number;
  completed_trips: number;
  avg_rating: number;
}

export function FlocksHubPage() {
  const { user } = useAuth();
  const [flocks, setFlocks] = useState<FlockSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardOrg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [flocksRes, lbRes] = await Promise.all([
        apiFetch<{ flocks: FlockSummary[] }>('/flocks'),
        apiFetch<{ organizers: LeaderboardOrg[] }>('/leaderboard'),
      ]);
      setFlocks(flocksRes.flocks);
      setLeaderboard(lbRes.organizers);
    } catch (err: any) {
      setError(err.message || 'Failed to load Flocks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const featured = flocks.filter((f) => f.is_featured && f.status !== 'completed');
  const recommended = user
    ? [...flocks].filter((f) => f.status === 'open').sort((a, b) => (b.compatibility_score || 0) - (a.compatibility_score || 0)).slice(0, 3)
    : flocks.filter((f) => f.status === 'open').slice(0, 3);
  const upcoming = [...flocks].filter((f) => f.status === 'open').sort((a, b) => a.departure_date.localeCompare(b.departure_date)).slice(0, 3);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#005445] text-white">
        <div
          className="absolute inset-0 opacity-20 bg-cover bg-center"
          style={{
            backgroundImage:
              'url(https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=80)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E5F76D] text-[#003B30] text-xs font-extrabold uppercase tracking-wider mb-4">
              <Sparkles className="h-3.5 w-3.5" /> Xplorwing Travel Community
            </span>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight leading-tight mb-4">
              Find Your Flock. <span className="text-[#E5F76D]">Explore the World.</span>
            </h1>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed mb-7">
              Connect with verified travelers who match your dates, budget, and adventure style. Plan shared itineraries,
              coordinate cabs & stays, chat in real time, and split expenses effortlessly inside Xplorwing.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/flocks/discover"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E5F76D] text-[#003B30] font-bold text-sm hover:opacity-95 transition shadow-medium"
              >
                <Compass className="h-4 w-4" /> Explore Flocks
              </Link>
              <Link
                to="/flocks/create"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 border border-white/25 text-white font-bold text-sm hover:bg-white/20 transition backdrop-blur-sm"
              >
                <PlusCircle className="h-4 w-4" /> Start a Flock
              </Link>
              {!user && (
                <Link
                  to="/auth"
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-semibold text-[#E5F76D] hover:underline"
                >
                  Switch Demo Traveler <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        {loading && <LoadingState />}
        {!loading && error && <ErrorState message={error} onRetry={loadData} />}

        {!loading && !error && (
          <>
            {/* Recommended / Smart Match */}
            <section>
              <div className="flex items-end justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-accent dark:text-primary flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" /> {user ? 'Matched to your style & interests' : 'Curated picks'}
                  </p>
                  <h2 className="font-display font-extrabold text-2xl mt-0.5">
                    {user ? 'Recommended For You' : 'Featured Flocks'}
                  </h2>
                </div>
                <Link
                  to="/flocks/discover"
                  className="inline-flex items-center gap-1 text-xs font-bold text-accent dark:text-primary hover:underline"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(user ? recommended : featured).map((flock) => (
                  <FlockCard key={flock.id} flock={flock} />
                ))}
              </div>
            </section>

            {/* Trending & Upcoming */}
            <section>
              <div className="flex items-end justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-accent dark:text-primary flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5" /> Filling fast
                  </p>
                  <h2 className="font-display font-extrabold text-2xl mt-0.5">Upcoming Departures</h2>
                </div>
                <Link
                  to="/flocks/discover?section=upcoming"
                  className="inline-flex items-center gap-1 text-xs font-bold text-accent dark:text-primary hover:underline"
                >
                  Filter dates & budgets <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {upcoming.map((flock) => (
                  <FlockCard key={flock.id} flock={flock} />
                ))}
              </div>
            </section>

            {/* Organizer Leaderboard & Companion Discovery CTA */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-subtle">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-accent dark:text-primary" />
                    <h2 className="font-display font-bold text-lg">Flock Organizer Leaderboard</h2>
                  </div>
                  <Link to="/my-flocks" className="text-xs font-bold text-accent dark:text-primary hover:underline">
                    Discover Companions
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {leaderboard.map((org, idx) => (
                    <Link
                      key={org.id}
                      to={`/profile/${org.id}`}
                      className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-secondary/50 transition"
                    >
                      <span className="text-sm font-extrabold text-muted-foreground w-5">#{idx + 1}</span>
                      <img src={org.avatar_url} alt={org.full_name} className="h-10 w-10 rounded-full bg-secondary" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold truncate flex items-center gap-1">
                          {org.full_name}
                          {org.is_verified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-primary" />}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {org.flocks_organized} Flocks · {org.completed_trips} completed · ★ {org.avg_rating || 'New'}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#005445] text-white p-6 flex flex-col justify-between">
                <div>
                  <Users className="h-7 w-7 text-[#E5F76D] mb-3" />
                  <h3 className="font-display font-extrabold text-xl mb-2">How Flocks Connects with Xplorwing</h3>
                  <ul className="space-y-2 text-xs text-white/85">
                    <li>• Match travelers by dates, budget & WingPass KYC</li>
                    <li>• Pool Xplorwing Outstation Cabs & Curated Stays</li>
                    <li>• Coordinate meetups, live trip check-ins & expenses</li>
                    <li>• Private Flock rooms enforced on server RBAC</li>
                  </ul>
                </div>
                <Link
                  to="/flocks/create"
                  className="mt-6 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#E5F76D] text-[#003B30] font-bold text-xs hover:opacity-95"
                >
                  Create Your First Flock <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
