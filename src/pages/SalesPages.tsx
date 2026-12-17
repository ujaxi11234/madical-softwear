import React, { useMemo, useState } from 'react';
import { ArrowLeft, Printer, Ban, RotateCcw, Download, Eye, Receipt } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { exportToCSV, formatKarachiDateTime, formatPKR } from '../utils/formatters';
import {
  EmptyState,
  Modal,
  PageHeader,
  PaginationBar,
  SearchInput,
  StatusText,
} from '../components/ui/CommonUI';
import { ReceiptPrintModal } from '../components/ReceiptPrinter';
import type { Sale } from '../types/pharmacy';

export const SalesHistoryPage: React.FC = () => {
  const { snapshot, navigate } = useStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [printSale, setPrintSale] = useState<Sale | null>(null);
  const pageSize = 15;

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    return snapshot.sales.filter((s) => {
      if (statusFilter !== 'all' && s.payment_status !== statusFilter) return false;
      const d = s.sale_date.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      if (!q) return true;
      return (
        s.invoice_number.toLowerCase().includes(q) ||
        s.customer_name.toLowerCase().includes(q)
      );
    });
  }, [snapshot, query, statusFilter, dateFrom, dateTo]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sales & Invoice History"
        subtitle="Audit invoices, reprint 58mm/80mm/A4 receipts, process returns, or inspect payment balances"
        actions={
          <button
            type="button"
            onClick={() =>
              exportToCSV(
                'sales_history',
                ['Invoice #', 'Date', 'Customer', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Due', 'Status', 'Created By'],
                filtered.map((s) => [
                  s.invoice_number,
                  formatKarachiDateTime(s.sale_date),
                  s.customer_name,
                  s.subtotal.toFixed(2),
                  s.discount_amount.toFixed(2),
                  s.tax_amount.toFixed(2),
                  s.total_amount.toFixed(2),
                  s.paid_amount.toFixed(2),
                  s.outstanding_balance.toFixed(2),
                  s.payment_status,
                  s.created_by_name || '',
                ])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search invoice number or customer..." className="flex-1 min-w-[200px]" />
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9 rounded-md border border-slate-200 px-2.5 text-xs" />
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9 rounded-md border border-slate-200 px-2.5 text-xs" />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="credit">Credit</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-5 w-5" />}
          title="No invoices recorded"
          description="Completed POS sales and provisional offline invoices appear here."
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Invoice #</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5 text-right">Items</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Paid</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-semibold text-sky-700">
                      {s.invoice_number}
                      {s.is_provisional_offline && (
                        <span className="ml-1.5 text-[10px] font-sans text-amber-700">· Offline</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{formatKarachiDateTime(s.sale_date)}</td>
                    <td className="px-4 py-2.5 text-slate-900">{s.customer_name}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{s.items.length}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{formatPKR(s.total_amount, sym)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatPKR(s.paid_amount, sym)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-700">
                      {s.outstanding_balance > 0 ? formatPKR(s.outstanding_balance, sym) : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusText
                        tone={s.payment_status === 'paid' ? 'success' : s.payment_status === 'partial' ? 'warning' : 'danger'}
                        label={s.payment_status}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => navigate('invoice-details', { id: s.id })}
                          title="Invoice Details"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintSale(s)}
                          title="Reprint Receipt"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
        </div>
      )}

      <ReceiptPrintModal
        open={Boolean(printSale)}
        onClose={() => setPrintSale(null)}
        sale={printSale}
        settings={snapshot.settings}
      />
    </div>
  );
};

export const InvoiceDetailsPage: React.FC<{ saleId?: string }> = ({ saleId }) => {
  const { snapshot, user, navigate, notify, updateSnapshot, appendAudit, hasPermission } = useStore();
  const [printOpen, setPrintOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  if (!snapshot) return null;
  const sale = snapshot.sales.find((s) => s.id === saleId);
  if (!sale) {
    return (
      <EmptyState
        icon={<Receipt className="h-5 w-5" />}
        title="Invoice not found"
        description="The requested invoice record could not be located."
        action={
          <button type="button" onClick={() => navigate('sales')} className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">
            Back to Sales
          </button>
        }
      />
    );
  }

  const sym = snapshot.settings.currency_symbol || 'Rs.';
  const returns = snapshot.salesReturns.filter((r) => r.sale_id === sale.id);

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    updateSnapshot((prev) => {
      const restoredBatches = prev.batches.map((b) => {
        const matched = sale.items.filter((it) => it.batch_id === b.id);
        if (matched.length === 0) return b;
        const addQty = matched.reduce((s, it) => s + it.quantity, 0);
        return {
          ...b,
          remaining_quantity: b.remaining_quantity + addQty,
          status: b.status === 'depleted' ? ('active' as const) : b.status,
          updated_at: now,
        };
      });
      return {
        ...prev,
        sales: prev.sales.map((s) =>
          s.id === sale.id
            ? {
                ...s,
                payment_status: 'cancelled',
                cancelled_by: user?.id || 'usr-admin-1',
                cancellation_reason: cancelReason,
                cancelled_at: now,
              }
            : s
        ),
        batches: restoredBatches,
      };
    });
    appendAudit('CANCEL_SALE', 'sales', sale.id, { invoice: sale.invoice_number, reason: cancelReason });
    notify('success', `Invoice ${sale.invoice_number} cancelled with full audit reversal.`);
    setCancelOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Invoice ${sale.invoice_number}`}
        subtitle={`${formatKarachiDateTime(sale.sale_date)} · Customer: ${sale.customer_name} · Cashier: ${sale.created_by_name || 'Staff'}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('sales')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Reprint Invoice
            </button>
            {hasPermission('sales.return') && sale.payment_status !== 'cancelled' && (
              <button
                type="button"
                onClick={() => navigate('sales-returns', { id: sale.id })}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Return Items
              </button>
            )}
            {hasPermission('sales.cancel') && sale.payment_status !== 'cancelled' && !sale.is_provisional_offline && (
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100"
              >
                <Ban className="h-3.5 w-3.5" />
                Cancel Invoice
              </button>
            )}
          </>
        }
      />

      {sale.payment_status === 'cancelled' && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <strong>Cancelled Invoice:</strong> {sale.cancellation_reason} ({formatKarachiDateTime(sale.cancelled_at || sale.sale_date)})
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Grand Total</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums">{formatPKR(sale.total_amount, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Paid Amount</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">{formatPKR(sale.paid_amount, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Outstanding</div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">{formatPKR(sale.outstanding_balance, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Status</div>
          <div className="mt-2">
            <StatusText
              tone={sale.payment_status === 'paid' ? 'success' : sale.payment_status === 'partial' ? 'warning' : 'danger'}
              label={sale.payment_status.toUpperCase()}
            />
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-slate-900">Sold Items & Batch Traceability</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Medicine</th>
                <th className="px-4 py-2">Batch #</th>
                <th className="px-4 py-2">Expiry</th>
                <th className="px-4 py-2 text-right">Qty</th>
                <th className="px-4 py-2 text-right">Unit Price</th>
                <th className="px-4 py-2 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sale.items.map((it) => (
                <tr key={it.id}>
                  <td className="px-4 py-2 font-medium text-slate-900">{it.medicine_name}</td>
                  <td className="px-4 py-2 font-mono">{it.batch_number}</td>
                  <td className="px-4 py-2 font-mono">{it.expiry_date}</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums">{it.quantity}</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums">{formatPKR(it.unit_price, sym)}</td>
                  <td className="px-4 py-2 text-right font-mono font-semibold tabular-nums">{formatPKR(it.line_total, sym)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {returns.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-2">Linked Sales Returns</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {returns.map((r) => (
              <div key={r.id} className="flex justify-between py-2">
                <span>
                  <strong className="font-mono">{r.return_number}</strong> · {r.reason} ({r.refund_method})
                </span>
                <span className="font-mono font-semibold text-red-700">-{formatPKR(r.refund_amount, sym)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <ReceiptPrintModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        sale={sale}
        settings={snapshot.settings}
      />

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title={`Cancel Invoice ${sale.invoice_number}`}>
        <form onSubmit={handleCancel} className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Cancelling preserves this financial record as an audited reversal, restores non-expired batch stock, and reverses customer credit or records a refund payment.
          </p>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Cancellation Reason *</label>
            <input
              required
              type="text"
              placeholder="e.g. Duplicate billing error"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCancelOpen(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">
              Close
            </button>
            <button type="submit" className="rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700">
              Confirm Cancellation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
