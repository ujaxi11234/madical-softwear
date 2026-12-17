import React, { useMemo, useState } from 'react';
import { Plus, Eye, ArrowLeft, Banknote, Building2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { exportToCSV, formatKarachiDate, formatPKR } from '../utils/formatters';
import { EmptyState, Modal, PageHeader, SearchInput } from '../components/ui/CommonUI';
import type { PaymentMethod, Supplier } from '../types/pharmacy';

export const SuppliersPage: React.FC = () => {
  const { snapshot, navigate, notify, updateSnapshot, appendAudit } = useStore();
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState({
    supplier_name: '',
    company_name: '',
    contact_person: '',
    phone: '',
    email: '',
    address: '',
    tax_number: '',
    opening_balance: 0,
  });

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    return snapshot.suppliers.filter((s) =>
      !q
        ? true
        : s.supplier_name.toLowerCase().includes(q) ||
          (s.company_name || '').toLowerCase().includes(q) ||
          s.phone.includes(q)
    );
  }, [snapshot, query]);

  const openModal = (sup?: Supplier) => {
    if (sup) {
      setEditing(sup);
      setForm({
        supplier_name: sup.supplier_name,
        company_name: sup.company_name || '',
        contact_person: sup.contact_person || '',
        phone: sup.phone,
        email: sup.email || '',
        address: sup.address || '',
        tax_number: sup.tax_number || '',
        opening_balance: sup.opening_balance,
      });
    } else {
      setEditing(null);
      setForm({
        supplier_name: '',
        company_name: '',
        contact_person: '',
        phone: '',
        email: '',
        address: '',
        tax_number: '',
        opening_balance: 0,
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
        suppliers: prev.suppliers.map((s) =>
          s.id === editing.id
            ? {
                ...s,
                supplier_name: form.supplier_name,
                company_name: form.company_name || null,
                contact_person: form.contact_person || null,
                phone: form.phone,
                email: form.email || null,
                address: form.address || null,
                tax_number: form.tax_number || null,
              }
            : s
        ),
      }));
      appendAudit('UPDATE_SUPPLIER', 'suppliers', editing.id, { name: form.supplier_name });
      notify('success', `Updated supplier ${form.supplier_name}.`);
    } else {
      const supId = `sup-${Date.now()}`;
      updateSnapshot((prev) => ({
        ...prev,
        suppliers: [
          {
            id: supId,
            supplier_name: form.supplier_name,
            company_name: form.company_name || null,
            contact_person: form.contact_person || null,
            phone: form.phone,
            email: form.email || null,
            address: form.address || null,
            tax_number: form.tax_number || null,
            opening_balance: form.opening_balance,
            current_balance: form.opening_balance,
            is_active: true,
            created_at: now,
          },
          ...prev.suppliers,
        ],
      }));
      appendAudit('CREATE_SUPPLIER', 'suppliers', supId, { name: form.supplier_name });
      notify('success', `Added supplier ${form.supplier_name}.`);
    }
    setModalOpen(false);
  };

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Suppliers & Distributors"
        subtitle="Manage pharmaceutical distributors, NTN records, and payable balances"
        actions={
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Supplier
          </button>
        }
      />

      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search suppliers by name, company, or phone..." className="max-w-md" />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No suppliers found"
          description="Add a pharmaceutical distributor to record purchases and manage payables."
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Supplier / Company</th>
                  <th className="px-4 py-2.5">Contact</th>
                  <th className="px-4 py-2.5">Tax / NTN</th>
                  <th className="px-4 py-2.5 text-right">Current Payable</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{s.supplier_name}</div>
                      <div className="text-[11px] text-slate-500">{s.company_name || s.address || '—'}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div>{s.phone}</div>
                      <div className="text-[11px] text-slate-500">{s.contact_person || s.email || ''}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{s.tax_number || '—'}</td>
                    <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${s.current_balance > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
                      {formatPKR(s.current_balance, sym)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button type="button" onClick={() => openModal(s)} className="text-xs font-medium text-slate-600 hover:text-sky-700">
                          Edit
                        </button>
                        <button type="button" onClick={() => navigate('supplier-details', { id: s.id })} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Supplier' : 'Add Supplier'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Supplier Name *</label>
              <input required value={form.supplier_name} onChange={(e) => setForm({ ...form, supplier_name: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Company Name</label>
              <input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Contact Person</label>
              <input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone *</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NTN / Tax #</label>
              <input value={form.tax_number} onChange={(e) => setForm({ ...form, tax_number: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
            </div>
            {!editing && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Opening Payable ({sym})</label>
                <input type="number" min={0} step="0.01" value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
            )}
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700">Save Supplier</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const SupplierDetailsPage: React.FC<{ supplierId?: string }> = ({ supplierId }) => {
  const { snapshot, user, navigate, notify, updateSnapshot, appendAudit } = useStore();
  const [payModal, setPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payNotes, setPayNotes] = useState('');

  if (!snapshot) return null;
  const sup = snapshot.suppliers.find((s) => s.id === supplierId);
  if (!sup) {
    return (
      <EmptyState
        icon={<Building2 className="h-5 w-5" />}
        title="Supplier not found"
        description="The requested supplier record could not be located."
        action={<button type="button" onClick={() => navigate('suppliers')} className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">Back</button>}
      />
    );
  }

  const sym = snapshot.settings.currency_symbol || 'Rs.';
  const purchases = snapshot.purchases.filter((p) => p.supplier_id === sup.id);
  const payments = snapshot.payments.filter((p) => p.supplier_id === sup.id);

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    updateSnapshot((prev) => ({
      ...prev,
      suppliers: prev.suppliers.map((s) =>
        s.id === sup.id ? { ...s, current_balance: Math.max(0, Number((s.current_balance - payAmount).toFixed(2))) } : s
      ),
      payments: [
        {
          id: `pay-${Date.now()}`,
          reference_number: `SUP-${Date.now().toString().slice(-6)}`,
          payment_date: now,
          direction: 'out',
          payment_type: 'supplier_payment',
          payment_method: payMethod,
          amount: payAmount,
          sale_id: null,
          purchase_id: null,
          customer_id: null,
          supplier_id: sup.id,
          expense_id: null,
          party_name: sup.supplier_name,
          notes: payNotes || 'Supplier balance settlement',
          created_by: user?.id || 'usr-admin-1',
          created_at: now,
        },
        ...prev.payments,
      ],
    }));
    appendAudit('SUPPLIER_PAYMENT', 'suppliers', sup.id, { amount: payAmount });
    notify('success', `Recorded supplier payment of ${formatPKR(payAmount, sym)}.`);
    setPayModal(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={sup.supplier_name}
        subtitle={`${sup.company_name || ''} · Tel: ${sup.phone} · NTN: ${sup.tax_number || 'N/A'}`}
        actions={
          <>
            <button type="button" onClick={() => navigate('suppliers')} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  `supplier_statement_${sup.supplier_name}`,
                  ['Date', 'Type', 'Reference', 'Amount', 'Notes'],
                  [
                    ...purchases.map((p) => [p.purchase_date, 'Purchase', p.purchase_number, p.total_amount, p.supplier_invoice_number]),
                    ...payments.map((pay) => [pay.payment_date.slice(0, 10), 'Payment', pay.reference_number, -pay.amount, pay.notes || '']),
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
                setPayAmount(sup.current_balance);
                setPayModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Banknote className="h-3.5 w-3.5" />
              Record Payment
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Outstanding Balance</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">{formatPKR(sup.current_balance, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Purchases</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums">{purchases.length}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Payments Made</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
            {formatPKR(payments.reduce((s, p) => s + p.amount, 0), sym)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold">Purchase History</div>
          <div className="divide-y divide-slate-100 text-xs">
            {purchases.length === 0 ? (
              <div className="p-6 text-center text-slate-400">No purchases yet.</div>
            ) : (
              purchases.map((p) => (
                <div key={p.id} onClick={() => navigate('purchase-details', { id: p.id })} className="flex justify-between px-4 py-2.5 cursor-pointer hover:bg-slate-50">
                  <div>
                    <div className="font-mono font-semibold text-sky-700">{p.purchase_number}</div>
                    <div className="text-[11px] text-slate-500">Inv: {p.supplier_invoice_number} · {formatKarachiDate(p.purchase_date)}</div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-semibold">{formatPKR(p.total_amount, sym)}</div>
                    <div className="text-[11px] text-amber-700">Due: {formatPKR(p.outstanding_balance, sym)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold">Payment History</div>
          <div className="divide-y divide-slate-100 text-xs">
            {payments.length === 0 ? (
              <div className="p-6 text-center text-slate-400">No payments made yet.</div>
            ) : (
              payments.map((p) => (
                <div key={p.id} className="flex justify-between px-4 py-2.5">
                  <div>
                    <div className="font-mono font-semibold text-slate-900">{p.reference_number}</div>
                    <div className="text-[11px] text-slate-500">{p.payment_method} · {formatKarachiDate(p.payment_date)}</div>
                  </div>
                  <div className="font-mono font-semibold text-emerald-700 tabular-nums">{formatPKR(p.amount, sym)}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <Modal open={payModal} onClose={() => setPayModal(false)} title={`Pay Supplier — ${sup.supplier_name}`}>
        <form onSubmit={handlePayment} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Amount ({sym}) *</label>
            <input required min={1} step="0.01" type="number" value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Method</label>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="card">Card</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">Submit Payment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
