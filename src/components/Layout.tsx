import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Compass,
  Feather,
  FolderKanban,
  Mail,
  Menu,
  Moon,
  PlusCircle,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, unreadNotifications, darkMode, toggleDarkMode, logout } = useAuth();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/flocks', label: 'Flocks Home', icon: Feather },
    { to: '/flocks/discover', label: 'Discover', icon: Compass },
    { to: '/flocks/create', label: 'Create Flock', icon: PlusCircle },
    { to: '/my-flocks', label: 'My Flocks', icon: FolderKanban },
    { to: '/flock-invitations', label: 'Invitations', icon: Mail },
  ];

  const isActive = (to: string) => (to === '/flocks' ? pathname === '/flocks' : pathname.startsWith(to));

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top Xplorwing Ecosystem Bar */}
      <div className="bg-[#005445] text-white text-[11px] py-1.5 px-4 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 overflow-x-auto whitespace-nowrap">
            <span className="font-bold text-[#E5F76D]">XPLORWING ECOSYSTEM</span>
            <a href="https://xplorwing.com/experiences" target="_blank" rel="noreferrer" className="hover:text-[#E5F76D] transition">
              Experiences
            </a>
            <a href="https://xplorwing.com/premium-cabs" target="_blank" rel="noreferrer" className="hover:text-[#E5F76D] transition">
              Cabs
            </a>
            <a href="https://xplorwing.com/stays" target="_blank" rel="noreferrer" className="hover:text-[#E5F76D] transition">
              Stays
            </a>
            <span className="text-[#E5F76D] font-semibold">• Flocks Community (Prototype)</span>
          </div>
          <span className="hidden sm:inline text-white/75">Find Your Flock. Explore the World.</span>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-30 h-16 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link to="/flocks" className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 w-9 rounded-xl bg-[#005445] flex items-center justify-center text-[#E5F76D] shadow-subtle">
              <Feather className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display font-extrabold text-lg tracking-tight text-foreground">Xplorwing</span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#E5F76D] text-[#003B30] uppercase">
                  Flocks
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground hidden sm:block -mt-0.5">Travel Tribe & Companion Network</p>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                    isActive(item.to)
                      ? 'bg-secondary text-foreground dark:bg-secondary dark:text-primary'
                      : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className="p-2 rounded-lg border border-border hover:bg-secondary transition text-foreground"
            >
              {darkMode ? <Sun className="h-4 w-4 text-[#E5F76D]" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/flock-notifications"
              aria-label="Flock notifications"
              className="relative p-2 rounded-lg border border-border hover:bg-secondary transition text-foreground"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </Link>

            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to={`/profile/${user.id}`}
                  className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-border hover:bg-secondary transition"
                >
                  <img
                    src={user.avatar_url}
                    alt={user.full_name}
                    className="h-6 w-6 rounded-full bg-secondary object-cover"
                  />
                  <span className="text-xs font-semibold max-w-[110px] truncate">{user.full_name}</span>
                </Link>
                <button
                  onClick={logout}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#E5F76D] text-[#003B30] hover:opacity-90 transition"
              >
                <User className="h-3.5 w-3.5" /> Sign In
              </Link>
            )}

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle menu"
              className="lg:hidden p-2 rounded-lg border border-border text-foreground"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-b border-border bg-background px-4 py-3 space-y-1 shadow-medium">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold ${
                    isActive(item.to) ? 'bg-secondary text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            <div className="pt-2 border-t border-border flex items-center justify-between">
              {user ? (
                <>
                  <Link
                    to={`/profile/${user.id}`}
                    onClick={() => setMobileOpen(false)}
                    className="text-xs font-semibold text-foreground"
                  >
                    Profile: {user.full_name}
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="text-xs font-semibold text-destructive"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center py-2 rounded-lg bg-[#E5F76D] text-[#003B30] text-xs font-bold"
                >
                  Sign In / Switch Demo Traveler
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border bg-card/50 mt-16 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-foreground">Xplorwing Flocks</span>
            <span>·</span>
            <span>"Find Your Flock. Explore the World."</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/flocks/discover" className="hover:text-foreground">Discover</Link>
            <Link to="/flocks/create" className="hover:text-foreground">Start a Flock</Link>
            <Link to="/my-flocks" className="hover:text-foreground">My Flocks</Link>
            <Link to="/auth" className="hover:text-foreground">Demo Accounts</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
