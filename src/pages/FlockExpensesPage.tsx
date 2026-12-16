import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, Plus, Receipt, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { FlockBalance, FlockExpense, FlockMemberRecord, FlockSummary } from '@shared/types';
import { FlockSubNav } from '@/components/FlockSubNav';
import { EmptyState, ErrorState, LoadingState, formatINR } from '@/components/ui';

export function FlockExpensesPage() {
  const { flockId } = useParams<{ flockId: string }>();
  const { user } = useAuth();
  const [flock, setFlock] = useState<FlockSummary | null>(null);
  const [expenses, setExpenses] = useState<FlockExpense[]>([]);
  const [balances, setBalances] = useState<FlockBalance[]>([]);
  const [totalSpend, setTotalSpend] = useState(0);
  const [members, setMembers] = useState<FlockMemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FlockExpense['category']>('transport');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [splitIds, setSplitIds] = useState<string[]>([]);

  const loadData = async () => {
    if (!flockId) return;
    setLoading(true);
    setError('');
    try {
      const [detail, expRes, memRes] = await Promise.all([
        apiFetch<{ flock: FlockSummary }>(`/flocks/${flockId}`),
        apiFetch<{ expenses: FlockExpense[]; balances: FlockBalance[]; total_spend: number }>(`/flocks/${flockId}/expenses`),
        apiFetch<{ members: FlockMemberRecord[] }>(`/flocks/${flockId}/members`),
      ]);
      setFlock(detail.flock);
      setExpenses(expRes.expenses);
      setBalances(expRes.balances);
      setTotalSpend(expRes.total_spend);
      setMembers(memRes.members);
      if (!paidBy && user) setPaidBy(user.id);
      if (splitIds.length === 0) setSplitIds(memRes.members.map((m) => m.user_id));
    } catch (err: any) {
      setError(err.message || 'Shared expenses are restricted to active Flock members.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [flockId, user?.id]);

  const toggleSplitMember = (uid: string) => {
    setSplitIds((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flockId) return;
    await apiFetch(`/flocks/${flockId}/expenses`, {
      method: 'POST',
      body: JSON.stringify({
        title,
        category,
        amount: Number(amount),
        paid_by_user_id: paidBy || user!.id,
        expense_date: expenseDate,
        notes,
        split_among_user_ids: splitIds,
      }),
    });
    setTitle('');
    setAmount('');
    setNotes('');
    setShowAdd(false);
    await loadData();
  };

  const settleSplit = async (expenseId: string, userId: string) => {
    await apiFetch(`/flocks/${flockId}/expenses/${expenseId}/settle`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId }),
    });
    await loadData();
  };

  const deleteExpense = async (expenseId: string) => {
    await apiFetch(`/flocks/${flockId}/expenses/${expenseId}`, { method: 'DELETE' });
    await loadData();
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground mb-4">Sign in as a Flock member to manage shared trip expenses.</p>
        <Link to="/auth" className="px-5 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-bold">Sign In</Link>
      </div>
    );
  }

  if (loading) return <LoadingState label="Calculating trip balances..." />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div>
      {flock && <FlockSubNav flockId={flock.id} flockName={flock.name} isMember={true} />}

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display font-extrabold text-2xl">Shared Trip Expense Tracker</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Track group spend, split costs transparently, and view balances (settlement ledger only — no real payment processing).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E5F76D] text-[#003B30] text-xs font-extrabold self-start"
          >
            <Plus className="h-4 w-4" /> Add Expense
          </button>
        </div>

        {/* Summary & Member Balances */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#005445] text-white p-5">
            <p className="text-xs text-white/75">Total Group Spend</p>
            <p className="font-display font-extrabold text-2xl text-[#E5F76D] mt-1">{formatINR(totalSpend)}</p>
            <p className="text-[11px] text-white/75 mt-1">{expenses.length} recorded expenses</p>
          </div>
          {balances.map((b) => (
            <div key={b.user_id} className="rounded-2xl border border-border bg-card p-4 space-y-1">
              <div className="flex items-center gap-2">
                <img src={b.avatar_url} alt={b.full_name} className="h-7 w-7 rounded-full" />
                <span className="text-xs font-bold truncate">{b.full_name}</span>
              </div>
              <p className="text-[11px] text-muted-foreground">Paid: {formatINR(b.total_paid)}</p>
              <p
                className={`text-sm font-extrabold ${
                  b.net_balance > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : b.net_balance < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-foreground'
                }`}
              >
                {b.net_balance > 0
                  ? `+${formatINR(b.net_balance)} (owed to them)`
                  : b.net_balance < 0
                  ? `${formatINR(b.net_balance)} (owes group)`
                  : 'Settled'}
              </p>
            </div>
          ))}
        </div>

        {showAdd && (
          <form onSubmit={handleAddExpense} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-subtle">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Expense Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Xplorwing Innova Outstation Toll"
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FlockExpense['category'])}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                >
                  <option value="transport">Transport</option>
                  <option value="stay">Stay</option>
                  <option value="food">Food</option>
                  <option value="activities">Activities</option>
                  <option value="gear">Gear</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Amount (₹)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Paid By</label>
                <select
                  value={paidBy}
                  onChange={(e) => setPaidBy(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                >
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>{m.user.full_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional receipt notes"
                  className="w-full px-3 py-2 rounded-lg border border-input bg-background text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Split Equally Among ({splitIds.length} selected)</label>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => (
                  <button
                    key={m.user_id}
                    type="button"
                    onClick={() => toggleSplitMember(m.user_id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                      splitIds.includes(m.user_id)
                        ? 'bg-[#E5F76D] text-[#003B30] border-[#005445]'
                        : 'border-border text-muted-foreground'
                    }`}
                  >
                    {m.user.full_name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs">Cancel</button>
              <button
                type="submit"
                disabled={splitIds.length === 0}
                className="px-5 py-2 rounded-xl bg-accent text-accent-foreground text-xs font-bold"
              >
                Save Expense
              </button>
            </div>
          </form>
        )}

        {/* Expense History */}
        {expenses.length === 0 ? (
          <EmptyState title="No expenses logged yet" description="Add transport, stay, or meal expenses to split evenly among members." />
        ) : (
          <div className="space-y-3">
            {expenses.map((exp) => (
              <div key={exp.id} className="rounded-2xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 rounded-xl bg-secondary flex items-center justify-center text-accent dark:text-primary shrink-0">
                      <Receipt className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold">{exp.title}</h3>
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-secondary">{exp.category}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Paid by <strong>{exp.paid_by_name}</strong> · {exp.expense_date} {exp.notes ? `· ${exp.notes}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-extrabold text-base">{formatINR(exp.amount)}</span>
                    <button
                      type="button"
                      onClick={() => deleteExpense(exp.id)}
                      className="p-1.5 text-muted-foreground hover:text-destructive"
                      title="Delete expense"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-border/60">
                  {exp.splits.map((s) => (
                    <div key={s.user_id} className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-secondary/40 text-xs">
                      <span>{s.full_name}: <strong>{formatINR(s.share_amount)}</strong></span>
                      {s.is_settled ? (
                        <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-bold">
                          <CheckCircle2 className="h-3 w-3" /> Settled
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => settleSplit(exp.id, s.user_id)}
                          className="text-[11px] font-bold text-accent dark:text-primary hover:underline"
                        >
                          Mark Settled
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
