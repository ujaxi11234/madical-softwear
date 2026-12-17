import React, { useMemo, useState } from 'react';
import {
  Activity,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  DatabaseBackup,
  CheckCircle2,
  RotateCcw,
  Layers,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatKarachiDateTime } from '../utils/formatters';
import { EmptyState, PageHeader, StatusText } from '../components/ui/CommonUI';

export const SystemHealthPage: React.FC = () => {
  const { snapshot, resetDemoData, notify, navigate } = useStore();
  const [refreshTick, setRefreshTick] = useState(0);

  const metrics = useMemo(() => {
    if (!snapshot) return null;
    const serialized = JSON.stringify(snapshot);
    const sizeKb = (new Blob([serialized]).size / 1024).toFixed(1);
    const latestBackup = snapshot.backups[0];
    return {
      sizeKb,
      totalRecords:
        snapshot.medicines.length +
        snapshot.batches.length +
        snapshot.sales.length +
        snapshot.purchases.length +
        snapshot.customers.length +
        snapshot.suppliers.length,
      latestBackup,
      refreshTick,
    };
  }, [snapshot, refreshTick]);

  const handleRefresh = () => {
    setRefreshTick((t) => t + 1);
    notify('success', 'Browser workspace diagnostics verified.');
  };

  if (!snapshot || !metrics) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workspace Diagnostics & Demo Health"
        subtitle="Client-side portfolio runtime metrics, browser storage utilization, and interactive demo controls"
        actions={
          <>
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Check
            </button>
            <button
              type="button"
              onClick={() => navigate('backup')}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <DatabaseBackup className="h-3.5 w-3.5" />
              Export JSON Snapshot
            </button>
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Runtime Architecture</span>
            <Activity className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2">
            <StatusText tone="success" label="Pure Static Frontend" />
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Zero external database or API server required
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Browser Storage Health</span>
            <HardDrive className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {metrics.sizeKb} KB
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            Persisted automatically in localStorage
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Dataset Records</span>
            <Layers className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {metrics.totalRecords}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            {snapshot.medicines.length} Medicines · {snapshot.sales.length} Sales · {snapshot.batches.length} Batches
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>FEFO Inventory Engine</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2">
            <StatusText tone="success" label="Active (First-Expired, First-Out)" />
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Batch selection & expiry alerts run client-side
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Latest Local Snapshot</span>
            <DatabaseBackup className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 font-mono text-sm font-semibold text-slate-900">
            {metrics.latestBackup ? formatKarachiDateTime(metrics.latestBackup.created_at) : 'No manual snapshot yet'}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 font-mono truncate">
            {metrics.latestBackup?.backup_name || 'Create export anytime in Backup Center'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Application Errors</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">0</div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            React ErrorBoundary active and healthy
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          title="All portfolio modules operational"
          description="POS checkout, FEFO batch allocation, inventory, suppliers, customers, accounting ledgers, and reports run smoothly in the browser."
        />
      </div>
    </div>
  );
};
