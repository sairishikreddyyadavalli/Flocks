import { Router } from 'express';
import { execute, queryAll, queryOne, runTransaction } from '../db';
import {
  generateId,
  getActiveFlockRole,
  requireAuth,
  requireFlockMember,
  sanitizePlainText,
  type AuthenticatedRequest,
} from '../auth';
import { createExpenseSchema } from '../../shared/schemas';
import { computeFlockBalances } from '../services/compatibility';

const router = Router();

router.get('/flocks/:flockId/expenses', requireAuth, requireFlockMember, (req, res) => {
  const flockId = String(req.params.flockId);
  const expenseRows = queryAll<Record<string, unknown>>(
    `SELECT e.*, u.full_name AS paid_by_name
     FROM flock_expenses e
     JOIN users u ON u.id = e.paid_by_user_id
     WHERE e.flock_id = ?
     ORDER BY e.expense_date DESC, e.created_at DESC`,
    [flockId],
  );

  const expenses = expenseRows.map((exp) => {
    const splits = queryAll<Record<string, unknown>>(
      `SELECT s.*, u.full_name
       FROM flock_expense_splits s
       JOIN users u ON u.id = s.user_id
       WHERE s.expense_id = ?`,
      [String(exp.id)],
    );
    return {
      ...exp,
      amount: Number(exp.amount),
      splits: splits.map((s) => ({
        user_id: s.user_id,
        full_name: s.full_name,
        share_amount: Number(s.share_amount),
        is_settled: Boolean(s.is_settled),
      })),
    };
  });

  const balances = computeFlockBalances(flockId);
  const totalSpend = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

  res.json({ expenses, balances, total_spend: Number(totalSpend.toFixed(2)) });
});

router.post('/flocks/:flockId/expenses', requireAuth, requireFlockMember, (req, res) => {
  const flockId = String(req.params.flockId);
  const parsed = createExpenseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid expense data' });
    return;
  }
  const d = parsed.data;
  const id = generateId('exp');
  const now = new Date().toISOString();
  const uniqueSplitUsers = Array.from(new Set(d.split_among_user_ids));
  const perPerson = Number((d.amount / uniqueSplitUsers.length).toFixed(2));

  runTransaction(() => {
    execute(
      `INSERT INTO flock_expenses (id, flock_id, title, category, amount, paid_by_user_id, expense_date, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        flockId,
        sanitizePlainText(d.title),
        d.category,
        d.amount,
        d.paid_by_user_id,
        d.expense_date,
        sanitizePlainText(d.notes),
        now,
        now,
      ],
    );

    uniqueSplitUsers.forEach((uid, idx) => {
      // Adjust rounding drift on last participant
      const share =
        idx === uniqueSplitUsers.length - 1
          ? Number((d.amount - perPerson * (uniqueSplitUsers.length - 1)).toFixed(2))
          : perPerson;
      const isSettled = uid === d.paid_by_user_id ? 1 : 0;
      execute(
        `INSERT INTO flock_expense_splits (id, expense_id, user_id, share_amount, is_settled, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [generateId('spl'), id, uid, share, isSettled, now],
      );
    });
  });

  res.status(201).json({ id });
});

router.post('/flocks/:flockId/expenses/:expenseId/settle', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const expenseId = String(req.params.expenseId);
  const targetUserId = typeof req.body?.user_id === 'string' ? req.body.user_id : req.user!.id;
  execute(
    `UPDATE flock_expense_splits SET is_settled = 1, updated_at = ? WHERE expense_id = ? AND user_id = ?`,
    [new Date().toISOString(), expenseId, targetUserId],
  );
  res.json({ settled: true });
});

router.delete('/flocks/:flockId/expenses/:expenseId', requireAuth, requireFlockMember, (req: AuthenticatedRequest, res) => {
  const flockId = String(req.params.flockId);
  const expenseId = String(req.params.expenseId);
  const exp = queryOne<{ paid_by_user_id: string }>(
    'SELECT paid_by_user_id FROM flock_expenses WHERE id = ? AND flock_id = ?',
    [expenseId, flockId],
  );
  if (!exp) {
    res.status(404).json({ error: 'Expense not found' });
    return;
  }
  const role = getActiveFlockRole(flockId, req.user!.id);
  if (exp.paid_by_user_id !== req.user!.id && role !== 'owner' && role !== 'admin') {
    res.status(403).json({ error: 'Only the payer or Flock owner/admin can delete this expense.' });
    return;
  }
  execute('DELETE FROM flock_expenses WHERE id = ?', [expenseId]);
  res.json({ deleted: true });
});

export default router;
