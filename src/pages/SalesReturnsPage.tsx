import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatKarachiDateTime, formatPKR } from '../utils/formatters';
import { PageHeader, SearchInput, StatusText } from '../components/ui/CommonUI';

export const SalesReturnsPage: React.FC<{ initialSaleId?: string }> = ({ initialSaleId }) => {
  const { snapshot, user, notify, updateSnapshot, appendAudit } = useStore();
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [selectedSaleId, setSelectedSaleId] = useState(initialSaleId || '');
  const [refundMethod, setRefundMethod] = useState<'cash' | 'card' | 'credit_adjustment' | 'bank_transfer'>('cash');
  const [reason, setReason] = useState('');
  const [itemSelections, setItemSelections] = useState<
    Record<string, { qty: number; condition: 'resellable' | 'damaged' | 'expired' }>
  >({});
  const [submitting, setSubmitting] = useState(false);

  const matchingSales = useMemo(() => {
    if (!snapshot) return [];
    const q = invoiceSearch.trim().toLowerCase();
    return snapshot.sales
      .filter((s) => s.payment_status !== 'cancelled' && !s.is_provisional_offline)
      .filter((s) => !q || s.invoice_number.toLowerCase().includes(q) || s.customer_name.toLowerCase().includes(q))
      .slice(0, 15);
  }, [snapshot, invoiceSearch]);

  const selectedSale = snapshot?.sales.find((s) => s.id === selectedSaleId) || null;

  const returnedQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!snapshot || !selectedSale) return map;
    for (const r of snapshot.salesReturns.filter((ret) => ret.sale_id === selectedSale.id)) {
      for (const ri of r.items) {
        map.set(ri.sale_item_id, (map.get(ri.sale_item_id) || 0) + ri.quantity);
      }
    }
    return map;
  }, [snapshot, selectedSale]);

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSale) return;
    const items = Object.entries(itemSelections)
      .filter(([, val]) => val.qty > 0)
      .map(([sale_item_id, val]) => ({
        sale_item_id,
        quantity: val.qty,
        condition: val.condition,
      }));
    if (items.length === 0) {
      notify('error', 'Specify return quantity for at least one item.');
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date().toISOString();
      const returnId = `ret-${Date.now()}`;
      const returnItems = items.map((it, idx) => {
        const si = selectedSale.items.find((x) => x.id === it.sale_item_id)!;
        const unitRefund = si.quantity > 0 ? si.line_total / si.quantity : si.unit_price;
        return {
          id: `ri-${Date.now()}-${idx}`,
          return_id: returnId,
          sale_item_id: si.id,
          medicine_id: si.medicine_id,
          batch_id: si.batch_id,
          medicine_name: si.medicine_name,
          batch_number: si.batch_number,
          quantity: it.quantity,
          unit_refund: unitRefund,
          line_total: Number((unitRefund * it.quantity).toFixed(2)),
          condition: it.condition,
          restocked: it.condition === 'resellable',
        };
      });
      const refundAmount = returnItems.reduce((s, r) => s + r.line_total, 0);
      const returnNumber = `RET-${new Date().getFullYear()}-${String((snapshot?.salesReturns.length || 0) + 1).padStart(4, '0')}`;

      updateSnapshot((prev) => {
        const nextBatches = prev.batches.map((b) => {
          const restock = returnItems.filter((ri) => ri.batch_id === b.id && ri.restocked);
          if (restock.length === 0) return b;
          const add = restock.reduce((s, ri) => s + ri.quantity, 0);
          return {
            ...b,
            remaining_quantity: b.remaining_quantity + add,
            status: 'active' as const,
            updated_at: now,
          };
        });
        return {
          ...prev,
          batches: nextBatches,
          salesReturns: [
            {
              id: returnId,
              return_number: returnNumber,
              sale_id: selectedSale.id,
              invoice_number: selectedSale.invoice_number,
              customer_id: selectedSale.customer_id,
              customer_name: selectedSale.customer_name,
              return_date: now,
              refund_method: refundMethod,
              refund_amount: refundAmount,
              reason,
              items: returnItems,
              approved_by: user?.id || 'usr-admin-1',
              approved_by_name: user?.full_name || 'Muhammad Ali',
              created_by: user?.id || 'usr-admin-1',
              created_at: now,
            },
            ...prev.salesReturns,
          ],
          payments: [
            {
              id: `pay-${Date.now()}`,
              reference_number: `REF-${Date.now().toString().slice(-6)}`,
              payment_date: now,
              direction: 'out',
              payment_type: 'sale_refund',
              payment_method: refundMethod,
              amount: refundAmount,
              sale_id: selectedSale.id,
              purchase_id: null,
              customer_id: selectedSale.customer_id,
              supplier_id: null,
              expense_id: null,
              party_name: selectedSale.customer_name,
              notes: `Sales return ${returnNumber}`,
              created_by: user?.id || 'usr-admin-1',
              created_at: now,
            },
            ...prev.payments,
          ],
        };
      });
      appendAudit('SALES_RETURN', 'sales_returns', returnId, { returnNumber, refundAmount });
      notify('success', `Sales return ${returnNumber} processed and refund ledger updated.`);
      setSelectedSaleId('');
      setItemSelections({});
      setReason('');
    } finally {
      setSubmitting(false);
    }
  };

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Returns & Refunds"
        subtitle="Process authorized returns against original invoices. Damaged or expired items are quarantined, never restocked."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Return Form */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-900">Process New Return</h2>
          <SearchInput
            value={invoiceSearch}
            onChange={setInvoiceSearch}
            placeholder="Search original invoice # or customer..."
          />
          <select
            value={selectedSaleId}
            onChange={(e) => {
              setSelectedSaleId(e.target.value);
              setItemSelections({});
            }}
            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs"
          >
            <option value="">Select Original Invoice...</option>
            {matchingSales.map((s) => (
              <option key={s.id} value={s.id}>
                {s.invoice_number} — {s.customer_name} ({formatPKR(s.total_amount, sym)})
              </option>
            ))}
          </select>

          {selectedSale && (
            <form onSubmit={handleSubmitReturn} className="space-y-4">
              <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                {selectedSale.items.map((si) => {
                  const alreadyReturned = returnedQtyMap.get(si.id) || 0;
                  const maxQty = Math.max(0, si.quantity - alreadyReturned);
                  const cur = itemSelections[si.id] || { qty: 0, condition: 'resellable' };
                  return (
                    <div key={si.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">{si.medicine_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          Batch {si.batch_number} · Sold: {si.quantity} · Returnable: {maxQty}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={maxQty}
                          disabled={maxQty === 0}
                          value={cur.qty}
                          onChange={(e) =>
                            setItemSelections((prev) => ({
                              ...prev,
                              [si.id]: { ...cur, qty: Math.min(maxQty, Math.max(0, Number(e.target.value) || 0)) },
                            }))
                          }
                          className="h-8 w-16 rounded border border-slate-200 px-2 text-center font-mono text-xs"
                        />
                        <select
                          value={cur.condition}
                          onChange={(e) =>
                            setItemSelections((prev) => ({
                              ...prev,
                              [si.id]: { ...cur, condition: e.target.value as 'resellable' | 'damaged' | 'expired' },
                            }))
                          }
                          className="h-8 rounded border border-slate-200 bg-white px-2 text-xs"
                        >
                          <option value="resellable">Resellable (Restock)</option>
                          <option value="damaged">Damaged (Quarantine)</option>
                          <option value="expired">Expired (Quarantine)</option>
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Refund Method</label>
                  <select
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value as typeof refundMethod)}
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs"
                  >
                    <option value="cash">Cash Refund</option>
                    <option value="card">Card Reversal</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="credit_adjustment">Customer Credit Adjustment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Return Reason *</label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Doctor changed prescription"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-200 px-3 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-[#0B1F3B] py-2.5 text-xs font-semibold text-white hover:bg-[#132f57] disabled:opacity-50"
              >
                {submitting ? 'Processing Return...' : 'Approve & Process Sales Return'}
              </button>
            </form>
          )}
        </div>

        {/* Return History */}
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold text-slate-900">
            Sales Return History
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {snapshot.salesReturns.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <RotateCcw className="mx-auto mb-2 h-5 w-5 text-slate-300" />
                No sales returns recorded yet.
              </div>
            ) : (
              snapshot.salesReturns.map((ret) => (
                <div key={ret.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-sky-700">
                      {ret.return_number} · Inv {ret.invoice_number}
                    </span>
                    <span className="font-mono font-bold text-red-700 tabular-nums">
                      -{formatPKR(ret.refund_amount, sym)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {ret.customer_name} · {ret.refund_method.replace('_', ' ')} · {formatKarachiDateTime(ret.return_date)}
                  </div>
                  <div className="text-slate-700">Reason: {ret.reason}</div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {ret.items.map((ri) => (
                      <StatusText
                        key={ri.id}
                        tone={ri.restocked ? 'success' : 'warning'}
                        label={`${ri.medicine_name} ×${ri.quantity} (${ri.restocked ? 'Restocked' : ri.condition})`}
                      />
                    ))}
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
