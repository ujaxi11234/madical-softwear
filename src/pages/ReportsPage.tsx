import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { classifyBatchExpiry, getSellableStock } from '../services/fefo';
import { exportToCSV, formatKarachiDate, formatPKR, getKarachiTodayISO } from '../utils/formatters';
import { PageHeader, SearchInput } from '../components/ui/CommonUI';

type ReportKey =
  | 'daily_sales'
  | 'monthly_sales'
  | 'yearly_sales'
  | 'profit_loss'
  | 'medicine_sales'
  | 'purchases'
  | 'stock_valuation'
  | 'low_stock'
  | 'expiry'
  | 'supplier_outstanding'
  | 'customer_outstanding'
  | 'expenses'
  | 'sales_returns'
  | 'staff_activity'
  | 'cashbook'
  | 'payment_methods';

const REPORT_LIST: Array<{ key: ReportKey; label: string }> = [
  { key: 'daily_sales', label: '1. Daily Sales Report' },
  { key: 'monthly_sales', label: '2. Monthly Sales Report' },
  { key: 'yearly_sales', label: '3. Yearly Sales Report' },
  { key: 'profit_loss', label: '4. Profit & Loss' },
  { key: 'medicine_sales', label: '5. Medicine-wise Sales' },
  { key: 'purchases', label: '6. Purchase Report' },
  { key: 'stock_valuation', label: '7. Stock Valuation' },
  { key: 'low_stock', label: '8. Low Stock Report' },
  { key: 'expiry', label: '9. Expiry Report' },
  { key: 'supplier_outstanding', label: '10. Supplier Outstanding' },
  { key: 'customer_outstanding', label: '11. Customer Outstanding' },
  { key: 'expenses', label: '12. Expense Report' },
  { key: 'sales_returns', label: '13. Sales Returns' },
  { key: 'staff_activity', label: '14. Staff Activity' },
  { key: 'cashbook', label: '15. Cashbook Report' },
  { key: 'payment_methods', label: '16. Payment Methods' },
];

