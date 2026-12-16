import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { TRAVEL_STYLES } from '@shared/schemas';

interface DemoUser {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  home_city: string;
  preferred_travel_style: string;
  is_verified: boolean;
}

const INTEREST_OPTIONS = [
  'Trekking',
  'Photography',
  'Road Trips',
  'Beaches',
  'Surfing',
  'Heritage',
  'Cafes',
  'Backpacking',
  'Wellness',
  'Local Cuisine',
];

export function AuthPage() {
  const { login, register, user } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('aarav@xplorwing.com');
  const [password, setPassword] = useState('FlockDemo123!');
  const [fullName, setFullName] = useState('');
  const [homeCity, setHomeCity] = useState('');
  const [travelStyle, setTravelStyle] = useState<string>(TRAVEL_STYLES[0]);
  const [interests, setInterests] = useState<string[]>(['Trekking', 'Local Cuisine']);
  const [demoUsers, setDemoUsers] = useState<DemoUser[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ users: DemoUser[] }>('/auth/demo-users')
      .then((d) => setDemoUsers(d.users))
      .catch(() => {});
  }, []);

  const toggleInterest = (item: string) => {
    setInterests((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({
          email,
          password,
          full_name: fullName,
          home_city: homeCity,
          preferred_travel_style: travelStyle,
          travel_interests: interests,
        });
      }
      navigate('/flocks');
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemoLogin = async (demoEmail: string) => {
    setError('');
    setSubmitting(true);
    try {
      await login(demoEmail, 'FlockDemo123!');
      navigate('/flocks');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-subtle">
        <div className="flex items-center gap-2 mb-6">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition ${
              mode === 'login' ? 'bg-accent text-accent-foreground' : 'bg-secondary text-secondary-foreground'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition ${
              mode === 'register' ? 'bg-accent text-accent-foreground' : 'bg-secondary text-secondary-foreground'
            }`}
          >
            Create Traveler Account
          </button>
        </div>

        <h1 className="font-display font-extrabold text-2xl mb-1">
          {mode === 'login' ? 'Welcome back to Xplorwing Flocks' : 'Join the Xplorwing Travel Community'}
        </h1>
        <p className="text-xs text-muted-foreground mb-6">
          Find Your Flock. Explore the World.
        </p>

        {error && (
          <div className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Riya Sharma"
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Home City (Optional)</label>
                  <input
                    type="text"
                    value={homeCity}
                    onChange={(e) => setHomeCity(e.target.value)}
                    placeholder="Bengaluru"
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Preferred Style</label>
                  <select
                    value={travelStyle}
                    onChange={(e) => setTravelStyle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
                  >
                    {TRAVEL_STYLES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Travel Interests</label>
                <div className="flex flex-wrap gap-1.5">
                  {INTEREST_OPTIONS.map((item) => (
                    <button
                      type="button"
                      key={item}
                      onClick={() => toggleInterest(item)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                        interests.includes(item)
                          ? 'bg-[#E5F76D] text-[#003B30] border-[#005445]/30 font-semibold'
                          : 'border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-input bg-background text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] font-bold text-sm hover:opacity-90 transition disabled:opacity-50"
          >
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account & Explore'}
          </button>
        </form>
      </div>

      {/* Prototype Demo Role Switcher */}
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-subtle">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary text-xs font-bold text-accent dark:text-primary mb-3">
          <Sparkles className="h-3.5 w-3.5" /> Prototype Role Switcher
        </div>
        <h2 className="font-display font-bold text-lg mb-1">Test Different Traveler Roles</h2>
        <p className="text-xs text-muted-foreground mb-4">
          Click any seeded traveler below to instantly inspect Organizer permissions, Pending Join Approvals, Private Flock Invitations, and Compatibility Matching (password: <code className="px-1 py-0.5 rounded bg-secondary">FlockDemo123!</code>).
        </p>

        <div className="space-y-2.5">
          {demoUsers.map((du) => {
            const isCurrent = user?.id === du.id;
            return (
              <button
                key={du.id}
                type="button"
                disabled={submitting}
                onClick={() => handleQuickDemoLogin(du.email)}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition ${
                  isCurrent
                    ? 'border-[#005445] bg-[#E5F76D]/20 dark:border-[#E5F76D]'
                    : 'border-border hover:bg-secondary/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img src={du.avatar_url} alt={du.full_name} className="h-10 w-10 rounded-full bg-secondary" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground flex items-center gap-1.5 truncate">
                      {du.full_name}
                      {du.is_verified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-primary shrink-0" />}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {du.home_city} · {du.preferred_travel_style}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-accent dark:text-primary shrink-0">
                  <UserCheck className="h-3.5 w-3.5" />
                  {isCurrent ? 'Active' : 'Switch'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
