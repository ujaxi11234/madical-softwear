import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Eye, CheckCircle2, ArrowLeft, Printer, RotateCcw, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { clearDraft, loadDraft, saveDraft } from '../utils/draftStorage';
import { formatKarachiDate, formatKarachiDateTime, formatPKR, getKarachiTodayISO } from '../utils/formatters';
import {
  EmptyState,
  Modal,
  PageHeader,
  SearchInput,
  StatusText,
} from '../components/ui/CommonUI';
import type { PaymentMethod, Purchase, PurchaseDraftState } from '../types/pharmacy';

interface DraftPOItem {
  medicine_id: string;
  batch_number: string;
  expiry_date: string;
  quantity: number;
  purchase_price: number;
  selling_price: number;
}

export const PurchasesPage: React.FC = () => {
  const { snapshot, user, navigate, notify, updateSnapshot, appendAudit } = useStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(getKarachiTodayISO());
  const [discountAmount, setDiscountAmount] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [attachmentName, setAttachmentName] = useState('');
  const [notes, setNotes] = useState('');
  const [receiveImmediately, setReceiveImmediately] = useState(true);
  const [items, setItems] = useState<DraftPOItem[]>([]);
  const [operationId, setOperationId] = useState<string>(() => crypto.randomUUID());
  const [recoveredDraft, setRecoveredDraft] = useState<PurchaseDraftState | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadDraft<PurchaseDraftState>('purchase_draft')
      .then((draft) => {
        if (mounted && draft && draft.items.length > 0) {
          setRecoveredDraft(draft);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!modalOpen || items.length === 0) return;
    const payload: PurchaseDraftState = {
      draft_key: 'purchase_draft',
      operation_id: operationId,
      supplier_id: supplierId,
      supplier_invoice_number: supplierInvoiceNo,
      purchase_date: purchaseDate,
      discount_amount: discountAmount,
      tax_amount: taxAmount,
      paid_amount: paidAmount,
      payment_method: paymentMethod,
      notes,
      receive_immediately: receiveImmediately,
      items,
      updated_at: new Date().toISOString(),
    };
    void saveDraft(payload).catch(() => {});
  }, [
    modalOpen,
    operationId,
    supplierId,
    supplierInvoiceNo,
    purchaseDate,
    discountAmount,
    taxAmount,
    paidAmount,
    paymentMethod,
    notes,
    receiveImmediately,
    items,
  ]);

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    return snapshot.purchases.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.purchase_number.toLowerCase().includes(q) ||
        p.supplier_invoice_number.toLowerCase().includes(q) ||
        (p.supplier_name || '').toLowerCase().includes(q)
      );
    });
  }, [snapshot, query, statusFilter]);

  const openNewModal = () => {
    if (!snapshot) return;
    setOperationId(crypto.randomUUID());
    setSupplierId(snapshot.suppliers[0]?.id || '');
    setSupplierInvoiceNo('');
    setPurchaseDate(getKarachiTodayISO());
    setDiscountAmount(0);
    setTaxAmount(0);
    setPaidAmount(0);
    setAttachmentName('');
    setNotes('');
    setItems([
      {
        medicine_id: snapshot.medicines[0]?.id || '',
        batch_number: '',
        expiry_date: '',
        quantity: 20,
        purchase_price: 0,
        selling_price: 0,
      },
    ]);
    setModalOpen(true);
  };

  const handleRestoreDraft = () => {
    if (!recoveredDraft) return;
    setOperationId(recoveredDraft.operation_id || crypto.randomUUID());
    setSupplierId(recoveredDraft.supplier_id);
    setSupplierInvoiceNo(recoveredDraft.supplier_invoice_number);
    setPurchaseDate(recoveredDraft.purchase_date);
    setDiscountAmount(recoveredDraft.discount_amount);
    setTaxAmount(recoveredDraft.tax_amount);
    setPaidAmount(recoveredDraft.paid_amount);
    setPaymentMethod(recoveredDraft.payment_method);
    setNotes(recoveredDraft.notes);
    setReceiveImmediately(recoveredDraft.receive_immediately);
    setItems(recoveredDraft.items);
    setRecoveredDraft(null);
    setModalOpen(true);
    notify('info', 'Interrupted purchase draft recovered.');
  };

  const handleDiscardDraft = async () => {
    setRecoveredDraft(null);
    await clearDraft('purchase_draft').catch(() => {});
  };

  const subtotal = items.reduce((s, it) => s + it.quantity * it.purchase_price, 0);
  const totalAmount = Math.max(0, subtotal - discountAmount + taxAmount);

  const handleSubmitPO = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const now = new Date().toISOString();
      const poId = `pur-${Date.now()}`;
      const poNum = `PO-${new Date().getFullYear()}-${String((snapshot?.purchases.length || 0) + 13).padStart(4, '0')}`;
      const supplier = snapshot?.suppliers.find((s) => s.id === supplierId);
      const poItems = items.map((it, idx) => {
        const med = snapshot?.medicines.find((m) => m.id === it.medicine_id);
        return {
          id: `pi-${Date.now()}-${idx}`,
          purchase_id: poId,
          medicine_id: it.medicine_id,
          medicine_name: med?.medicine_name || 'Medicine',
          batch_number: it.batch_number,
          expiry_date: it.expiry_date,
          quantity: it.quantity,
          purchase_price: it.purchase_price,
          selling_price: it.selling_price,
          discount_amount: 0,
          tax_amount: 0,
          line_total: Number((it.quantity * it.purchase_price).toFixed(2)),
        };
      });
      const outstanding = Math.max(0, totalAmount - paidAmount);

      updateSnapshot((prev) => {
        const newBatches = receiveImmediately
          ? poItems.map((it, idx) => ({
              id: `batch-${Date.now()}-${idx}`,
              medicine_id: it.medicine_id,
              supplier_id: supplierId,
              purchase_id: poId,
              batch_number: it.batch_number,
              purchase_date: purchaseDate,
              expiry_date: it.expiry_date,
              received_quantity: it.quantity,
              remaining_quantity: it.quantity,
              purchase_price: it.purchase_price,
              selling_price: it.selling_price,
              status: 'active' as const,
              location_rack: 'Main Rack',
              created_at: now,
              updated_at: now,
            }))
          : [];
        const newPo: Purchase = {
          id: poId,
          purchase_number: poNum,
          operation_id: operationId,
          supplier_id: supplierId,
          supplier_name: supplier?.supplier_name || 'Supplier',
          supplier_invoice_number: supplierInvoiceNo,
          purchase_date: purchaseDate,
          status: receiveImmediately ? 'received' : 'draft',
          subtotal,
          discount_amount: discountAmount,
          tax_amount: taxAmount,
          total_amount: totalAmount,
          paid_amount: paidAmount,
          outstanding_balance: outstanding,
          invoice_attachment_name: attachmentName || null,
          notes: notes || null,
          items: poItems,
          created_by: user?.id || 'usr-admin-1',
          received_by: receiveImmediately ? user?.id || 'usr-admin-1' : null,
          received_at: receiveImmediately ? now : null,
          created_at: now,
        };
        return {
          ...prev,
          purchases: [newPo, ...prev.purchases],
          batches: [...newBatches, ...prev.batches],
          suppliers: prev.suppliers.map((s) =>
            s.id === supplierId && receiveImmediately
              ? { ...s, current_balance: Number((s.current_balance + outstanding).toFixed(2)) }
              : s
          ),
          payments:
            paidAmount > 0
              ? [
                  {
                    id: `pay-${Date.now()}`,
                    reference_number: `PAY-${Date.now().toString().slice(-6)}`,
                    payment_date: now,
                    direction: 'out',
                    payment_type: 'supplier_payment',
                    payment_method: paymentMethod,
                    amount: paidAmount,
                    sale_id: null,
                    purchase_id: poId,
                    customer_id: null,
                    supplier_id: supplierId,
                    expense_id: null,
                    party_name: supplier?.supplier_name || 'Supplier',
                    notes: `Purchase ${poNum}`,
                    created_by: user?.id || 'usr-admin-1',
                    created_at: now,
                  },
                  ...prev.payments,
                ]
              : prev.payments,
        };
      });
      appendAudit('CREATE_PURCHASE', 'purchases', poId, { poNum, totalAmount });
      await clearDraft('purchase_draft').catch(() => {});
      setRecoveredDraft(null);
      notify('success', receiveImmediately ? `Purchase ${poNum} received and batch stock updated.` : `Purchase draft ${poNum} saved.`);
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Purchase Management"
        subtitle="Manage supplier purchase orders, draft receiving, and batch stock-in"
        actions={
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Purchase
          </button>
        }
      />

      {recoveredDraft && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              <strong>Interrupted Purchase Order draft found</strong> ({recoveredDraft.items.length} item(s) · saved{' '}
              {formatKarachiDateTime(recoveredDraft.updated_at)}).
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="rounded-md bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
            >
              Recover Draft
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="rounded-md border border-amber-300 bg-white px-2.5 py-1.5 font-medium text-amber-800 hover:bg-amber-100"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search PO #, supplier invoice #, or supplier..." className="flex-1 min-w-[220px]" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs">
          <option value="all">All Statuses</option>
          <option value="draft">Draft (Pending Receive)</option>
          <option value="received">Received</option>
          <option value="returned">Returned</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-5 w-5" />}
          title="No purchase orders recorded"
          description="Create a purchase draft or receive a supplier invoice to add medicine batches."
          action={
            <button type="button" onClick={openNewModal} className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">
              Create Purchase
            </button>
          }
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">PO #</th>
                  <th className="px-4 py-2.5">Supplier</th>
                  <th className="px-4 py-2.5">Supplier Inv #</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Paid</th>
                  <th className="px-4 py-2.5 text-right">Due</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-semibold text-sky-700">{p.purchase_number}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{p.supplier_name}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{p.supplier_invoice_number}</td>
                    <td className="px-4 py-2.5 font-mono">{formatKarachiDate(p.purchase_date)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{formatPKR(p.total_amount, sym)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatPKR(p.paid_amount, sym)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-700">{formatPKR(p.outstanding_balance, sym)}</td>
                    <td className="px-4 py-2.5">
                      <StatusText
                        tone={p.status === 'received' ? 'success' : p.status === 'draft' ? 'warning' : 'danger'}
                        label={p.status}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => navigate('purchase-details', { id: p.id })}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Supplier Purchase" maxWidth="max-w-4xl">
        <form onSubmit={handleSubmitPO} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Supplier *</label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs"
              >
                {snapshot.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.supplier_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Supplier Invoice # *</label>
              <input
                required
                type="text"
                placeholder="e.g. MP-88291"
                value={supplierInvoiceNo}
                onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Purchase Date</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-xs"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">Medicine & Batch Items</span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    {
                      medicine_id: snapshot.medicines[0]?.id || '',
                      batch_number: '',
                      expiry_date: '',
                      quantity: 10,
                      purchase_price: 0,
                      selling_price: 0,
                    },
                  ])
                }
                className="text-xs font-medium text-sky-600 hover:underline"
              >
                + Add Item Row
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center rounded border border-slate-200 p-2 text-xs bg-slate-50">
                  <select
                    value={item.medicine_id}
                    onChange={(e) =>
                      setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, medicine_id: e.target.value } : it)))
                    }
                    className="col-span-3 h-8 rounded border border-slate-200 bg-white px-2"
                  >
                    {snapshot.medicines.filter((m) => !m.is_archived).map((m) => (
                      <option key={m.id} value={m.id}>{m.medicine_name}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Batch #"
                    value={item.batch_number}
                    onChange={(e) =>
                      setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, batch_number: e.target.value } : it)))
                    }
                    className="col-span-2 h-8 rounded border border-slate-200 bg-white px-2 font-mono"
                  />
                  <input
                    required
                    type="date"
                    value={item.expiry_date}
                    onChange={(e) =>
                      setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, expiry_date: e.target.value } : it)))
                    }
                    className="col-span-2 h-8 rounded border border-slate-200 bg-white px-2"
                  />
                  <input
                    required
                    type="number"
                    min={1}
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) =>
                      setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, quantity: Number(e.target.value) } : it)))
                    }
                    className="col-span-1 h-8 rounded border border-slate-200 bg-white px-2 font-mono"
                  />
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Cost"
                    value={item.purchase_price}
                    onChange={(e) =>
                      setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, purchase_price: Number(e.target.value) } : it)))
                    }
                    className="col-span-2 h-8 rounded border border-slate-200 bg-white px-2 font-mono"
                  />
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Sell"
                    value={item.selling_price}
                    onChange={(e) =>
                      setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, selling_price: Number(e.target.value) } : it)))
                    }
                    className="col-span-2 h-8 rounded border border-slate-200 bg-white px-2 font-mono"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs text-slate-600 mb-1">Discount ({sym})</label>
              <input type="number" min={0} step="0.01" value={discountAmount} onChange={(e) => setDiscountAmount(Number(e.target.value))} className="h-9 w-full rounded border border-slate-200 px-2 font-mono text-xs" />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Tax ({sym})</label>
              <input type="number" min={0} step="0.01" value={taxAmount} onChange={(e) => setTaxAmount(Number(e.target.value))} className="h-9 w-full rounded border border-slate-200 px-2 font-mono text-xs" />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Paid Amount ({sym})</label>
              <input type="number" min={0} step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(Number(e.target.value))} className="h-9 w-full rounded border border-slate-200 px-2 font-mono text-xs" />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Payment Method</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className="h-9 w-full rounded border border-slate-200 bg-white px-2 text-xs">
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-600 mb-1">Supplier Invoice Attachment Ref</label>
              <input
                type="file"
                onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
                className="text-xs text-slate-600"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 pt-4 cursor-pointer">
              <input
                type="checkbox"
                checked={receiveImmediately}
                onChange={(e) => setReceiveImmediately(e.target.checked)}
                className="rounded border-slate-300 text-sky-600"
              />
              Receive Stock Immediately (unchecked saves as Draft)
            </label>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-3">
            <div className="font-mono text-sm font-bold text-slate-900">
              Total: {formatPKR(totalAmount, sym)}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700">
                {submitting ? 'Saving...' : receiveImmediately ? 'Receive Purchase' : 'Save Draft'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const PurchaseDetailsPage: React.FC<{ purchaseId?: string }> = ({ purchaseId }) => {
  const { snapshot, user, navigate, notify, updateSnapshot, appendAudit } = useStore();
  const [returnReason, setReturnReason] = useState('');
  const [returnModal, setReturnModal] = useState(false);

  if (!snapshot) return null;
  const po: Purchase | undefined = snapshot.purchases.find((p) => p.id === purchaseId);
  if (!po) {
    return (
      <EmptyState
        icon={<Truck className="h-5 w-5" />}
        title="Purchase not found"
        description="The requested purchase record could not be located."
        action={<button type="button" onClick={() => navigate('purchases')} className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">Back</button>}
      />
    );
  }

  const sym = snapshot.settings.currency_symbol || 'Rs.';

  const handleReceive = () => {
    const nowISO = new Date().toISOString();
    updateSnapshot((prev) => {
      const existingBatchKeys = new Set(prev.batches.map((b) => `${b.medicine_id}:${b.batch_number}`));
      const addedBatches = [...prev.batches];
      const addedMovements = [...prev.stockMovements];

      for (const it of po.items) {
        const key = `${it.medicine_id}:${it.batch_number}`;
        if (existingBatchKeys.has(key)) {
          const idx = addedBatches.findIndex((b) => b.medicine_id === it.medicine_id && b.batch_number === it.batch_number);
          if (idx >= 0) {
            const cur = addedBatches[idx];
            addedBatches[idx] = {
              ...cur,
              received_quantity: cur.received_quantity + it.quantity,
              remaining_quantity: cur.remaining_quantity + it.quantity,
              status: 'active',
              updated_at: nowISO,
            };
          }
        } else {
          const newBatchId = `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          addedBatches.unshift({
            id: newBatchId,
            medicine_id: it.medicine_id,
            batch_number: it.batch_number,
            expiry_date: it.expiry_date,
            purchase_price: it.purchase_price,
            selling_price: it.selling_price,
            received_quantity: it.quantity,
            remaining_quantity: it.quantity,
            supplier_id: po.supplier_id,
            purchase_id: po.id,
            purchase_date: nowISO.slice(0, 10),
            location_rack: null,
            status: 'active',
            created_at: nowISO,
            updated_at: nowISO,
          });
          addedMovements.unshift({
            id: `sm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            medicine_id: it.medicine_id,
            medicine_name: it.medicine_name,
            batch_id: newBatchId,
            batch_number: it.batch_number,
            movement_type: 'purchase_receive',
            quantity_change: it.quantity,
            quantity_before: 0,
            quantity_after: it.quantity,
            reference_type: 'purchase',
            reference_id: po.id,
            reason: `Received PO ${po.purchase_number}`,
            performed_by: user?.id || 'usr-admin-1',
            performed_by_name: user?.full_name || 'Muhammad Ali',
            created_at: nowISO,
          });
        }
      }

      return {
        ...prev,
        purchases: prev.purchases.map((p) => (p.id === po.id ? { ...p, status: 'received', received_at: nowISO } : p)),
        batches: addedBatches,
        stockMovements: addedMovements,
      };
    });
    appendAudit('purchase.received', 'purchases', po.id, { purchase_number: po.purchase_number });
    notify('success', `Purchase ${po.purchase_number} received into batch inventory.`);
  };

  const handleReturn = (e: React.FormEvent) => {
    e.preventDefault();
    const nowISO = new Date().toISOString();
    updateSnapshot((prev) => {
      const updatedBatches = prev.batches.map((b) => {
        const matched = po.items.find((it) => it.medicine_id === b.medicine_id && it.batch_number === b.batch_number);
        if (!matched) return b;
        const nextQty = Math.max(0, b.remaining_quantity - matched.quantity);
        return { ...b, remaining_quantity: nextQty, status: nextQty <= 0 ? ('depleted' as const) : b.status, updated_at: nowISO };
      });
      const updatedSuppliers = prev.suppliers.map((sup) =>
        sup.id === po.supplier_id
          ? { ...sup, current_balance: Math.max(0, Number((sup.current_balance - po.outstanding_balance).toFixed(2))) }
          : sup
      );
      return {
        ...prev,
        purchases: prev.purchases.map((p) =>
          p.id === po.id ? { ...p, status: 'returned', outstanding_balance: 0, notes: returnReason } : p
        ),
        batches: updatedBatches,
        suppliers: updatedSuppliers,
      };
    });
    appendAudit('purchase.returned', 'purchases', po.id, { purchase_number: po.purchase_number, reason: returnReason });
    notify('success', `Purchase ${po.purchase_number} returned to supplier.`);
    setReturnModal(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Purchase ${po.purchase_number}`}
        subtitle={`Supplier: ${po.supplier_name} · Invoice: ${po.supplier_invoice_number} · Date: ${formatKarachiDate(po.purchase_date)}`}
        actions={
          <>
            <button type="button" onClick={() => navigate('purchases')} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 no-print">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 no-print">
              <Printer className="h-3.5 w-3.5" />
              Print Record
            </button>
            {po.status === 'draft' && (
              <button type="button" onClick={handleReceive} className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 no-print">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Receive Stock Now
              </button>
            )}
            {po.status === 'received' && (
              <button type="button" onClick={() => setReturnModal(true)} className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 no-print">
                <RotateCcw className="h-3.5 w-3.5" />
                Return to Supplier
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Amount</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums">{formatPKR(po.total_amount, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Paid</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">{formatPKR(po.paid_amount, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Outstanding</div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">{formatPKR(po.outstanding_balance, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Status</div>
          <div className="mt-2">
            <StatusText tone={po.status === 'received' ? 'success' : po.status === 'draft' ? 'warning' : 'danger'} label={po.status.toUpperCase()} />
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Medicine</th>
              <th className="px-4 py-2.5">Batch #</th>
              <th className="px-4 py-2.5">Expiry</th>
              <th className="px-4 py-2.5 text-right">Qty</th>
              <th className="px-4 py-2.5 text-right">Purchase Price</th>
              <th className="px-4 py-2.5 text-right">Selling Price</th>
              <th className="px-4 py-2.5 text-right">Line Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {po.items.map((it) => (
              <tr key={it.id}>
                <td className="px-4 py-2.5 font-medium text-slate-900">{it.medicine_name}</td>
                <td className="px-4 py-2.5 font-mono">{it.batch_number}</td>
                <td className="px-4 py-2.5 font-mono">{it.expiry_date}</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums">{it.quantity}</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatPKR(it.purchase_price, sym)}</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatPKR(it.selling_price, sym)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{formatPKR(it.line_total, sym)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={returnModal} onClose={() => setReturnModal(false)} title={`Return Purchase ${po.purchase_number}`}>
        <form onSubmit={handleReturn} className="space-y-4">
          <p className="text-xs text-slate-600">
            Returning deducts remaining batch stock and reverses outstanding supplier payable.
          </p>
          <input
            required
            type="text"
            placeholder="Return reason (e.g. near expiry / damaged shipment)"
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReturnModal(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white">Confirm Return</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
