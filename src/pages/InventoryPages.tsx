import React, { useMemo, useState } from 'react';
import { Plus, SlidersHorizontal, ClockAlert, Download } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { classifyBatchExpiry, getEligibleFEFO_Batches, getSellableStock } from '../services/fefo';
import { exportToCSV, formatKarachiDate, formatPKR } from '../utils/formatters';
import {
  Modal,
  PageHeader,
  PaginationBar,
  SearchInput,
  StatusText,
} from '../components/ui/CommonUI';
import type { MedicineBatch } from '../types/pharmacy';

export const InventoryPage: React.FC = () => {
  const { snapshot, navigate } = useStore();
  const [query, setQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');

  const rows = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    return snapshot.medicines
      .filter((m) => !m.is_archived)
      .map((m) => {
        const eligible = getEligibleFEFO_Batches(snapshot.batches, m.id);
        const sellableQty = eligible.reduce((s, b) => s + b.remaining_quantity, 0);
        const costValue = eligible.reduce((s, b) => s + b.remaining_quantity * b.purchase_price, 0);
        const retailValue = eligible.reduce((s, b) => s + b.remaining_quantity * b.selling_price, 0);
        const nextExpiry = eligible[0]?.expiry_date ?? null;
        return { m, sellableQty, batchCount: eligible.length, costValue, retailValue, nextExpiry };
      })
      .filter(({ m, sellableQty }) => {
        if (stockFilter === 'low' && (sellableQty === 0 || sellableQty > m.minimum_stock_level)) return false;
        if (stockFilter === 'out' && sellableQty > 0) return false;
        if (!q) return true;
        return m.medicine_name.toLowerCase().includes(q) || m.generic_name.toLowerCase().includes(q);
      });
  }, [snapshot, query, stockFilter]);

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';
  const totalCostValuation = rows.reduce((s, r) => s + r.costValue, 0);
  const totalRetailValuation = rows.reduce((s, r) => s + r.retailValue, 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Batch-Wise Inventory & Valuation"
        subtitle="Real-time sellable stock aggregated across active non-expired batches"
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  'inventory_valuation',
                  ['Medicine', 'Generic', 'Active Batches', 'Sellable Qty', 'Min Stock', 'Next FEFO Expiry', 'Cost Value', 'Retail Value'],
                  rows.map((r) => [
                    r.m.medicine_name,
                    r.m.generic_name,
                    r.batchCount,
                    r.sellableQty,
                    r.m.minimum_stock_level,
                    r.nextExpiry || 'N/A',
                    r.costValue.toFixed(2),
                    r.retailValue.toFixed(2),
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Valuation
            </button>
            <button
              type="button"
              onClick={() => navigate('stock-adjustments')}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Stock Adjustments
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Inventory Cost Valuation</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">{formatPKR(totalCostValuation, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Projected Retail Value</div>
          <div className="mt-1 font-mono text-lg font-bold text-sky-700 tabular-nums">{formatPKR(totalRetailValuation, sym)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Projected Gross Margin</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {formatPKR(totalRetailValuation - totalCostValuation, sym)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Filter inventory by medicine or generic..." className="flex-1 min-w-[220px]" />
        <div className="flex items-center rounded-md border border-slate-200 bg-slate-100 p-0.5 text-xs">
          {(['all', 'low', 'out'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStockFilter(f)}
              className={`rounded px-3 py-1 font-medium capitalize ${
                stockFilter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {f === 'all' ? 'All Items' : f === 'low' ? 'Low Stock' : 'Out of Stock'}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Medicine</th>
                <th className="px-4 py-2.5 text-right">Active Batches</th>
                <th className="px-4 py-2.5 text-right">Sellable Stock</th>
                <th className="px-4 py-2.5">Next FEFO Expiry</th>
                <th className="px-4 py-2.5 text-right">Cost Value</th>
                <th className="px-4 py-2.5 text-right">Retail Value</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ m, batchCount, sellableQty, nextExpiry, costValue, retailValue }) => (
                <tr key={m.id} onClick={() => navigate('medicine-details', { id: m.id })} className="cursor-pointer hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900">{m.medicine_name}</div>
                    <div className="text-[11px] text-slate-500">{m.generic_name}</div>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{batchCount}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{sellableQty}</td>
                  <td className="px-4 py-2.5 font-mono">{nextExpiry ? formatKarachiDate(nextExpiry) : '—'}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatPKR(costValue, sym)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatPKR(retailValue, sym)}</td>
                  <td className="px-4 py-2.5">
                    <StatusText
                      tone={sellableQty === 0 ? 'danger' : sellableQty <= m.minimum_stock_level ? 'warning' : 'success'}
                      label={sellableQty === 0 ? 'Out of Stock' : sellableQty <= m.minimum_stock_level ? 'Low Stock' : 'Optimal'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const BatchesPage: React.FC = () => {
  const { snapshot, user, navigate, notify, updateSnapshot, appendAudit, hasPermission } = useStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [adjustBatch, setAdjustBatch] = useState<MedicineBatch | null>(null);

  const [newBatch, setNewBatch] = useState({
    medicine_id: snapshot?.medicines[0]?.id || '',
    supplier_id: snapshot?.suppliers[0]?.id || '',
    batch_number: '',
    expiry_date: '',
    quantity: 50,
    purchase_price: 0,
    selling_price: 0,
    location_rack: '',
    reason: 'Opening / Direct Stock-In',
  });

  const [adjForm, setAdjForm] = useState({
    action_type: 'adjustment_in' as 'adjustment_in' | 'adjustment_out' | 'damaged' | 'expired' | 'transfer',
    quantity: 1,
    reason: '',
    target_location_rack: '',
  });

  const canAdjust = hasPermission('batches.adjust');
  const pageSize = 15;

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    return snapshot.batches.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      const med = snapshot.medicines.find((m) => m.id === b.medicine_id);
      if (!q) return true;
      return (
        b.batch_number.toLowerCase().includes(q) ||
        (med && (med.medicine_name.toLowerCase().includes(q) || med.generic_name.toLowerCase().includes(q)))
      );
    });
  }, [snapshot, query, statusFilter]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const batchId = `batch-${Date.now()}`;
    updateSnapshot((prev) => {
      const med = prev.medicines.find((m) => m.id === newBatch.medicine_id);
      const created: MedicineBatch = {
        id: batchId,
        medicine_id: newBatch.medicine_id,
        supplier_id: newBatch.supplier_id || null,
        purchase_id: null,
        batch_number: newBatch.batch_number,
        purchase_date: now.slice(0, 10),
        expiry_date: newBatch.expiry_date,
        received_quantity: newBatch.quantity,
        remaining_quantity: newBatch.quantity,
        purchase_price: newBatch.purchase_price,
        selling_price: newBatch.selling_price,
        status: 'active',
        location_rack: newBatch.location_rack || null,
        created_at: now,
        updated_at: now,
      };
      return {
        ...prev,
        batches: [created, ...prev.batches],
        stockMovements: [
          {
            id: `sm-${Date.now()}`,
            medicine_id: newBatch.medicine_id,
            medicine_name: med?.medicine_name || 'Medicine',
            batch_id: batchId,
            batch_number: newBatch.batch_number,
            movement_type: 'adjustment_in',
            quantity_change: newBatch.quantity,
            quantity_before: 0,
            quantity_after: newBatch.quantity,
            reference_type: 'batch',
            reference_id: batchId,
            reason: newBatch.reason || 'Direct Stock-In',
            performed_by: user?.id || 'usr-admin-1',
            performed_by_name: user?.full_name || 'Muhammad Ali',
            created_at: now,
          },
          ...prev.stockMovements,
        ],
      };
    });
    appendAudit('CREATE_BATCH', 'batches', batchId, { batch_number: newBatch.batch_number });
    notify('success', `Batch ${newBatch.batch_number} created and stock added.`);
    setAddModalOpen(false);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustBatch) return;
    const now = new Date().toISOString();
    updateSnapshot((prev) => {
      const target = prev.batches.find((b) => b.id === adjustBatch.id);
      if (!target) return prev;
      const med = prev.medicines.find((m) => m.id === target.medicine_id);
      let nextQty = target.remaining_quantity;
      let nextStatus = target.status;
      let nextRack = target.location_rack;
      let qtyChange = 0;

      if (adjForm.action_type === 'adjustment_in') {
        qtyChange = adjForm.quantity;
        nextQty += adjForm.quantity;
        nextStatus = 'active';
      } else if (adjForm.action_type === 'transfer') {
        nextRack = adjForm.target_location_rack || target.location_rack;
      } else {
        qtyChange = -Math.min(target.remaining_quantity, adjForm.quantity);
        nextQty = Math.max(0, target.remaining_quantity + qtyChange);
        if (adjForm.action_type === 'damaged') nextStatus = 'damaged';
        else if (adjForm.action_type === 'expired') nextStatus = 'expired';
        else if (nextQty <= 0) nextStatus = 'depleted';
      }

      return {
        ...prev,
        batches: prev.batches.map((b) =>
          b.id === adjustBatch.id
            ? { ...b, remaining_quantity: nextQty, status: nextStatus, location_rack: nextRack, updated_at: now }
            : b
        ),
        stockMovements: [
          {
            id: `sm-${Date.now()}`,
            medicine_id: target.medicine_id,
            medicine_name: med?.medicine_name || 'Medicine',
            batch_id: target.id,
            batch_number: target.batch_number,
            movement_type: adjForm.action_type === 'transfer' ? 'transfer_out' : adjForm.action_type,
            quantity_change: qtyChange,
            quantity_before: target.remaining_quantity,
            quantity_after: nextQty,
            reference_type: 'batch',
            reference_id: target.id,
            reason: adjForm.reason || 'Stock adjustment',
            performed_by: user?.id || 'usr-admin-1',
            performed_by_name: user?.full_name || 'Muhammad Ali',
            created_at: now,
          },
          ...prev.stockMovements,
        ],
      };
    });
    appendAudit('ADJUST_BATCH', 'batches', adjustBatch.id, adjForm);
    notify('success', `Batch ${adjustBatch.batch_number} updated.`);
    setAdjustBatch(null);
  };

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-4">
      <PageHeader
        title="Batch Management (FEFO)"
        subtitle="Track batch numbers, expiry dates, purchase costs, selling prices, and rack locations"
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('stock-adjustments')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Movement History
            </button>
            {canAdjust && (
              <button
                type="button"
                onClick={() => {
                  setNewBatch((prev) => ({
                    ...prev,
                    medicine_id: snapshot.medicines[0]?.id || '',
                    supplier_id: snapshot.suppliers[0]?.id || '',
                  }));
                  setAddModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Batch Stock-In
              </button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search batch number or medicine..." className="flex-1 min-w-[220px]" />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="depleted">Depleted</option>
          <option value="expired">Expired</option>
          <option value="damaged">Damaged</option>
        </select>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Medicine</th>
                <th className="px-4 py-2.5">Batch #</th>
                <th className="px-4 py-2.5">Expiry Date</th>
                <th className="px-4 py-2.5 text-right">Remaining / Recv</th>
                <th className="px-4 py-2.5 text-right">Cost</th>
                <th className="px-4 py-2.5 text-right">Selling</th>
                <th className="px-4 py-2.5">Status</th>
                {canAdjust && <th className="px-4 py-2.5 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((b) => {
                const med = snapshot.medicines.find((m) => m.id === b.medicine_id);
                return (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{med?.medicine_name || 'Unknown'}</td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-800">{b.batch_number}</td>
                    <td className="px-4 py-2.5 font-mono">{formatKarachiDate(b.expiry_date)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      <span className="font-semibold text-slate-900">{b.remaining_quantity}</span>
                      <span className="text-slate-400"> / {b.received_quantity}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatPKR(b.purchase_price, sym)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatPKR(b.selling_price, sym)}</td>
                    <td className="px-4 py-2.5">
                      <StatusText
                        tone={b.status === 'active' ? 'success' : b.status === 'expired' || b.status === 'damaged' ? 'danger' : 'neutral'}
                        label={b.status}
                      />
                    </td>
                    {canAdjust && (
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustBatch(b);
                            setAdjForm({ action_type: 'adjustment_in', quantity: 1, reason: '', target_location_rack: b.location_rack || '' });
                          }}
                          className="rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Adjust
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
      </div>

      {/* Add Batch Modal */}
      <Modal open={addModalOpen} onClose={() => setAddModalOpen(false)} title="Add Opening / Direct Batch">
        <form onSubmit={handleCreateBatch} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Medicine *</label>
            <select
              required
              value={newBatch.medicine_id}
              onChange={(e) => setNewBatch({ ...newBatch, medicine_id: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              {snapshot.medicines.filter((m) => !m.is_archived).map((m) => (
                <option key={m.id} value={m.id}>{m.medicine_name} ({m.generic_name})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Batch Number *</label>
              <input
                required
                type="text"
                value={newBatch.batch_number}
                onChange={(e) => setNewBatch({ ...newBatch, batch_number: e.target.value })}
                className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Expiry Date *</label>
              <input
                required
                type="date"
                value={newBatch.expiry_date}
                onChange={(e) => setNewBatch({ ...newBatch, expiry_date: e.target.value })}
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantity *</label>
              <input
                required
                min={1}
                type="number"
                value={newBatch.quantity}
                onChange={(e) => setNewBatch({ ...newBatch, quantity: Number(e.target.value) })}
                className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Rack Location</label>
              <input
                type="text"
                placeholder="e.g. A-02"
                value={newBatch.location_rack}
                onChange={(e) => setNewBatch({ ...newBatch, location_rack: e.target.value })}
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Purchase Cost (PKR) *</label>
              <input
                required
                min={0}
                step="0.01"
                type="number"
                value={newBatch.purchase_price}
                onChange={(e) => setNewBatch({ ...newBatch, purchase_price: Number(e.target.value) })}
                className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Selling Price (PKR) *</label>
              <input
                required
                min={0}
                step="0.01"
                type="number"
                value={newBatch.selling_price}
                onChange={(e) => setNewBatch({ ...newBatch, selling_price: Number(e.target.value) })}
                className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddModalOpen(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">
              Cancel
            </button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700">
              Create Batch
            </button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustBatch)}
        onClose={() => setAdjustBatch(null)}
        title={`Adjust Batch — ${adjustBatch?.batch_number || ''}`}
        subtitle={`Current remaining stock: ${adjustBatch?.remaining_quantity ?? 0}`}
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Adjustment Type</label>
            <select
              value={adjForm.action_type}
              onChange={(e) => setAdjForm({ ...adjForm, action_type: e.target.value as typeof adjForm.action_type })}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="adjustment_in">Stock In (+)</option>
              <option value="adjustment_out">Stock Out (-)</option>
              <option value="damaged">Mark Damaged (-)</option>
              <option value="expired">Mark Expired / Write-off (-)</option>
              <option value="transfer">Update Rack / Transfer</option>
            </select>
          </div>
          {adjForm.action_type === 'transfer' ? (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Rack Location</label>
              <input
                required
                type="text"
                value={adjForm.target_location_rack}
                onChange={(e) => setAdjForm({ ...adjForm, target_location_rack: e.target.value })}
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantity *</label>
              <input
                required
                min={1}
                type="number"
                value={adjForm.quantity}
                onChange={(e) => setAdjForm({ ...adjForm, quantity: Number(e.target.value) })}
                className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Audit Reason *</label>
            <input
              required
              type="text"
              placeholder="e.g. Physical shelf recount / broken ampoule"
              value={adjForm.reason}
              onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjustBatch(null)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">
              Cancel
            </button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700">
              Apply Adjustment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const StockAdjustmentsPage: React.FC = () => {
  const { snapshot, navigate } = useStore();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  if (!snapshot) return null;

  const filtered = snapshot.stockMovements.filter((sm) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      (sm.medicine_name || '').toLowerCase().includes(q) ||
      (sm.batch_number || '').toLowerCase().includes(q) ||
      sm.movement_type.toLowerCase().includes(q)
    );
  });

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Immutable Stock Movement Ledger"
        subtitle="Every stock-in, POS sale, return, damage write-off, and adjustment recorded chronologically"
        actions={
          <button
            type="button"
            onClick={() => navigate('batches')}
            className="rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            Perform Batch Adjustment
          </button>
        }
      />
      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search movements by medicine, batch, or type..." className="max-w-md" />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Medicine & Batch</th>
                <th className="px-4 py-2.5">Type</th>
                <th className="px-4 py-2.5 text-right">Change</th>
                <th className="px-4 py-2.5 text-right">Before → After</th>
                <th className="px-4 py-2.5">Reason / Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((sm) => (
                <tr key={sm.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{formatKarachiDate(sm.created_at)}</td>
                  <td className="px-4 py-2">
                    <div className="font-medium text-slate-900">{sm.medicine_name}</div>
                    <div className="font-mono text-[11px] text-slate-500">{sm.batch_number}</div>
                  </td>
                  <td className="px-4 py-2 capitalize">{sm.movement_type.replace(/_/g, ' ')}</td>
                  <td className={`px-4 py-2 text-right font-mono font-semibold tabular-nums ${sm.quantity_change >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {sm.quantity_change >= 0 ? `+${sm.quantity_change}` : sm.quantity_change}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-slate-600 tabular-nums">
                    {sm.quantity_before} → {sm.quantity_after}
                  </td>
                  <td className="px-4 py-2 text-slate-600">
                    <div>{sm.reason || '—'}</div>
                    {sm.performed_by_name && <div className="text-[11px] text-slate-400">By {sm.performed_by_name}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
      </div>
    </div>
  );
};

export const ExpiryManagementPage: React.FC = () => {
  const { snapshot, user, notify, updateSnapshot, appendAudit, hasPermission } = useStore();
  const [tierFilter, setTierFilter] = useState<'all' | 'expired' | 'critical_30' | 'warning_60' | 'notice_90'>('all');

  if (!snapshot) return null;
  const d1 = snapshot.settings.expiry_alert_days_1 || 90;
  const d2 = snapshot.settings.expiry_alert_days_2 || 60;
  const d3 = snapshot.settings.expiry_alert_days_3 || 30;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  const classified = snapshot.batches
    .filter((b) => b.remaining_quantity > 0 && b.status !== 'depleted' && b.status !== 'damaged')
    .map((b) => ({
      batch: b,
      med: snapshot.medicines.find((m) => m.id === b.medicine_id),
      ...classifyBatchExpiry(b.expiry_date, d1, d2, d3),
    }))
    .filter((row) => row.tier !== 'healthy')
    .filter((row) => (tierFilter === 'all' ? true : row.tier === tierFilter))
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  const handleWriteOffExpired = async (b: MedicineBatch) => {
    const now = new Date().toISOString();
    updateSnapshot((prev) => {
      const med = prev.medicines.find((m) => m.id === b.medicine_id);
      return {
        ...prev,
        batches: prev.batches.map((item) =>
          item.id === b.id ? { ...item, remaining_quantity: 0, status: 'expired', updated_at: now } : item
        ),
        stockMovements: [
          {
            id: `sm-${Date.now()}`,
            medicine_id: b.medicine_id,
            medicine_name: med?.medicine_name || 'Medicine',
            batch_id: b.id,
            batch_number: b.batch_number,
            movement_type: 'expired',
            quantity_change: -b.remaining_quantity,
            quantity_before: b.remaining_quantity,
            quantity_after: 0,
            reference_type: 'batch',
            reference_id: b.id,
            reason: 'Expired batch quarantine write-off',
            performed_by: user?.id || 'usr-admin-1',
            performed_by_name: user?.full_name || 'Muhammad Ali',
            created_at: now,
          },
          ...prev.stockMovements,
        ],
      };
    });
    appendAudit('EXPIRED_WRITEOFF', 'batches', b.id, { batch_number: b.batch_number });
    notify('success', `Quarantined & wrote off expired batch ${b.batch_number}.`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Expiry Management"
        subtitle={`Configured alert thresholds: ${d1} days · ${d2} days · ${d3} days · Expired`}
        actions={
          <button
            type="button"
            onClick={() =>
              exportToCSV(
                'expiry_report',
                ['Medicine', 'Batch', 'Expiry Date', 'Days Left', 'Remaining Qty', 'Cost Value'],
                classified.map((c) => [
                  c.med?.medicine_name || '',
                  c.batch.batch_number,
                  c.batch.expiry_date,
                  c.daysRemaining,
                  c.batch.remaining_quantity,
                  (c.batch.remaining_quantity * c.batch.purchase_price).toFixed(2),
                ])
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Expiry Report
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-2 text-xs">
        {[
          { key: 'all', label: 'All Alerts' },
          { key: 'expired', label: 'Already Expired' },
          { key: 'critical_30', label: `Within ${d3} Days` },
          { key: 'warning_60', label: `Within ${d2} Days` },
          { key: 'notice_90', label: `Within ${d1} Days` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setTierFilter(tab.key as typeof tierFilter)}
            className={`rounded-md px-3 py-1.5 font-medium ${
              tierFilter === tab.key ? 'bg-[#0B1F3B] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Medicine</th>
                <th className="px-4 py-2.5">Batch #</th>
                <th className="px-4 py-2.5">Expiry Date</th>
                <th className="px-4 py-2.5">Window</th>
                <th className="px-4 py-2.5 text-right">Stock</th>
                <th className="px-4 py-2.5 text-right">At-Risk Cost</th>
                {hasPermission('batches.adjust') && <th className="px-4 py-2.5 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classified.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    <ClockAlert className="mx-auto mb-2 h-5 w-5 text-slate-300" />
                    No batches in this expiry window.
                  </td>
                </tr>
              ) : (
                classified.map((c) => (
                  <tr key={c.batch.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{c.med?.medicine_name || 'Unknown'}</td>
                    <td className="px-4 py-2.5 font-mono">{c.batch.batch_number}</td>
                    <td className="px-4 py-2.5 font-mono">{formatKarachiDate(c.batch.expiry_date)}</td>
                    <td className="px-4 py-2.5">
                      <StatusText
                        tone={c.tier === 'expired' || c.tier === 'critical_30' ? 'danger' : 'warning'}
                        label={c.daysRemaining <= 0 ? `Expired (${Math.abs(c.daysRemaining)}d ago)` : `${c.daysRemaining} days left`}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">{c.batch.remaining_quantity}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatPKR(c.batch.remaining_quantity * c.batch.purchase_price, sym)}
                    </td>
                    {hasPermission('batches.adjust') && (
                      <td className="px-4 py-2.5 text-right">
                        {c.daysRemaining <= 0 && (
                          <button
                            type="button"
                            onClick={() => handleWriteOffExpired(c.batch)}
                            className="rounded bg-red-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-red-700"
                          >
                            Quarantine Write-off
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
