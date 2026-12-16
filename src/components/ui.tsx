import React from 'react';
import { AlertCircle, Compass, Loader2 } from 'lucide-react';

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function formatDateRange(start: string, end: string): string {
  const s = new Date(`${start}T00:00:00`);
  const e = new Date(`${end}T00:00:00`);
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  const year = e.getFullYear();
  return `${s.toLocaleDateString('en-IN', opts)} – ${e.toLocaleDateString('en-IN', opts)}, ${year}`;
}

export function LoadingState({ label = 'Loading Flocks...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
      <Loader2 className="h-7 w-7 animate-spin text-accent dark:text-primary" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center max-w-lg mx-auto my-8">
      <AlertCircle className="h-7 w-7 text-destructive mx-auto mb-2" />
      <p className="text-sm font-medium text-destructive mb-3">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-accent text-accent-foreground hover:opacity-90"
        >
          Try Again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center max-w-lg mx-auto my-6">
      <div className="h-11 w-11 rounded-full bg-secondary flex items-center justify-center mx-auto mb-3 text-accent dark:text-primary">
        <Compass className="h-5 w-5" />
      </div>
      <h3 className="text-base font-bold text-foreground mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground mb-4">{description}</p>
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    joined: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    full: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
    closed: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400',
    completed: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
    draft: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
    open: 'bg-[#E5F76D] text-[#003B30]',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide ${
        styles[status] || 'bg-secondary text-secondary-foreground'
      }`}
    >
      {status.replace('_', ' ')}
    </span>
  );
}
