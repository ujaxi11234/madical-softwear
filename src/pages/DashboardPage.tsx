import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ShoppingCart,
  Plus,
  AlertTriangle,
  ClockAlert,
  ArrowUpRight,
  Package,
  Sparkles,
  TrendingUp,
  Wallet,
  Banknote,
  Layers,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  formatKarachiDate,
  formatKarachiDateTime,
  formatPKR,
  getKarachiTodayISO,
} from '../utils/formatters';
import { classifyBatchExpiry, getSellableStock, isLowStockMedicine } from '../services/fefo';
import { StatusText } from '../components/ui/CommonUI';
import { DualBarChart, TrendLineChart } from '../components/ui/Charts';

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const AnimatedMetricValue: React.FC<{
  value: number;
  formatter: (val: number) => string;
}> = ({ value, formatter }) => {
  const prefersReducedMotion = useReducedMotion();
  const [display, setDisplay] = useState<number>(value);
  const previousRef = useRef<number>(0);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplay(value);
      previousRef.current = value;
      return;
    }

    const from = previousRef.current;
    const to = value;
    previousRef.current = value;
    if (from === to) {
      setDisplay(to);
      return;
    }

    const duration = 680;
    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (to - from) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplay(to);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, prefersReducedMotion]);

  return <>{formatter(display)}</>;
};

