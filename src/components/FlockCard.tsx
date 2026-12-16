import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Lock, MapPin, ShieldCheck, Sparkles, Users } from 'lucide-react';
import type { FlockSummary } from '@shared/types';
import { formatDateRange, formatINR, StatusBadge } from './ui';

export function FlockCard({ flock }: { flock: FlockSummary }) {
  const capacityPct = Math.min(100, Math.round((flock.current_members / flock.max_members) * 100));

  return (
    <Link
      to={`/flocks/${flock.id}`}
      data-slot="card"
      className="group flex flex-col rounded-xl border border-border bg-card overflow-hidden shadow-subtle hover:shadow-medium transition-all duration-200 hover:-translate-y-0.5"
    >
      <div className="relative h-48 w-full overflow-hidden bg-muted">
        <img
          src={flock.cover_image_url}
          alt={flock.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />

        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/60 text-white backdrop-blur-sm">
            {flock.travel_category}
          </span>
          {flock.visibility === 'private' && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold bg-amber-500/90 text-black">
              <Lock className="h-3 w-3" /> Private
            </span>
          )}
        </div>

        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {flock.compatibility_score !== null && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#E5F76D] text-[#003B30] shadow-sm">
              <Sparkles className="h-3 w-3" /> {flock.compatibility_score}% Match
            </span>
          )}
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/85 flex items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E5F76D]" />
              {flock.destination}
              {typeof flock.distance_km === 'number' && (
                <span className="ml-1 text-[11px] text-[#E5F76D]">({flock.distance_km} km away)</span>
              )}
            </p>
          </div>
          {flock.user_membership_status !== 'not_joined' && <StatusBadge status={flock.user_membership_status} />}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 gap-3">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-accent dark:text-primary">
              {flock.travel_style}
            </span>
            <span className="text-xs font-bold text-foreground">{formatINR(flock.estimated_budget)} / person</span>
          </div>
          <h3 className="font-display font-bold text-base text-card-foreground line-clamp-1 group-hover:text-accent dark:group-hover:text-primary transition-colors">
            {flock.name}
          </h3>
        </div>

        <div className="space-y-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-accent dark:text-primary" />
            <span>{formatDateRange(flock.departure_date, flock.return_date)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span>Starts from {flock.starting_location}</span>
          </div>
        </div>

        <div className="pt-1">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <Users className="h-3.5 w-3.5 text-accent dark:text-primary" />
              {flock.current_members} / {flock.max_members} members
            </span>
            <span className="text-[11px] text-muted-foreground">
              {flock.remaining_seats > 0 ? `${flock.remaining_seats} seats left` : 'Full'}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-accent dark:bg-primary transition-all"
              style={{ width: `${capacityPct}%` }}
            />
          </div>
        </div>

        <div className="mt-auto pt-3 border-t border-border flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={flock.organizer.avatar_url}
              alt={flock.organizer.full_name}
              className="h-7 w-7 rounded-full border border-border bg-secondary object-cover"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground truncate flex items-center gap-1">
                {flock.organizer.full_name}
                {flock.organizer.is_verified && (
                  <span title="WingPass Verified" className="inline-flex shrink-0">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-primary" />
                  </span>
                )}
              </p>
              <p className="text-[10px] text-muted-foreground">Flock Organizer</p>
            </div>
          </div>

          <span className="text-xs font-bold px-3 py-1.5 rounded-lg bg-primary text-primary-foreground group-hover:opacity-90 transition">
            {flock.user_membership_status === 'joined' ? 'Open Space' : 'Explore'}
          </span>
        </div>
      </div>
    </Link>
  );
}