export const ReportsPage: React.FC = () => {
  const { snapshot, user } = useStore();
  const [activeReport, setActiveReport] = useState<ReportKey>('daily_sales');
  const [dateFrom, setDateFrom] = useState(getKarachiTodayISO().slice(0, 7) + '-01');
  const [dateTo, setDateTo] = useState(getKarachiTodayISO());
  const [search, setSearch] = useState('');

  const reportData = useMemo((): { headers: string[]; rows: Array<Array<string | number>> } => {
    if (!snapshot) return { headers: [], rows: [] };
    const sym = snapshot.settings.currency_symbol || 'Rs.';
    const inRange = (iso: string) => {
      const d = iso.slice(0, 10);
      return (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);
    };

    const activeSales = snapshot.sales.filter((s) => s.payment_status !== 'cancelled' && inRange(s.sale_date));

    switch (activeReport) {
      case 'daily_sales':
        return {
          headers: ['Invoice #', 'Date', 'Customer', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Status'],
          rows: activeSales.map((s) => [
            s.invoice_number,
            formatKarachiDate(s.sale_date),
            s.customer_name,
            s.subtotal.toFixed(2),
            s.discount_amount.toFixed(2),
            s.tax_amount.toFixed(2),
            s.total_amount.toFixed(2),
            s.paid_amount.toFixed(2),
            s.payment_status,
          ]),
        };

      case 'monthly_sales': {
        const byMonth = new Map<string, { count: number; total: number; cogs: number }>();
        for (const s of snapshot.sales.filter((x) => x.payment_status !== 'cancelled')) {
          const m = s.sale_date.slice(0, 7);
          const cur = byMonth.get(m) || { count: 0, total: 0, cogs: 0 };
          cur.count++;
          cur.total += s.total_amount;
          cur.cogs += s.items.reduce((cs, it) => cs + it.unit_cost * it.quantity, 0);
          byMonth.set(m, cur);
        }
        return {
          headers: ['Month', 'Invoices', 'Revenue', 'COGS', 'Gross Profit'],
          rows: Array.from(byMonth.entries()).map(([m, v]) => [
            m,
            v.count,
            v.total.toFixed(2),
            v.cogs.toFixed(2),
            (v.total - v.cogs).toFixed(2),
          ]),
        };
      }

      case 'yearly_sales': {
        const byYear = new Map<string, { count: number; total: number; cogs: number }>();
        for (const s of snapshot.sales.filter((x) => x.payment_status !== 'cancelled')) {
          const y = s.sale_date.slice(0, 4);
          const cur = byYear.get(y) || { count: 0, total: 0, cogs: 0 };
          cur.count++;
          cur.total += s.total_amount;
          cur.cogs += s.items.reduce((cs, it) => cs + it.unit_cost * it.quantity, 0);
          byYear.set(y, cur);
        }
        return {
          headers: ['Year', 'Invoices', 'Total Sales', 'COGS', 'Gross Profit'],
          rows: Array.from(byYear.entries()).map(([y, v]) => [
            y,
            v.count,
            v.total.toFixed(2),
            v.cogs.toFixed(2),
            (v.total - v.cogs).toFixed(2),
          ]),
        };
      }

      case 'profit_loss': {
        const rev = activeSales.reduce((s, x) => s + x.total_amount, 0);
        const tax = activeSales.reduce((s, x) => s + x.tax_amount, 0);
        const cogs = activeSales.reduce((s, x) => s + x.items.reduce((cs, it) => cs + it.unit_cost * it.quantity, 0), 0);
        const returns = snapshot.salesReturns.filter((r) => inRange(r.return_date)).reduce((s, r) => s + r.refund_amount, 0);
        const exp = snapshot.expenses.filter((e) => e.status === 'posted' && inRange(e.expense_date)).reduce((s, e) => s + e.amount, 0);
        const net = rev - tax - cogs - returns - exp;
        return {
          headers: ['Line Item', `Amount (${sym})`],
          rows: [
            ['Gross Sales Revenue', rev.toFixed(2)],
            ['Less: Tax Collected', (-tax).toFixed(2)],
            ['Less: Batch Cost of Goods Sold (COGS)', (-cogs).toFixed(2)],
            ['Less: Sales Returns & Refunds', (-returns).toFixed(2)],
            ['Gross Operating Profit', (rev - tax - cogs - returns).toFixed(2)],
            ['Less: Posted Expenses', (-exp).toFixed(2)],
            ['Net Profit / (Loss)', net.toFixed(2)],
          ],
        };
      }

      case 'medicine_sales': {
        const map = new Map<string, { name: string; qty: number; rev: number; cost: number }>();
        for (const s of activeSales) {
          for (const it of s.items) {
            const cur = map.get(it.medicine_id) || { name: it.medicine_name, qty: 0, rev: 0, cost: 0 };
            cur.qty += it.quantity;
            cur.rev += it.line_total;
            cur.cost += it.unit_cost * it.quantity;
            map.set(it.medicine_id, cur);
          }
        }
        return {
          headers: ['Medicine', 'Units Sold', 'Sales Revenue', 'Batch Cost', 'Gross Margin'],
          rows: Array.from(map.values())
            .sort((a, b) => b.rev - a.rev)
            .map((v) => [v.name, v.qty, v.rev.toFixed(2), v.cost.toFixed(2), (v.rev - v.cost).toFixed(2)]),
        };
      }

      case 'purchases':
        return {
          headers: ['PO #', 'Date', 'Supplier', 'Invoice #', 'Status', 'Total', 'Paid', 'Due'],
          rows: snapshot.purchases
            .filter((p) => inRange(p.purchase_date))
            .map((p) => [
              p.purchase_number,
              p.purchase_date,
              p.supplier_name || '',
              p.supplier_invoice_number,
              p.status,
              p.total_amount.toFixed(2),
              p.paid_amount.toFixed(2),
              p.outstanding_balance.toFixed(2),
            ]),
        };

      case 'stock_valuation':
        return {
          headers: ['Medicine', 'Batch #', 'Expiry', 'Remaining Qty', 'Cost/Unit', 'Cost Value', 'Retail Value'],
          rows: snapshot.batches
            .filter((b) => b.remaining_quantity > 0 && b.status === 'active')
            .map((b) => {
              const m = snapshot.medicines.find((med) => med.id === b.medicine_id);
              return [
                m?.medicine_name || '',
                b.batch_number,
                b.expiry_date,
                b.remaining_quantity,
                b.purchase_price.toFixed(2),
                (b.remaining_quantity * b.purchase_price).toFixed(2),
                (b.remaining_quantity * b.selling_price).toFixed(2),
              ];
            }),
        };

      case 'low_stock':
        return {
          headers: ['Medicine', 'Generic', 'Sellable Stock', 'Min Stock Level', 'Deficit'],
          rows: snapshot.medicines
            .filter((m) => !m.is_archived && getSellableStock(snapshot.batches, m.id) <= m.minimum_stock_level)
            .map((m) => {
              const st = getSellableStock(snapshot.batches, m.id);
              return [m.medicine_name, m.generic_name, st, m.minimum_stock_level, Math.max(0, m.minimum_stock_level - st)];
            }),
        };

      case 'expiry':
        return {
          headers: ['Medicine', 'Batch #', 'Expiry Date', 'Days Left', 'Qty', 'At-Risk Value'],
          rows: snapshot.batches
            .filter((b) => b.remaining_quantity > 0 && b.status !== 'depleted')
            .map((b) => {
              const m = snapshot.medicines.find((med) => med.id === b.medicine_id);
              const cls = classifyBatchExpiry(
                b.expiry_date,
                snapshot.settings.expiry_alert_days_1,
                snapshot.settings.expiry_alert_days_2,
                snapshot.settings.expiry_alert_days_3
              );
              return { cls, row: [m?.medicine_name || '', b.batch_number, b.expiry_date, cls.daysRemaining, b.remaining_quantity, (b.remaining_quantity * b.purchase_price).toFixed(2)] };
            })
            .filter((x) => x.cls.tier !== 'healthy')
            .map((x) => x.row),
        };

      case 'supplier_outstanding':
        return {
          headers: ['Supplier', 'Phone', 'NTN', 'Outstanding Payable'],
          rows: snapshot.suppliers
            .filter((s) => s.current_balance > 0)
            .map((s) => [s.supplier_name, s.phone, s.tax_number || '', s.current_balance.toFixed(2)]),
        };

      case 'customer_outstanding':
        return {
          headers: ['Customer', 'Phone', 'Type', 'Credit Limit', 'Receivable Balance'],
          rows: snapshot.customers
            .filter((c) => c.current_balance > 0)
            .map((c) => [c.full_name, c.phone || '', c.customer_type, c.credit_limit.toFixed(2), c.current_balance.toFixed(2)]),
        };

      case 'expenses':
        return {
          headers: ['Date', 'Title', 'Category', 'Method', 'Amount', 'Status'],
          rows: snapshot.expenses
            .filter((e) => inRange(e.expense_date))
            .map((e) => [e.expense_date, e.title, e.category_name, e.payment_method, e.amount.toFixed(2), e.status]),
        };

      case 'sales_returns':
        return {
          headers: ['Return #', 'Invoice #', 'Date', 'Customer', 'Refund Method', 'Refund Amount', 'Reason'],
          rows: snapshot.salesReturns
            .filter((r) => inRange(r.return_date))
            .map((r) => [r.return_number, r.invoice_number, formatKarachiDate(r.return_date), r.customer_name, r.refund_method, r.refund_amount.toFixed(2), r.reason]),
        };

      case 'staff_activity':
        return {
          headers: ['Timestamp', 'Staff', 'Role', 'Action', 'Entity'],
          rows: snapshot.auditLogs
            .filter((a) => inRange(a.created_at))
            .slice(0, 200)
            .map((a) => [formatKarachiDate(a.created_at), a.actor_name, a.actor_role, a.action, a.entity_type]),
        };

      case 'cashbook':
        return {
          headers: ['Ref #', 'Date', 'Direction', 'Type', 'Method', 'Party', 'Amount'],
          rows: snapshot.payments
            .filter((p) => inRange(p.payment_date))
            .map((p) => [p.reference_number, formatKarachiDate(p.payment_date), p.direction.toUpperCase(), p.payment_type, p.payment_method, p.party_name || '', p.amount.toFixed(2)]),
        };

      case 'payment_methods': {
        const pmMap = new Map<string, { inTotal: number; outTotal: number }>();
        for (const p of snapshot.payments.filter((x) => inRange(x.payment_date))) {
          const cur = pmMap.get(p.payment_method) || { inTotal: 0, outTotal: 0 };
          if (p.direction === 'in') cur.inTotal += p.amount;
          else cur.outTotal += p.amount;
          pmMap.set(p.payment_method, cur);
        }
        return {
          headers: ['Payment Method', 'Total Inflow', 'Total Outflow', 'Net'],
          rows: Array.from(pmMap.entries()).map(([method, v]) => [
            method.replace('_', ' '),
            v.inTotal.toFixed(2),
            v.outTotal.toFixed(2),
            (v.inTotal - v.outTotal).toFixed(2),
          ]),
        };
      }
    }
  }, [snapshot, activeReport, dateFrom, dateTo]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return reportData.rows;
    return reportData.rows.filter((r) => r.some((cell) => String(cell).toLowerCase().includes(q)));
  }, [reportData, search]);

  if (!snapshot) return null;

  const visibleReports =
    user?.role === 'pharmacist'
      ? REPORT_LIST.filter((r) => !['profit_loss', 'expenses', 'staff_activity', 'cashbook'].includes(r.key))
      : REPORT_LIST;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports & Business Analytics"
        subtitle="Real-time reports derived strictly from pharmacy database transactions"
        actions={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 no-print"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
            <button
              type="button"
              onClick={() => exportToCSV(`medical_store_${activeReport}`, reportData.headers, filteredRows)}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 no-print"
            >
              <Download className="h-3.5 w-3.5" />
              Export Excel / CSV
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-2 space-y-0.5 no-print">
          {visibleReports.map((rep) => (
            <button
              key={rep.key}
              type="button"
              onClick={() => setActiveReport(rep.key)}
              className={`w-full rounded-md px-3 py-2 text-left text-xs font-medium transition-colors ${
                activeReport === rep.key ? 'bg-[#0B1F3B] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {rep.label}
            </button>
          ))}
        </div>

        <div className="lg:col-span-3 space-y-3">
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 no-print">
            <SearchInput value={search} onChange={setSearch} placeholder="Filter rows..." className="flex-1 min-w-[180px]" />
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-9 rounded-md border border-slate-200 px-2.5 text-xs" />
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-9 rounded-md border border-slate-200 px-2.5 text-xs" />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold text-slate-900">
              {REPORT_LIST.find((r) => r.key === activeReport)?.label} ({filteredRows.length} rows)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    {reportData.headers.map((h) => (
                      <th key={h} className="px-4 py-2.5">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(1, reportData.headers.length)} className="px-4 py-8 text-center text-slate-400">
                        No records match this report criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-4 py-2 font-mono text-[12px] tabular-nums text-slate-800">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
