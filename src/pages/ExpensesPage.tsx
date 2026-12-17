import React, { useMemo, useState } from 'react';
import { Plus, Edit3, Trash2, Download, Wallet } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { exportToCSV, formatKarachiDate, formatPKR, getKarachiTodayISO } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, SearchInput, StatusText } from '../components/ui/CommonUI';
import type { Expense, PaymentMethod } from '../types/pharmacy';

export const ExpensesPage: React.FC = () => {
  const { snapshot, user, notify, updateSnapshot, appendAudit } = useStore();
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState(getKarachiTodayISO().slice(0, 7));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState({
    title: '',
    category_name: 'Rent',
    amount: 0,
    payment_method: 'cash' as PaymentMethod,
    expense_date: getKarachiTodayISO(),
    status: 'posted' as 'draft' | 'posted',
    description: '',
    receipt_attachment_name: '',
  });

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    return snapshot.expenses.filter((e) => {
      if (catFilter !== 'all' && e.category_name !== catFilter) return false;
      if (monthFilter && !e.expense_date.startsWith(monthFilter)) return false;
      if (!q) return true;
      return e.title.toLowerCase().includes(q) || e.category_name.toLowerCase().includes(q);
    });
  }, [snapshot, query, catFilter, monthFilter]);

  const openModal = (exp?: Expense) => {
    if (exp) {
      setEditing(exp);
      setForm({
        title: exp.title,
        category_name: exp.category_name,
        amount: exp.amount,
        payment_method: exp.payment_method,
        expense_date: exp.expense_date,
        status: exp.status,
        description: exp.description || '',
        receipt_attachment_name: exp.receipt_attachment_name || '',
      });
    } else {
      setEditing(null);
      setForm({
        title: '',
        category_name: snapshot?.expenseCategories[0]?.name || 'Rent',
        amount: 0,
        payment_method: 'cash',
        expense_date: getKarachiTodayISO(),
        status: 'posted',
        description: '',
        receipt_attachment_name: '',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    if (editing) {
      updateSnapshot((prev) => ({
        ...prev,
        expenses: prev.expenses.map((ex) =>
          ex.id === editing.id ? { ...ex, ...form, updated_at: now } : ex
        ),
      }));
      appendAudit('UPDATE_EXPENSE', 'expenses', editing.id, { title: form.title });
      notify('success', `Expense "${form.title}" updated.`);
    } else {
      const expId = `exp-${Date.now()}`;
      updateSnapshot((prev) => ({
        ...prev,
        expenses: [
          {
            id: expId,
            title: form.title,
            category_id: prev.expenseCategories.find((c) => c.name === form.category_name)?.id || null,
            category_name: form.category_name,
            amount: form.amount,
            payment_method: form.payment_method,
            expense_date: form.expense_date,
            status: form.status,
            description: form.description || null,
            receipt_attachment_name: form.receipt_attachment_name || null,
            created_by: user?.id || 'usr-admin-1',
            created_by_name: user?.full_name || 'Muhammad Ali',
            created_at: now,
            updated_at: now,
          },
          ...prev.expenses,
        ],
        payments:
          form.status === 'posted'
            ? [
                {
                  id: `pay-${Date.now()}`,
                  reference_number: `EXP-${Date.now().toString().slice(-6)}`,
                  payment_date: now,
                  direction: 'out',
                  payment_type: 'expense',
                  payment_method: form.payment_method,
                  amount: form.amount,
                  sale_id: null,
                  purchase_id: null,
                  customer_id: null,
                  supplier_id: null,
                  expense_id: expId,
                  party_name: form.title,
                  notes: form.description || form.category_name,
                  created_by: user?.id || 'usr-admin-1',
                  created_at: now,
                },
                ...prev.payments,
              ]
            : prev.payments,
      }));
      appendAudit('CREATE_EXPENSE', 'expenses', expId, { title: form.title, amount: form.amount });
      notify('success', `Expense "${form.title}" saved.`);
    }
    setModalOpen(false);
  };

  const handleDeleteDraft = async (exp: Expense) => {
    updateSnapshot((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((x) => x.id !== exp.id),
    }));
    appendAudit('DELETE_EXPENSE', 'expenses', exp.id, { title: exp.title });
    notify('success', `Deleted draft expense "${exp.title}".`);
  };

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';
  const totalPosted = filtered.filter((e) => e.status === 'posted').reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Expense Management"
        subtitle="Track operational pharmacy expenses across Rent, Electricity, Salaries, and Utilities"
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  'expenses_report',
                  ['Date', 'Title', 'Category', 'Method', 'Amount', 'Status'],
                  filtered.map((e) => [e.expense_date, e.title, e.category_name, e.payment_method, e.amount.toFixed(2), e.status])
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => openModal()}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Expense
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search expense title..." className="flex-1 min-w-[200px]" />
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs">
          <option value="all">All Categories</option>
          {snapshot.expenseCategories.map((c) => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </select>
        <input type="month" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="h-9 rounded-md border border-slate-200 px-3 text-xs" />
        <div className="ml-auto font-mono text-xs font-bold text-slate-900 tabular-nums">
          Total Posted: {formatPKR(totalPosted, sym)}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" />}
          title="No expenses recorded"
          description="Log rent, electricity, staff salaries, and utility expenses for accurate Net Profit reporting."
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Title</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono">{formatKarachiDate(exp.expense_date)}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{exp.title}</td>
                    <td className="px-4 py-2.5 text-slate-600">{exp.category_name}</td>
                    <td className="px-4 py-2.5 capitalize text-slate-600">{exp.payment_method.replace('_', ' ')}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{formatPKR(exp.amount, sym)}</td>
                    <td className="px-4 py-2.5">
                      <StatusText tone={exp.status === 'posted' ? 'success' : 'warning'} label={exp.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => openModal(exp)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700">
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {exp.status === 'draft' && (
                          <button type="button" onClick={() => handleDeleteDraft(exp)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-red-700">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Expense' : 'Record Expense'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Expense Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. LESCO Electricity Bill" className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select value={form.category_name} onChange={(e) => setForm({ ...form, category_name: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
                {snapshot.expenseCategories.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount ({sym}) *</label>
              <input required min={1} step="0.01" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Payment Method</label>
              <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value as PaymentMethod })} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
                <option value="mobile_wallet">Mobile Wallet</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Expense Date</label>
              <input type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'draft' | 'posted' })} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
              <option value="posted">Posted (Deducts from Cashbook/Accounts)</option>
              <option value="draft">Draft (Editable/Deletable)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description / Notes</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-md border border-slate-200 p-2.5 text-xs" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">Save Expense</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
