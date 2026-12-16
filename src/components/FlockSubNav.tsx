import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Compass, MessageCircle, MessageSquareText, Receipt, Users } from 'lucide-react';

export function FlockSubNav({ flockId, flockName, isMember }: { flockId: string; flockName: string; isMember: boolean }) {
  const { pathname } = useLocation();
  const tabs = [
    { label: 'Overview', to: `/flocks/${flockId}`, icon: Compass, publicOk: true },
    { label: 'Community Feed', to: `/flocks/${flockId}/community`, icon: MessageSquareText, publicOk: true },
    { label: 'Private Chat', to: `/flocks/${flockId}/chat`, icon: MessageCircle, publicOk: false },
    { label: 'Members', to: `/flocks/${flockId}/members`, icon: Users, publicOk: true },
    { label: 'Events', to: `/flocks/${flockId}/events`, icon: CalendarDays, publicOk: true },
    { label: 'Expenses', to: `/flocks/${flockId}/expenses`, icon: Receipt, publicOk: false },
  ];

  return (
    <div className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-16 z-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-3 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/flocks/discover"
              className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Discover
            </Link>
            <span className="text-border">/</span>
            <h2 className="text-sm sm:text-base font-display font-bold truncate text-foreground">{flockName}</h2>
          </div>
        </div>
        <nav className="flex items-center gap-1 overflow-x-auto pb-2 -mb-px" aria-label="Flock workspace navigation">
          {tabs.map((tab) => {
            const active = pathname === tab.to;
            const Icon = tab.icon;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? 'bg-accent text-accent-foreground dark:bg-primary dark:text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {!tab.publicOk && !isMember && (
                  <span className="text-[10px] opacity-70">(Members)</span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
