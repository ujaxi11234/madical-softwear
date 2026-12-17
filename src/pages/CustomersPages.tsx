import React, { useMemo, useState } from 'react';
import { Plus, Eye, ArrowLeft, Banknote, Users, Lock } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { exportToCSV, formatKarachiDate, formatPKR } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, SearchInput } from '../components/ui/CommonUI';
import type { Customer, CustomerType, PaymentMethod } from '../types/pharmacy';

export const CustomersPage: React.FC = () => {
  const { snapshot, user, navigate, notify, updateSnapshot, appendAudit } = useStore();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    address: '',
    customer_type: 'regular' as CustomerType,
    opening_balance: 0,
    credit_limit: 10000,
    prescription_notes: '',
    notes: '',
  });

  const canViewRxNotes = user?.role === 'owner' || user?.role === 'pharmacist';

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    return snapshot.customers.filter((c) => {
      if (typeFilter !== 'all' && c.customer_type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.full_name.toLowerCase().includes(q) ||
        (c.phone || '').includes(q) ||
        (c.email || '').toLowerCase().includes(q)
      );
    });
  }, [snapshot, query, typeFilter]);

  const openModal = (cust?: Customer) => {
    if (cust) {
      setEditing(cust);
      setForm({
        full_name: cust.full_name,
        phone: cust.phone || '',
        email: cust.email || '',
        address: cust.address || '',
        customer_type: cust.customer_type,
        opening_balance: cust.opening_balance,
        credit_limit: cust.credit_limit,
        prescription_notes: cust.prescription_notes || '',
        notes: cust.notes || '',
      });
    } else {
      setEditing(null);
      setForm({
        full_name: '',
        phone: '',
        email: '',
        address: '',
        customer_type: 'regular',
        opening_balance: 0,
        credit_limit: 10000,
        prescription_notes: '',
        notes: '',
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
        customers: prev.customers.map((c) =>
          c.id === editing.id
            ? {
                ...c,
                full_name: form.full_name,
                phone: form.phone || null,
                email: form.email || null,
                address: form.address || null,
                customer_type: form.customer_type,
                credit_limit: form.credit_limit,
                prescription_notes: form.prescription_notes || null,
                notes: form.notes || null,
              }
            : c
        ),
      }));
      appendAudit('UPDATE_CUSTOMER', 'customers', editing.id, { full_name: form.full_name });
      notify('success', `Updated customer ${form.full_name}.`);
    } else {
      const custId = `cust-${Date.now()}`;
      updateSnapshot((prev) => ({
        ...prev,
        customers: [
          {
            id: custId,
            full_name: form.full_name,
            phone: form.phone || null,
            email: form.email || null,
            address: form.address || null,
            customer_type: form.customer_type,
            opening_balance: form.opening_balance,
            current_balance: form.opening_balance,
            credit_limit: form.credit_limit,
            prescription_notes: form.prescription_notes || null,
            notes: form.notes || null,
            is_active: true,
            created_at: now,
          },
          ...prev.customers,
        ],
      }));
      appendAudit('CREATE_CUSTOMER', 'customers', custId, { full_name: form.full_name });
      notify('success', `Added customer ${form.full_name}.`);
    }
    setModalOpen(false);
  };

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Customer CRM & Credit Accounts"
        subtitle="Manage patient profiles, credit limits, receivables, and restricted prescription records"
        actions={
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Customer
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search customer name, phone, or email..." className="flex-1 min-w-[220px]" />
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs">
          <option value="all">All Types</option>
          <option value="regular">Regular</option>
          <option value="credit">Credit Account</option>
          <option value="corporate">Corporate / Clinic</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No customers found"
          description="Register customers to manage credit billing, receivables, and purchase history."
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Phone / Address</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Credit Limit</th>
                  <th className="px-4 py-2.5 text-right">Receivable Due</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{c.full_name}</td>
                    <td className="px-4 py-2.5">
                      <div>{c.phone || '—'}</div>
                      <div className="text-[11px] text-slate-500">{c.address || ''}</div>
                    </td>
                    <td className="px-4 py-2.5 capitalize text-slate-600">{c.customer_type.replace('_', ' ')}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatPKR(c.credit_limit, sym)}</td>
                    <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${c.current_balance > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
                      {formatPKR(c.current_balance, sym)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button type="button" onClick={() => openModal(c)} className="text-xs font-medium text-slate-600 hover:text-sky-700">Edit</button>
                        <button type="button" onClick={() => navigate('customer-details', { id: c.id })} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Customer' : 'Add Customer'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Customer Type</label>
              <select value={form.customer_type} onChange={(e) => setForm({ ...form, customer_type: e.target.value as CustomerType })} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
                <option value="regular">Regular</option>
                <option value="credit">Credit</option>
                <option value="corporate">Corporate / Clinic</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Credit Limit ({sym})</label>
              <input type="number" min={0} step="0.01" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
            </div>
            {!editing && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Opening Receivable ({sym})</label>
                <input type="number" min={0} step="0.01" value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
            )}
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            {canViewRxNotes && (
              <div className="col-span-2">
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
                  <Lock className="h-3 w-3 text-slate-400" />
                  Restricted Prescription / Clinical Notes (Pharmacist & Owner only)
                </label>
                <textarea rows={2} value={form.prescription_notes} onChange={(e) => setForm({ ...form, prescription_notes: e.target.value })} className="w-full rounded-md border border-slate-200 p-2.5 text-xs" />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">Save Customer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const CustomerDetailsPage: React.FC<{ customerId?: string }> = ({ customerId }) => {
  const { snapshot, user, navigate, notify, updateSnapshot, appendAudit } = useStore();
  const [collectModal, setCollectModal] = useState(false);
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');

  if (!snapshot) return null;
  const cust = snapshot.customers.find((c) => c.id === customerId);
  if (!cust) {
    return (
      <EmptyState
        icon={<Users className="h-5 w-5" />}
        title="Customer not found"
        description="The requested customer record could not be located."
        action={<button type="button" onClick={() => navigate('customers')} className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">Back</button>}
      />
    );
  }

  const sym = snapshot.settings.currency_symbol || 'Rs.';
  const invoices = snapshot.sales.filter((s) => s.customer_id === cust.id && s.payment_status !== 'cancelled');
  const collections = snapshot.payments.filter((p) => p.customer_id === cust.id && p.payment_type === 'customer_collection');
  const canViewRxNotes = user?.role === 'owner' || user?.role === 'pharmacist';

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    updateSnapshot((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === cust.id ? { ...c, current_balance: Math.max(0, Number((c.current_balance - amount).toFixed(2))) } : c
      ),
      payments: [
        {
          id: `pay-${Date.now()}`,
          reference_number: `COL-${Date.now().toString().slice(-6)}`,
          payment_date: now,
          direction: 'in',
          payment_type: 'customer_collection',
          payment_method: method,
          amount,
          sale_id: null,
          purchase_id: null,
          customer_id: cust.id,
          supplier_id: null,
          expense_id: null,
          party_name: cust.full_name,
          notes: notes || 'Customer credit collection',
          created_by: user?.id || 'usr-admin-1',
          created_at: now,
        },
        ...prev.payments,
      ],
    }));
    appendAudit('CUSTOMER_COLLECTION', 'customers', cust.id, { amount });
    notify('success', `Collected ${formatPKR(amount, sym)} from ${cust.full_name}.`);
    setCollectModal(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={cust.full_name}
        subtitle={`${cust.phone || 'No phone'} · ${cust.address || 'No address'} · Type: ${cust.customer_type}`}
        actions={
          <>
            <button type="button" onClick={() => navigate('customers')} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  `customer_statement_${cust.full_name}`,
                  ['Date', 'Type', 'Reference', 'Amount'],
                  [
                    ...invoices.map((i) => [i.sale_date.slice(0, 10), 'Invoice', i.invoice_number, i.total_amount]),
                    ...collections.map((p) => [p.payment_date.slice(0, 10), 'Collection', p.reference_number, -p.amount]),
                  ]
                )
              }
              className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              Export Statement
            </button>
            <button
              type="button"
              onClick={() => {
                setAmount(cust.current_balance);
                setCollectModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Banknote className="h-3.5 w-3.5" />
              Receive Payment
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Outstanding Receivable</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">{formatPKR(cust.current_balance, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Credit Limit</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{formatPKR(cust.credit_limit, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Invoices</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{invoices.length}</div>
        </div>
      </div>

      {canViewRxNotes && cust.prescription_notes && (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-1">
            <Lock className="h-3.5 w-3.5 text-sky-600" />
            Restricted Prescription / Clinical Notes
          </div>
          <p className="text-xs text-slate-600">{cust.prescription_notes}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold">Invoice History</div>
          <div className="divide-y divide-slate-100 text-xs">
            {invoices.length === 0 ? (
              <div className="p-6 text-center text-slate-400">No invoices yet.</div>
            ) : (
              invoices.map((inv) => (
                <div key={inv.id} onClick={() => navigate('invoice-details', { id: inv.id })} className="flex justify-between px-4 py-2.5 cursor-pointer hover:bg-slate-50">
                  <div>
                    <div className="font-mono font-semibold text-sky-700">{inv.invoice_number}</div>
                    <div className="text-[11px] text-slate-500">{formatKarachiDate(inv.sale_date)}</div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-semibold">{formatPKR(inv.total_amount, sym)}</div>
                    {inv.outstanding_balance > 0 && <div className="text-[11px] text-amber-700">Due: {formatPKR(inv.outstanding_balance, sym)}</div>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold">Collection History</div>
          <div className="divide-y divide-slate-100 text-xs">
            {collections.length === 0 ? (
              <div className="p-6 text-center text-slate-400">No collections recorded.</div>
            ) : (
              collections.map((c) => (
                <div key={c.id} className="flex justify-between px-4 py-2.5">
                  <div>
                    <div className="font-mono font-semibold">{c.reference_number}</div>
                    <div className="text-[11px] text-slate-500">{c.payment_method} · {formatKarachiDate(c.payment_date)}</div>
                  </div>
                  <div className="font-mono font-semibold text-emerald-700 tabular-nums">{formatPKR(c.amount, sym)}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <Modal open={collectModal} onClose={() => setCollectModal(false)} title={`Receive Payment — ${cust.full_name}`}>
        <form onSubmit={handleCollect} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Amount ({sym}) *</label>
            <input required min={1} step="0.01" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
            <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="mobile_wallet">Mobile Wallet</option>
              <option value="card">Card</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCollectModal(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">Record Collection</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