export const DashboardPage: React.FC = () => {
  const { snapshot, navigate, hasPermission, simulateLiveSale, resetDemoData } = useStore();
  const prefersReducedMotion = useReducedMotion();
  const [chartWindow, setChartWindow] = useState<'7d' | '6m'>('7d');

  const metrics = useMemo(() => {
    if (!snapshot) return null;
    const today = getKarachiTodayISO();
    const monthPrefix = today.slice(0, 7);

    const activeSales = snapshot.sales.filter((s) => s.payment_status !== 'cancelled');
    const todaySales = activeSales.filter(
      (s) => s.sale_date.slice(0, 10) === today || formatKarachiDate(s.sale_date) === formatKarachiDate(today)
    );
    const monthSales = activeSales.filter((s) => s.sale_date.slice(0, 7) === monthPrefix);

    const calcGrossProfit = (salesList: typeof activeSales) =>
      salesList.reduce((sum, sale) => {
        const cogs = sale.items.reduce((cs, item) => cs + item.unit_cost * item.quantity, 0);
        return sum + (sale.total_amount - sale.tax_amount - cogs);
      }, 0);

    const todaySalesTotal = todaySales.reduce((s, x) => s + x.total_amount, 0);
    const monthSalesTotal = monthSales.reduce((s, x) => s + x.total_amount, 0);
    const todayGrossProfit = calcGrossProfit(todaySales);
    const monthGrossProfit = calcGrossProfit(monthSales);
    const monthMarginPercent = monthSalesTotal > 0 ? Math.min(100, Math.max(0, (monthGrossProfit / monthSalesTotal) * 100)) : 0;

    const activeMedicines = snapshot.medicines.filter((m) => !m.is_archived && m.is_active);
    const lowStockMeds = activeMedicines.filter((m) => isLowStockMedicine(m, snapshot.batches));

    const d1 = snapshot.settings.expiry_alert_days_1 || 90;
    const d2 = snapshot.settings.expiry_alert_days_2 || 60;
    const d3 = snapshot.settings.expiry_alert_days_3 || 30;
    const expiringBatches = snapshot.batches.filter((b) => {
      if (b.remaining_quantity <= 0 || b.status === 'depleted' || b.status === 'damaged') return false;
      const cls = classifyBatchExpiry(b.expiry_date, d1, d2, d3);
      return cls.tier !== 'healthy';
    });

    const monthlyExpenses = snapshot.expenses
      .filter((e) => e.status === 'posted' && e.expense_date.slice(0, 7) === monthPrefix)
      .reduce((s, e) => s + e.amount, 0);

    const supplierOutstanding = snapshot.suppliers.reduce((s, sup) => s + sup.current_balance, 0);
    const customerReceivables = snapshot.customers.reduce((s, c) => s + c.current_balance, 0);

    const currentCashBalance = snapshot.payments
      .filter((p) => p.payment_method === 'cash')
      .reduce((sum, p) => (p.direction === 'in' ? sum + p.amount : sum - p.amount), 0);

    // 7-day daily sales & profit series
    const dailyMap = new Map<string, { sales: number; profit: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { sales: 0, profit: 0 });
    }
    for (const s of activeSales) {
      const key = s.sale_date.slice(0, 10);
      if (dailyMap.has(key)) {
        const cur = dailyMap.get(key)!;
        const cogs = s.items.reduce((cs, it) => cs + it.unit_cost * it.quantity, 0);
        cur.sales += s.total_amount;
        cur.profit += s.total_amount - s.tax_amount - cogs;
      }
    }
    const dailySeries = Array.from(dailyMap.entries()).map(([k, v]) => ({
      label: k.slice(5),
      primary: Number(v.sales.toFixed(2)),
      secondary: Number(Math.max(0, v.profit).toFixed(2)),
    }));

    // Monthly Purchase vs Sales (last 6 months)
    const monthMap = new Map<string, { sales: number; purchases: number; profit: number }>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = d.toISOString().slice(0, 7);
      monthMap.set(key, { sales: 0, purchases: 0, profit: 0 });
    }
    for (const s of activeSales) {
      const key = s.sale_date.slice(0, 7);
      if (monthMap.has(key)) {
        const cur = monthMap.get(key)!;
        const cogs = s.items.reduce((cs, it) => cs + it.unit_cost * it.quantity, 0);
        cur.sales += s.total_amount;
        cur.profit += s.total_amount - s.tax_amount - cogs;
      }
    }
    for (const p of snapshot.purchases) {
      if (p.status === 'received' || p.status === 'draft') {
        const key = p.purchase_date.slice(0, 7);
        if (monthMap.has(key)) {
          monthMap.get(key)!.purchases += p.total_amount;
        }
      }
    }
    const monthlySeries = Array.from(monthMap.entries()).map(([k, v]) => ({
      label: k,
      primary: Number(v.sales.toFixed(2)),
      secondary: Number(v.purchases.toFixed(2)),
    }));

    const monthlySalesProfitSeries = Array.from(monthMap.entries()).map(([k, v]) => ({
      label: k.slice(2),
      primary: Number(v.sales.toFixed(2)),
      secondary: Number(Math.max(0, v.profit).toFixed(2)),
    }));

    const profitTrend = Array.from(monthMap.entries()).map(([k, v]) => ({
      label: k,
      value: Number(v.profit.toFixed(2)),
    }));

    const topMedMap = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const s of activeSales) {
      for (const it of s.items) {
        const cur = topMedMap.get(it.medicine_id) || { name: it.medicine_name, qty: 0, revenue: 0 };
        cur.qty += it.quantity;
        cur.revenue += it.line_total;
        topMedMap.set(it.medicine_id, cur);
      }
    }
    const topMedicines = Array.from(topMedMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
    const topMedMaxRevenue = Math.max(1, topMedicines[0]?.revenue ?? 1);

    return {
      todaySalesTotal,
      monthSalesTotal,
      todayGrossProfit,
      monthGrossProfit,
      monthMarginPercent,
      totalMedicines: activeMedicines.length,
      totalCustomers: snapshot.customers.length,
      lowStockMeds,
      expiringBatches,
      monthlyExpenses,
      supplierOutstanding,
      customerReceivables,
      currentCashBalance,
      dailySeries,
      monthlySeries,
      monthlySalesProfitSeries,
      profitTrend,
      topMedicines,
      topMedMaxRevenue,
      recentSales: activeSales.slice(0, 5),
      recentPurchases: snapshot.purchases.slice(0, 5),
      recentPayments: snapshot.payments.slice(0, 5),
      recentExpenses: snapshot.expenses.slice(0, 5),
      totalInvoicesCount: activeSales.length,
    };
  }, [snapshot]);

  if (!snapshot || !metrics) {
    return <div className="text-sm text-slate-500">Loading pharmacy dashboard...</div>;
  }

  const sym = snapshot.settings.currency_symbol || 'Rs.';
  const fmtCurrency = (v: number) => formatPKR(v, sym);
  const fmtInt = (v: number) => String(Math.round(v));

  const kpiCards: Array<{
    label: string;
    numValue: number;
    isCurrency: boolean;
    tone?: 'warning' | 'danger' | 'neutral' | 'accent';
    onClick: () => void;
  }> = [
    { label: "Today's Sales", numValue: metrics.todaySalesTotal, isCurrency: true, tone: 'accent', onClick: () => navigate('sales') },
    { label: 'Monthly Sales', numValue: metrics.monthSalesTotal, isCurrency: true, tone: 'accent', onClick: () => navigate('reports') },
    { label: "Today's Gross Profit", numValue: metrics.todayGrossProfit, isCurrency: true, onClick: () => navigate('reports') },
    { label: 'Monthly Gross Profit', numValue: metrics.monthGrossProfit, isCurrency: true, onClick: () => navigate('accounts') },
    { label: 'Active Medicines', numValue: metrics.totalMedicines, isCurrency: false, onClick: () => navigate('medicines') },
    { label: 'Customers', numValue: metrics.totalCustomers, isCurrency: false, onClick: () => navigate('customers') },
    {
      label: 'Low Stock Alerts',
      numValue: metrics.lowStockMeds.length,
      isCurrency: false,
      tone: metrics.lowStockMeds.length > 0 ? 'warning' : 'neutral',
      onClick: () => navigate('inventory'),
    },
    {
      label: 'Expiring Batches',
      numValue: metrics.expiringBatches.length,
      isCurrency: false,
      tone: metrics.expiringBatches.length > 0 ? 'danger' : 'neutral',
      onClick: () => navigate('expiry'),
    },
    { label: 'Monthly Expenses', numValue: metrics.monthlyExpenses, isCurrency: true, onClick: () => navigate('expenses') },
    { label: 'Supplier Payables', numValue: metrics.supplierOutstanding, isCurrency: true, onClick: () => navigate('suppliers') },
    { label: 'Receivables', numValue: metrics.customerReceivables, isCurrency: true, onClick: () => navigate('customers') },
    { label: 'Cash Position', numValue: metrics.currentCashBalance, isCurrency: true, onClick: () => navigate('cashbook') },
  ];

  const cardReveal = (index: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.4, delay: index * 0.035, ease: EASE_OUT_EXPO },
        };

  return (
    <div className="space-y-6">
      {/* Executive Luxury Pharmacy Header Banner */}
      <motion.section
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.48, ease: EASE_OUT_EXPO }}
        className="relative overflow-hidden rounded-xl border border-[#1E3A5F] bg-gradient-to-br from-[#08172E] via-[#0B1F3B] to-[#123059] p-5 sm:p-6 text-white shadow-sm"
      >
        {/* Subtle Champagne Gold Hairline Accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-sky-400/10 blur-3xl"
        />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono uppercase tracking-[0.14em] text-[#E5C76B]">
              <span>Executive Operations Overview</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-300">{snapshot.settings.city || 'Karachi'} · FEFO Controlled</span>
            </div>

            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-white leading-tight">
              {snapshot.settings.pharmacy_name}
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Real-time revenue analytics, batch-level expiry tracking, and instant counter POS billing in an interactive portfolio workspace.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {hasPermission('pos.checkout') && (
                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                  transition={{ duration: 0.16 }}
                  onClick={() => navigate('pos')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-400 transition-colors"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  Open POS Billing
                </motion.button>
              )}

              <motion.button
                type="button"
                whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                transition={{ duration: 0.16 }}
                onClick={simulateLiveSale}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-3.5 py-2 text-xs font-semibold text-[#F4DDA0] hover:bg-[#D4AF37]/25 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Simulate Live Sale
              </motion.button>

              {hasPermission('medicines.manage') && (
                <button
                  type="button"
                  onClick={() => navigate('add-medicine')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-white/10 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Medicine
                </button>
              )}
            </div>
          </div>

          {/* Right Executive Spotlight Card */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm sm:min-w-[330px]">
            <div className="col-span-2 flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <div className="text-[11px] font-medium text-slate-300">Monthly Revenue</div>
                <div className="mt-0.5 font-mono text-xl font-bold tracking-tight text-white tabular-nums">
                  <AnimatedMetricValue value={metrics.monthSalesTotal} formatter={fmtCurrency} />
                </div>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#E5C76B]">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1 text-[11px] text-slate-300">
                <Banknote className="h-3 w-3 text-emerald-400" />
                <span>Gross Margin</span>
              </div>
              <div className="mt-1 font-mono text-sm font-bold text-emerald-300 tabular-nums">
                {metrics.monthMarginPercent.toFixed(1)}%
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1 text-[11px] text-slate-300">
                <Wallet className="h-3 w-3 text-sky-300" />
                <span>Cash in Drawer</span>
              </div>
              <div className="mt-1 font-mono text-sm font-bold text-sky-200 tabular-nums">
                <AnimatedMetricValue value={metrics.currentCashBalance} formatter={fmtCurrency} />
              </div>
            </div>

            <div className="col-span-2 pt-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={prefersReducedMotion ? false : { scaleX: 0 }}
                  animate={{ scaleX: Math.max(0.08, metrics.monthMarginPercent / 100) }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.85, ease: EASE_OUT_EXPO }}
                  style={{ transformOrigin: 'left' }}
                  className="h-full w-full rounded-full bg-gradient-to-r from-[#D4AF37] via-sky-400 to-emerald-400"
                />
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Empty Catalog Recovery Notice */}
      {snapshot.medicines.length === 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-sky-200 bg-sky-50/70 p-4">
          <div className="flex items-start gap-3">
            <Package className="h-5 w-5 text-sky-700 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Your medicine catalog is empty</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Add medicines manually or restore the curated Pakistani pharmacy starter formulary.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resetDemoData}
              className="rounded-md bg-[#0B1F3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#132f57]"
            >
              Restore Demo Catalog
            </button>
            <button
              type="button"
              onClick={() => navigate('add-medicine')}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Add Manually
            </button>
          </div>
        </div>
      )}

      {/* 12 Animated Real-Time KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {kpiCards.map((card, index) => (
          <motion.button
            key={card.label}
            type="button"
            onClick={card.onClick}
            {...cardReveal(index)}
            whileHover={prefersReducedMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.16 }}
            className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-sky-300 hover:shadow-sm"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-sky-500/0 to-transparent transition-opacity group-hover:via-sky-500/70"
            />
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-slate-500 truncate">{card.label}</span>
              <ArrowUpRight className="h-3 w-3 text-slate-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-sky-600 shrink-0" />
            </div>
            <div
              className={`mt-2 font-mono text-base font-bold tabular-nums truncate ${
                card.tone === 'danger'
                  ? 'text-red-700'
                  : card.tone === 'warning'
                  ? 'text-amber-700'
                  : card.tone === 'accent'
                  ? 'text-[#0B1F3B]'
                  : 'text-slate-900'
              }`}
            >
              <AnimatedMetricValue
                value={card.numValue}
                formatter={card.isCurrency ? fmtCurrency : fmtInt}
              />
            </div>
          </motion.button>
        ))}
      </div>

      {/* Animated Executive Analytics Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: 0.14, ease: EASE_OUT_EXPO }}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(11,31,59,0.03)]"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Sales & Gross Profit
            </h2>
            <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setChartWindow('7d')}
                className={`rounded px-2 py-0.5 font-medium transition-colors ${
                  chartWindow === '7d' ? 'bg-[#0B1F3B] text-white' : 'text-slate-600'
                }`}
              >
                7 Days
              </button>
              <button
                type="button"
                onClick={() => setChartWindow('6m')}
                className={`rounded px-2 py-0.5 font-medium transition-colors ${
                  chartWindow === '6m' ? 'bg-[#0B1F3B] text-white' : 'text-slate-600'
                }`}
              >
                6 Months
              </button>
            </div>
          </div>
          <DualBarChart
            key={chartWindow}
            data={chartWindow === '7d' ? metrics.dailySeries : metrics.monthlySalesProfitSeries}
            primaryLabel="Sales"
            secondaryLabel="Gross Profit"
            primaryColor="#0284C7"
            secondaryColor="#0B1F3B"
          />
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: 0.2, ease: EASE_OUT_EXPO }}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(11,31,59,0.03)]"
        >
          <h2 className="font-display text-sm font-semibold text-slate-900 mb-3">
            Purchase vs Sales (6 Months)
          </h2>
          <DualBarChart
            data={metrics.monthlySeries}
            primaryLabel="Sales"
            secondaryLabel="Purchases"
            primaryColor="#0284C7"
            secondaryColor="#C8A24A"
          />
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: 0.26, ease: EASE_OUT_EXPO }}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(11,31,59,0.03)]"
        >
          <h2 className="font-display text-sm font-semibold text-slate-900 mb-1">
            Monthly Gross Profit Trend
          </h2>
          <TrendLineChart points={metrics.profitTrend} strokeColor="#0284C7" />
        </motion.div>
      </div>

      {/* Top Selling Medicines & Alerts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Top Selling Medicines with Animated Revenue Share Bars */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: 0.28, ease: EASE_OUT_EXPO }}
          className="rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-sky-600" />
              Top Selling Medicines
            </h2>
            <button type="button" onClick={() => navigate('reports')} className="text-xs font-medium text-sky-600 hover:underline">
              View Reports
            </button>
          </div>
          {metrics.topMedicines.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">No sales recorded yet.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {metrics.topMedicines.map((m, idx) => {
                const share = Math.max(0.08, m.revenue / metrics.topMedMaxRevenue);
                return (
                  <div key={m.name} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 pr-2">
                        <div className="font-medium text-slate-900 truncate">{m.name}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">{m.qty} units sold</div>
                      </div>
                      <div className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatPKR(m.revenue, sym)}
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <motion.div
                        initial={prefersReducedMotion ? false : { scaleX: 0 }}
                        animate={{ scaleX: share }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.65,
                          delay: prefersReducedMotion ? 0 : 0.25 + idx * 0.06,
                          ease: EASE_OUT_EXPO,
                        }}
                        style={{ transformOrigin: 'left' }}
                        className="h-full w-full rounded-full bg-gradient-to-r from-[#0B1F3B] to-sky-500"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* Low Stock Alerts */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: 0.32, ease: EASE_OUT_EXPO }}
          className="rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Low Stock Alerts
            </h2>
            <button type="button" onClick={() => navigate('inventory')} className="text-xs font-medium text-sky-600 hover:underline">
              Inventory
            </button>
          </div>
          {metrics.lowStockMeds.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">All active medicines meet minimum stock levels.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {metrics.lowStockMeds.slice(0, 5).map((m) => {
                const stock = getSellableStock(snapshot.batches, m.id);
                return (
                  <div key={m.id} className="flex items-center justify-between py-2.5">
                    <div className="min-w-0 pr-2">
                      <div className="font-medium text-slate-900 truncate">{m.medicine_name}</div>
                      <div className="text-[11px] text-slate-500">Min level: {m.minimum_stock_level}</div>
                    </div>
                    <StatusText tone={stock === 0 ? 'danger' : 'warning'} label={`${stock} left`} />
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* Expiry Alerts */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: 0.36, ease: EASE_OUT_EXPO }}
          className="rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <ClockAlert className="h-4 w-4 text-red-600" />
              Expiry Alerts
            </h2>
            <button type="button" onClick={() => navigate('expiry')} className="text-xs font-medium text-sky-600 hover:underline">
              Manage
            </button>
          </div>
          {metrics.expiringBatches.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">No batches expiring within configured alert window.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {metrics.expiringBatches.slice(0, 5).map((b) => {
                const med = snapshot.medicines.find((m) => m.id === b.medicine_id);
                const cls = classifyBatchExpiry(
                  b.expiry_date,
                  snapshot.settings.expiry_alert_days_1,
                  snapshot.settings.expiry_alert_days_2,
                  snapshot.settings.expiry_alert_days_3
                );
                return (
                  <div key={b.id} className="flex items-center justify-between py-2.5">
                    <div className="min-w-0 pr-2">
                      <div className="font-medium text-slate-900 truncate">
                        {med?.medicine_name || 'Medicine'}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {b.batch_number} · {b.remaining_quantity} qty
                      </div>
                    </div>
                    <StatusText
                      tone={cls.tier === 'expired' || cls.tier === 'critical_30' ? 'danger' : 'warning'}
                      label={cls.daysRemaining <= 0 ? 'Expired' : `${cls.daysRemaining}d`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      </div>

      {/* Recent Sales, Purchases, Payments & Expenses */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">Recent Sales</h2>
            <button type="button" onClick={() => navigate('sales')} className="text-xs font-medium text-sky-600 hover:underline">
              All Sales
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2">Invoice</th>
                  <th className="px-4 py-2">Customer</th>
                  <th className="px-4 py-2 text-right">Amount</th>
                  <th className="px-4 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.recentSales.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                      No sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  metrics.recentSales.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => navigate('invoice-details', { id: s.id })}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="px-4 py-2 font-mono font-medium text-sky-700">{s.invoice_number}</td>
                      <td className="px-4 py-2 text-slate-700">{s.customer_name}</td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {formatPKR(s.total_amount, sym)}
                      </td>
                      <td className="px-4 py-2">
                        <StatusText
                          tone={s.payment_status === 'paid' ? 'success' : s.payment_status === 'partial' ? 'warning' : 'danger'}
                          label={s.payment_status}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">Recent Purchases & Payables</h2>
            <button type="button" onClick={() => navigate('purchases')} className="text-xs font-medium text-sky-600 hover:underline">
              Purchases
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2">PO #</th>
                  <th className="px-4 py-2">Supplier</th>
                  <th className="px-4 py-2 text-right">Total</th>
                  <th className="px-4 py-2 text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.recentPurchases.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                      No supplier purchases recorded yet.
                    </td>
                  </tr>
                ) : (
                  metrics.recentPurchases.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => navigate('purchase-details', { id: p.id })}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="px-4 py-2 font-mono font-medium text-sky-700">{p.purchase_number}</td>
                      <td className="px-4 py-2 text-slate-700">{p.supplier_name}</td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {formatPKR(p.total_amount, sym)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-amber-700">
                        {formatPKR(p.outstanding_balance, sym)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">Recent Payments</h2>
            <button type="button" onClick={() => navigate('cashbook')} className="text-xs font-medium text-sky-600 hover:underline">
              Cashbook
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {metrics.recentPayments.length === 0 ? (
              <div className="px-4 py-6 text-center text-slate-400">No payment entries yet.</div>
            ) : (
              metrics.recentPayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-4 py-2.5">
                  <div>
                    <div className="font-medium text-slate-900">{p.party_name || p.payment_type}</div>
                    <div className="text-[11px] text-slate-500">
                      {p.payment_method} · {formatKarachiDateTime(p.payment_date)}
                    </div>
                  </div>
                  <div
                    className={`font-mono font-semibold tabular-nums ${
                      p.direction === 'in' ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {p.direction === 'in' ? '+' : '-'}{formatPKR(p.amount, sym)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">Recent Expenses</h2>
            <button type="button" onClick={() => navigate('expenses')} className="text-xs font-medium text-sky-600 hover:underline">
              Expenses
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {metrics.recentExpenses.length === 0 ? (
              <div className="px-4 py-6 text-center text-slate-400">No expenses logged yet.</div>
            ) : (
              metrics.recentExpenses.map((e) => (
                <div key={e.id} className="flex items-center justify-between px-4 py-2.5">
                  <div>
                    <div className="font-medium text-slate-900">{e.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {e.category_name} · {formatKarachiDate(e.expense_date)}
                    </div>
                  </div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatPKR(e.amount, sym)}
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
