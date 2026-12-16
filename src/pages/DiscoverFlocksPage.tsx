import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { LocateFixed, Search, SlidersHorizontal, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { TRAVEL_CATEGORIES, TRAVEL_STYLES } from '@shared/schemas';
import type { FlockSummary } from '@shared/types';
import { FlockCard } from '@/components/FlockCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui';

const SECTIONS = [
  { id: 'all', label: 'All Flocks' },
  { id: 'featured', label: 'Featured' },
  { id: 'trending', label: 'Trending' },
  { id: 'new', label: 'Newly Created' },
  { id: 'recommended', label: 'Recommended' },
  { id: 'nearby', label: 'Nearby' },
  { id: 'upcoming', label: 'Upcoming Trips' },
  { id: 'looking', label: 'Looking for Members' },
];

export function DiscoverFlocksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [flocks, setFlocks] = useState<FlockSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [section, setSection] = useState(searchParams.get('section') || 'all');
  const [destination, setDestination] = useState('');
  const [startingLocation, setStartingLocation] = useState('');
  const [departureAfter, setDepartureAfter] = useState('');
  const [returnBefore, setReturnBefore] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [minSeats, setMinSeats] = useState('');
  const [category, setCategory] = useState('all');
  const [genderPref, setGenderPref] = useState('all');
  const [travelStyle, setTravelStyle] = useState('all');
  const [visibility, setVisibility] = useState('all');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string>('');

  const fetchFlocks = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (section !== 'all') params.set('section', section);
      if (destination.trim()) params.set('destination', destination.trim());
      if (startingLocation.trim()) params.set('starting_location', startingLocation.trim());
      if (departureAfter) params.set('departure_after', departureAfter);
      if (returnBefore) params.set('return_before', returnBefore);
      if (budgetMin) params.set('budget_min', budgetMin);
      if (budgetMax) params.set('budget_max', budgetMax);
      if (minSeats) params.set('min_seats', minSeats);
      if (category !== 'all') params.set('travel_category', category);
      if (genderPref !== 'all') params.set('gender_preference', genderPref);
      if (travelStyle !== 'all') params.set('travel_style', travelStyle);
      if (visibility !== 'all') params.set('visibility', visibility);
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lng', String(coords.lng));
      }

      const data = await apiFetch<{ flocks: FlockSummary[] }>(`/flocks?${params.toString()}`);
      setFlocks(data.flocks);
    } catch (err: any) {
      setError(err.message || 'Failed to discover Flocks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFlocks();
  }, [section, coords]);

  const handleRequestLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported by your browser.');
      return;
    }
    setGeoStatus('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSection('nearby');
        setGeoStatus('Showing Flocks sorted by distance from your location.');
      },
      () => {
        setGeoStatus('Location permission declined. Precise location is never accessed without consent.');
      },
    );
  };

  const resetFilters = () => {
    setQ('');
    setDestination('');
    setStartingLocation('');
    setDepartureAfter('');
    setReturnBefore('');
    setBudgetMin('');
    setBudgetMax('');
    setMinSeats('');
    setCategory('all');
    setGenderPref('all');
    setTravelStyle('all');
    setVisibility('all');
    setSection('all');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Discover Travel Flocks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Filter by destination, dates, budget, seats, travel style, and compatibility.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRequestLocation}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border bg-card text-xs font-semibold hover:bg-secondary transition self-start"
        >
          <LocateFixed className="h-4 w-4 text-accent dark:text-primary" />
          Nearby Flocks (Location Consent)
        </button>
      </div>

      {geoStatus && (
        <div className="rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs text-foreground">
          {geoStatus}
        </div>
      )}

      {/* Search + Filter Toggle */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchFlocks();
        }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search destinations, Gokarna, Spiti, trekking, coastal..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-input bg-card text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-card text-xs font-bold hover:bg-secondary transition"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {showFilters ? 'Hide Filters' : 'Advanced Filters'}
        </button>
        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-extrabold hover:opacity-90 transition"
        >
          Search
        </button>
      </form>

      {/* Section Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              if (s.id === 'nearby' && !coords) {
                handleRequestLocation();
              } else {
                setSection(s.id);
              }
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              section === s.id
                ? 'bg-accent text-accent-foreground dark:bg-primary dark:text-primary-foreground'
                : 'bg-secondary/70 text-muted-foreground hover:text-foreground'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* 9-Filter Panel */}
      {showFilters && (
        <div className="rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 shadow-subtle">
          <div>
            <label className="block text-xs font-semibold mb-1">Destination</label>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g., Spiti, Gokarna, Hampi"
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Starting Location</label>
            <input
              type="text"
              value={startingLocation}
              onChange={(e) => setStartingLocation(e.target.value)}
              placeholder="e.g., Bengaluru, Hyderabad"
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Departure After</label>
              <input
                type="date"
                value={departureAfter}
                onChange={(e) => setDepartureAfter(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-input bg-background text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Return Before</label>
              <input
                type="date"
                value={returnBefore}
                onChange={(e) => setReturnBefore(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-input bg-background text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Min Budget (₹)</label>
              <input
                type="number"
                value={budgetMin}
                onChange={(e) => setBudgetMin(e.target.value)}
                placeholder="3000"
                className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Max Budget (₹)</label>
              <input
                type="number"
                value={budgetMax}
                onChange={(e) => setBudgetMax(e.target.value)}
                placeholder="25000"
                className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Min Available Seats</label>
            <input
              type="number"
              min={1}
              value={minSeats}
              onChange={(e) => setMinSeats(e.target.value)}
              placeholder="e.g., 2"
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Travel Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
            >
              <option value="all">All Categories</option>
              {TRAVEL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Travel Style</label>
            <select
              value={travelStyle}
              onChange={(e) => setTravelStyle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
            >
              <option value="all">All Styles</option>
              {TRAVEL_STYLES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Community Preference (Moderated)</label>
            <select
              value={genderPref}
              onChange={(e) => setGenderPref(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
            >
              <option value="all">Any / Open to All</option>
              <option value="any">Co-ed / Open Group</option>
              <option value="women_only">Women-Only Safety Group</option>
              <option value="men_only">Men-Only Group</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Visibility</label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
            >
              <option value="all">All Visible</option>
              <option value="public">Public Flocks</option>
              <option value="private">Private (My Invites/Joined)</option>
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-end gap-3 pt-2 border-t border-border">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" /> Clear Filters
            </button>
            <button
              type="button"
              onClick={fetchFlocks}
              className="px-4 py-2 rounded-lg bg-accent text-accent-foreground text-xs font-bold hover:opacity-90"
            >
              Apply Filters
            </button>
          </div>
        </div>
      )}

      {/* Results */}
      {loading && <LoadingState />}
      {!loading && error && <ErrorState message={error} onRetry={fetchFlocks} />}
      {!loading && !error && flocks.length === 0 && (
        <EmptyState
          title="No matching Flocks found"
          description="Try broadening your budget range or dates, or launch your own Flock and invite fellow travelers."
          action={
            <Link
              to="/flocks/create"
              className="inline-flex items-center px-4 py-2 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold"
            >
              Create a Flock
            </Link>
          }
        />
      )}
      {!loading && !error && flocks.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {flocks.map((flock) => (
            <FlockCard key={flock.id} flock={flock} />
          ))}
        </div>
      )}
    </div>
  );
}
