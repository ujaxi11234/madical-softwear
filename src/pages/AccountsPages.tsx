import React, { useMemo, useState } from 'react';
import { Plus, Landmark, CheckCircle2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatKarachiDateTime, formatPKR, getKarachiTodayISO } from '../utils/formatters';
import { Modal, PageHeader, StatusText } from '../components/ui/CommonUI';
import type { PaymentMethod } from '../types/pharmacy';

export const AccountsPage: React.FC = () => {
  const { snapshot, navigate } = useStore();

  const summary = useMemo(() => {
    if (!snapshot) return null;
    const activeSales = snapshot.sales.filter((s) => s.payment_status !== 'cancelled');
    const grossSales = activeSales.reduce((s, x) => s + x.total_amount, 0);
    const totalDiscounts = activeSales.reduce((s, x) => s + x.discount_amount, 0);
    const totalCOGS = activeSales.reduce(
      (s, sale) => s + sale.items.reduce((cs, it) => cs + it.unit_cost * it.quantity, 0),
      0
    );
    const totalReturns = snapshot.salesReturns.reduce((s, r) => s + r.refund_amount, 0);
    const totalPostedExpenses = snapshot.expenses
      .filter((e) => e.status === 'posted')
      .reduce((s, e) => s + e.amount, 0);

    const grossProfit = grossSales - totalCOGS - totalReturns;
    const netProfit = grossProfit - totalPostedExpenses;

    const cashIn = snapshot.payments
      .filter((p) => p.direction === 'in' && p.payment_method === 'cash')
      .reduce((s, p) => s + p.amount, 0);
    const cashOut = snapshot.payments
      .filter((p) => p.direction === 'out' && p.payment_method === 'cash')
      .reduce((s, p) => s + p.amount, 0);
    const cardTotal = snapshot.payments
      .filter((p) => p.direction === 'in' && p.payment_method === 'card')
      .reduce((s, p) => s + p.amount, 0);
    const otherElectronic = snapshot.payments
      .filter((p) => p.direction === 'in' && (p.payment_method === 'bank_transfer' || p.payment_method === 'mobile_wallet'))
      .reduce((s, p) => s + p.amount, 0);

    const creditSales = activeSales.reduce((s, x) => s + x.outstanding_balance, 0);
    const receivables = snapshot.customers.reduce((s, c) => s + c.current_balance, 0);
    const payables = snapshot.suppliers.reduce((s, sup) => s + sup.current_balance, 0);

    return {
      grossSales,
      totalDiscounts,
      totalCOGS,
      totalReturns,
      totalPostedExpenses,
      grossProfit,
      netProfit,
      netCashBalance: cashIn - cashOut,
      cardTotal,
      otherElectronic,
      creditSales,
      receivables,
      payables,
    };
  }, [snapshot]);

  if (!snapshot || !summary) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Accounts & Financial Summary"
        subtitle="True accounting ledger using batch-level purchase costs, returns, discounts, and expenses"
        actions={
          <>
            <button type="button" onClick={() => navigate('cashbook')} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
              Open Cashbook
            </button>
            <button type="button" onClick={() => navigate('daily-closing')} className="rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700">
              Daily Cash Closing
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Sales Revenue</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums">{formatPKR(summary.grossSales, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Batch Cost of Goods (COGS)</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-700 tabular-nums">{formatPKR(summary.totalCOGS, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Gross Profit (After Returns)</div>
          <div className="mt-1 font-mono text-lg font-bold text-sky-700 tabular-nums">{formatPKR(summary.grossProfit, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Net Profit (After Expenses)</div>
          <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${summary.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
            {formatPKR(summary.netProfit, sym)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2.5 text-xs">
          <h2 className="font-display text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Landmark className="h-4 w-4 text-sky-600" />
            Channel Breakdown
          </h2>
          <div className="flex justify-between py-1.5 border-b border-slate-100">
            <span className="text-slate-600">Net Cash Drawer Balance</span>
            <span className="font-mono font-semibold tabular-nums">{formatPKR(summary.netCashBalance, sym)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100">
            <span className="text-slate-600">Card Receipts</span>
            <span className="font-mono font-semibold tabular-nums">{formatPKR(summary.cardTotal, sym)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100">
            <span className="text-slate-600">Bank Transfer / Mobile Wallet</span>
            <span className="font-mono font-semibold tabular-nums">{formatPKR(summary.otherElectronic, sym)}</span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-slate-600">Posted Operational Expenses</span>
            <span className="font-mono font-semibold text-red-700 tabular-nums">-{formatPKR(summary.totalPostedExpenses, sym)}</span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2.5 text-xs">
          <h2 className="font-display text-sm font-semibold text-slate-900 mb-3">Receivables & Payables</h2>
          <div className="flex justify-between py-1.5 border-b border-slate-100">
            <span className="text-slate-600">Customer Receivables (Credit Due)</span>
            <span className="font-mono font-semibold text-amber-700 tabular-nums">{formatPKR(summary.receivables, sym)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100">
            <span className="text-slate-600">Supplier Payables (Due to Distributors)</span>
            <span className="font-mono font-semibold text-red-700 tabular-nums">{formatPKR(summary.payables, sym)}</span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100">
            <span className="text-slate-600">Sales Returns Issued</span>
            <span className="font-mono font-semibold tabular-nums">{formatPKR(summary.totalReturns, sym)}</span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-slate-600">Discounts Granted</span>
            <span className="font-mono font-semibold tabular-nums">{formatPKR(summary.totalDiscounts, sym)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const CashbookPage: React.FC = () => {
  const { snapshot, user, navigate, notify, updateSnapshot, appendAudit } = useStore();
  const [directionFilter, setDirectionFilter] = useState<'all' | 'in' | 'out'>('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [entryForm, setEntryForm] = useState({
    direction: 'in' as 'in' | 'out',
    amount: 0,
    payment_method: 'cash' as PaymentMethod,
    notes: '',
  });

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.payments.filter((p) => {
      if (directionFilter !== 'all' && p.direction !== directionFilter) return false;
      if (methodFilter !== 'all' && p.payment_method !== methodFilter) return false;
      return true;
    });
  }, [snapshot, directionFilter, methodFilter]);

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const payId = `pay-${Date.now()}`;
    updateSnapshot((prev) => ({
      ...prev,
      payments: [
        {
          id: payId,
          reference_number: `CSH-${Date.now().toString().slice(-6)}`,
          payment_date: now,
          direction: entryForm.direction,
          payment_type: entryForm.direction === 'in' ? 'cash_in' : 'cash_out',
          payment_method: entryForm.payment_method,
          amount: entryForm.amount,
          sale_id: null,
          purchase_id: null,
          customer_id: null,
          supplier_id: null,
          expense_id: null,
          party_name: entryForm.notes,
          notes: entryForm.notes,
          created_by: user?.id || 'usr-admin-1',
          created_at: now,
        },
        ...prev.payments,
      ],
    }));
    appendAudit('CASHBOOK_ENTRY', 'payments', payId, entryForm);
    notify('success', `Cash ${entryForm.direction === 'in' ? 'In' : 'Out'} entry recorded.`);
    setModalOpen(false);
  };

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Cashbook & Payment Ledger"
        subtitle="Chronological ledger of all Cash In, Cash Out, Sales, Collections, Supplier Payments, and Refunds"
        actions={
          <>
            <button type="button" onClick={() => navigate('daily-closing')} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
              Daily Cash Closing
            </button>
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700">
              <Plus className="h-3.5 w-3.5" />
              Cash In / Out Entry
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <select value={directionFilter} onChange={(e) => setDirectionFilter(e.target.value as typeof directionFilter)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs">
          <option value="all">All Directions</option>
          <option value="in">Cash / Money In (+)</option>
          <option value="out">Cash / Money Out (-)</option>
        </select>
        <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs">
          <option value="all">All Payment Methods</option>
          <option value="cash">Cash</option>
          <option value="card">Card</option>
          <option value="bank_transfer">Bank Transfer</option>
          <option value="mobile_wallet">Mobile Wallet</option>
        </select>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Ref #</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5">Party / Notes</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.slice(0, 100).map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono font-medium text-slate-700">{p.reference_number}</td>
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{formatKarachiDateTime(p.payment_date)}</td>
                  <td className="px-4 py-2 capitalize">{p.payment_type.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-2 text-slate-700">{p.party_name || p.notes || '—'}</td>
                  <td className="px-4 py-2 capitalize text-slate-600">{p.payment_method.replace('_', ' ')}</td>
                  <td className={`px-4 py-2 text-right font-mono font-semibold tabular-nums ${p.direction === 'in' ? 'text-emerald-700' : 'text-red-700'}`}>
                    {p.direction === 'in' ? '+' : '-'}{formatPKR(p.amount, sym)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Cashbook Adjustment">
        <form onSubmit={handleSaveEntry} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
              <select value={entryForm.direction} onChange={(e) => setEntryForm({ ...entryForm, direction: e.target.value as 'in' | 'out' })} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
                <option value="in">Cash In (+)</option>
                <option value="out">Cash Out (-)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount ({sym}) *</label>
              <input required min={1} step="0.01" type="number" value={entryForm.amount} onChange={(e) => setEntryForm({ ...entryForm, amount: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
            <select value={entryForm.payment_method} onChange={(e) => setEntryForm({ ...entryForm, payment_method: e.target.value as PaymentMethod })} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description / Reason *</label>
            <input required value={entryForm.notes} onChange={(e) => setEntryForm({ ...entryForm, notes: e.target.value })} placeholder="e.g. Opening register float / Owner deposit" className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">Save Entry</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const DailyClosingPage: React.FC = () => {
  const { snapshot, user, notify, updateSnapshot, appendAudit } = useStore();
  const [closingDate, setClosingDate] = useState(getKarachiTodayISO());
  const [openingCash, setOpeningCash] = useState(0);
  const [countedCash, setCountedCash] = useState(0);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const preview = useMemo(() => {
    if (!snapshot) return null;
    const dayPayments = snapshot.payments.filter(
      (p) => p.payment_date.slice(0, 10) === closingDate && p.payment_method === 'cash'
    );
    const cashSales = dayPayments.filter((p) => p.payment_type === 'sale_payment').reduce((s, p) => s + p.amount, 0);
    const collections = dayPayments.filter((p) => p.payment_type === 'customer_collection').reduce((s, p) => s + p.amount, 0);
    const otherIn = dayPayments.filter((p) => p.payment_type === 'cash_in' || p.payment_type === 'purchase_refund').reduce((s, p) => s + p.amount, 0);
    const cashExp = dayPayments.filter((p) => p.payment_type === 'expense').reduce((s, p) => s + p.amount, 0);
    const refunds = dayPayments.filter((p) => p.payment_type === 'sale_refund').reduce((s, p) => s + p.amount, 0);
    const supPay = dayPayments.filter((p) => p.payment_type === 'supplier_payment').reduce((s, p) => s + p.amount, 0);
    const otherOut = dayPayments.filter((p) => p.payment_type === 'cash_out').reduce((s, p) => s + p.amount, 0);
    const expected = openingCash + cashSales + collections + otherIn - cashExp - refunds - supPay - otherOut;
    return { cashSales, collections, otherIn, cashExp, refunds, supPay, otherOut, expected };
  }, [snapshot, closingDate, openingCash]);

  const handleCloseDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview) return;
    setSubmitting(true);
    try {
      const now = new Date().toISOString();
      const closeId = `dc-${Date.now()}`;
      updateSnapshot((prev) => ({
        ...prev,
        dailyClosings: [
          {
            id: closeId,
            closing_date: closingDate,
            opening_cash: openingCash,
            cash_sales: preview.cashSales,
            customer_collections: preview.collections,
            other_cash_in: preview.otherIn,
            cash_expenses: preview.cashExp,
            cash_refunds: preview.refunds,
            supplier_cash_payments: preview.supPay,
            other_cash_out: preview.otherOut,
            expected_cash: preview.expected,
            counted_cash: countedCash,
            variance: Number((countedCash - preview.expected).toFixed(2)),
            notes: notes || null,
            closed_by: user?.id || 'usr-admin-1',
            closed_by_name: user?.full_name || 'Muhammad Ali',
            closed_at: now,
          },
          ...prev.dailyClosings,
        ],
      }));
      appendAudit('DAILY_CLOSING', 'daily_closings', closeId, { closingDate, countedCash });
      notify('success', `Daily cash closing finalized for ${closingDate}.`);
    } finally {
      setSubmitting(false);
    }
  };

  if (!snapshot || !preview) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily Cash Closing"
        subtitle="Reconcile physical drawer cash against system cash sales, collections, refunds, and cash expenses"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form onSubmit={handleCloseDay} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-900">Finalize Closing Register</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Closing Date</label>
              <input type="date" value={closingDate} onChange={(e) => setClosingDate(e.target.value)} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Opening Float ({sym})</label>
              <input type="number" min={0} step="0.01" value={openingCash} onChange={(e) => setOpeningCash(Number(e.target.value))} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
            </div>
          </div>

          <div className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex justify-between"><span>+ Cash Sales</span><span className="font-mono">{formatPKR(preview.cashSales, sym)}</span></div>
            <div className="flex justify-between"><span>+ Customer Collections</span><span className="font-mono">{formatPKR(preview.collections, sym)}</span></div>
            <div className="flex justify-between"><span>+ Other Cash In</span><span className="font-mono">{formatPKR(preview.otherIn, sym)}</span></div>
            <div className="flex justify-between text-red-700"><span>- Cash Expenses</span><span className="font-mono">{formatPKR(preview.cashExp, sym)}</span></div>
            <div className="flex justify-between text-red-700"><span>- Cash Refunds</span><span className="font-mono">{formatPKR(preview.refunds, sym)}</span></div>
            <div className="flex justify-between text-red-700"><span>- Supplier Cash Payments</span><span className="font-mono">{formatPKR(preview.supPay, sym)}</span></div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-slate-900">
              <span>Expected Drawer Cash</span>
              <span className="font-mono">{formatPKR(preview.expected, sym)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Actual Counted Cash ({sym}) *</label>
              <input required type="number" min={0} step="0.01" value={countedCash} onChange={(e) => setCountedCash(Number(e.target.value))} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Variance</label>
              <div className={`flex h-9 items-center font-mono text-sm font-bold ${countedCash - preview.expected === 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                {formatPKR(countedCash - preview.expected, sym)}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Closing Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
          </div>

          <button type="submit" disabled={submitting} className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#0B1F3B] py-2.5 text-xs font-semibold text-white hover:bg-[#132f57]">
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? 'Finalizing...' : 'Submit Daily Cash Closing'}
          </button>
        </form>

        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold">Closing History</div>
          <div className="divide-y divide-slate-100 text-xs">
            {snapshot.dailyClosings.length === 0 ? (
              <div className="p-8 text-center text-slate-400">No daily closings recorded yet.</div>
            ) : (
              snapshot.dailyClosings.map((dc) => (
                <div key={dc.id} className="p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-semibold text-slate-900">{dc.closing_date}</div>
                    <div className="text-[11px] text-slate-500">
                      Closed by {dc.closed_by_name} · Expected: {formatPKR(dc.expected_cash, sym)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-slate-900">{formatPKR(dc.counted_cash, sym)}</div>
                    <StatusText
                      tone={dc.variance === 0 ? 'success' : 'warning'}
                      label={`Var: ${formatPKR(dc.variance, sym)}`}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
