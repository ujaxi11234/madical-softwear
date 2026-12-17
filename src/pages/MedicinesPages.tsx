import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Upload,
  Download,
  Edit3,
  Eye,
  Archive,
  Trash2,
  ArrowLeft,
  Pill,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getSellableStock } from '../services/fefo';
import { exportToCSV, formatKarachiDate, formatPKR, parseCSV } from '../utils/formatters';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  PaginationBar,
  SearchInput,
  StatusText,
} from '../components/ui/CommonUI';
import type { Medicine } from '../types/pharmacy';

export const MedicineListPage: React.FC = () => {
  const { snapshot, navigate, notify, updateSnapshot, appendAudit, hasPermission } = useStore();
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'archived'>('active');
  const [sortBy, setSortBy] = useState<'name' | 'stock'>('name');
  const [page, setPage] = useState(1);
  const [archiveTarget, setArchiveTarget] = useState<Medicine | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const canManage = hasPermission('medicines.manage');
  const pageSize = 15;

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    const list = snapshot.medicines.filter((m) => {
      if (statusFilter === 'archived' && !m.is_archived) return false;
      if (statusFilter === 'active' && (m.is_archived || !m.is_active)) return false;
      if (statusFilter === 'inactive' && (m.is_archived || m.is_active)) return false;
      if (catFilter !== 'all' && m.category_id !== catFilter) return false;
      if (!q) return true;
      return (
        m.medicine_name.toLowerCase().includes(q) ||
        m.generic_name.toLowerCase().includes(q) ||
        (m.brand_name && m.brand_name.toLowerCase().includes(q)) ||
        (m.barcode && m.barcode.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      if (sortBy === 'stock') {
        return getSellableStock(snapshot.batches, a.id) - getSellableStock(snapshot.batches, b.id);
      }
      return a.medicine_name.localeCompare(b.medicine_name);
    });
  }, [snapshot, query, catFilter, statusFilter, sortBy]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleExportCSV = () => {
    if (!snapshot) return;
    exportToCSV(
      'medicines_catalog',
      ['Medicine Name', 'Generic Name', 'Brand', 'Manufacturer', 'Category', 'Strength', 'Dosage Form', 'Barcode', 'Rx Required', 'Min Stock', 'Sellable Stock', 'Status'],
      filtered.map((m) => [
        m.medicine_name,
        m.generic_name,
        m.brand_name || '',
        m.manufacturer || '',
        m.category_name || '',
        m.strength || '',
        m.dosage_form,
        m.barcode || '',
        m.prescription_required ? 'Yes' : 'No',
        m.minimum_stock_level,
        getSellableStock(snapshot.batches, m.id),
        m.is_archived ? 'Archived' : m.is_active ? 'Active' : 'Inactive',
      ])
    );
    notify('success', `Exported ${filtered.length} medicines to CSV.`);
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseCSV(text);
      if (rows.length < 2) {
        notify('error', 'CSV file must include a header row and at least one medicine row.');
        return;
      }
      const headers = rows[0].map((h) => h.toLowerCase().trim());
      const items = rows.slice(1).map((cols) => {
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = cols[i] ?? '';
        });
        return {
          medicine_name: obj['medicine name'] || obj['medicine_name'] || cols[0],
          generic_name: obj['generic name'] || obj['generic_name'] || cols[1],
          brand_name: obj['brand'] || obj['brand_name'] || '',
          manufacturer: obj['manufacturer'] || '',
          category: obj['category'] || 'Tablets',
          strength: obj['strength'] || '',
          dosage_form: obj['dosage form'] || obj['dosage_form'] || 'Tablet',
          barcode: obj['barcode'] || '',
          prescription_required: obj['rx required'] || obj['prescription_required'] || 'false',
          minimum_stock_level: Number(obj['min stock'] || obj['minimum_stock_level'] || 10),
        };
      });
      const now = new Date().toISOString();
      updateSnapshot((prev) => {
        const nextMeds = items
          .filter((it) => it.medicine_name && it.generic_name)
          .map((it, idx) => {
            const matchedCat = prev.categories.find(
              (c) => c.name.toLowerCase() === (it.category || '').toLowerCase()
            );
            return {
              id: `med-${Date.now()}-${idx}`,
              medicine_name: it.medicine_name,
              generic_name: it.generic_name,
              brand_name: it.brand_name || null,
              manufacturer: it.manufacturer || null,
              category_id: matchedCat?.id || prev.categories[0]?.id || null,
              category_name: matchedCat?.name || it.category || 'Tablets',
              strength: it.strength || null,
              dosage_form: it.dosage_form || 'Tablet',
              barcode: it.barcode || null,
              description: null,
              prescription_required: String(it.prescription_required).toLowerCase() === 'true' || String(it.prescription_required).toLowerCase() === 'yes',
              minimum_stock_level: Number.isFinite(it.minimum_stock_level) ? it.minimum_stock_level : 10,
              is_active: true,
              is_archived: false,
              created_at: now,
              updated_at: now,
            };
          });
        return { ...prev, medicines: [...nextMeds, ...prev.medicines] };
      });
      appendAudit('IMPORT_MEDICINES', 'medicines', null, { count: items.length });
      notify('success', `Imported ${items.length} medicines from CSV.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'CSV import failed');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    updateSnapshot((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m) =>
        m.id === archiveTarget.id
          ? { ...m, is_archived: !m.is_archived, updated_at: new Date().toISOString() }
          : m
      ),
    }));
    appendAudit(archiveTarget.is_archived ? 'RESTORE_MEDICINE' : 'ARCHIVE_MEDICINE', 'medicines', archiveTarget.id);
    notify('success', `${archiveTarget.medicine_name} ${archiveTarget.is_archived ? 'restored' : 'archived'}.`);
    setArchiveTarget(null);
  };

  if (!snapshot) return null;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Medicine Catalog"
        subtitle="Manage pharmacy formulary, barcodes, and batch-based minimum stock thresholds"
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            {canManage && (
              <>
                <input ref={fileRef} type="file" accept=".csv" onChange={handleImportCSV} className="hidden" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import CSV
                </button>
                <button
                  type="button"
                  onClick={() => navigate('add-medicine')}
                  className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Medicine
                </button>
              </>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPage(1);
          }}
          placeholder="Search by medicine name, generic, brand, or barcode..."
          className="flex-1 min-w-[220px]"
        />
        <select
          value={catFilter}
          onChange={(e) => {
            setCatFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-sky-600 focus:outline-none"
        >
          <option value="all">All Categories</option>
          {snapshot.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'active' | 'inactive' | 'archived');
            setPage(1);
          }}
          className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-sky-600 focus:outline-none"
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="archived">Archived</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'name' | 'stock')}
          className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-sky-600 focus:outline-none"
        >
          <option value="name">Sort: Name (A–Z)</option>
          <option value="stock">Sort: Lowest Stock First</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Pill className="h-5 w-5" />}
          title="No medicines found"
          description="Try clearing filters or add a new medicine to your pharmacy catalog."
          action={
            canManage ? (
              <button
                type="button"
                onClick={() => navigate('add-medicine')}
                className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Add First Medicine
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Medicine / Generic</th>
                  <th className="px-4 py-2.5">Category & Form</th>
                  <th className="px-4 py-2.5">Barcode</th>
                  <th className="px-4 py-2.5 text-right">Sellable Stock</th>
                  <th className="px-4 py-2.5 text-right">Min Level</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((m) => {
                  const stock = getSellableStock(snapshot.batches, m.id);
                  const low = stock <= m.minimum_stock_level;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900">
                          {m.medicine_name}
                          {m.prescription_required && (
                            <span className="ml-1.5 text-[10px] font-mono text-amber-700">· Rx</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {m.generic_name} {m.manufacturer ? `· ${m.manufacturer}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {m.category_name || 'Other'} · {m.dosage_form}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">{m.barcode || '—'}</td>
                      <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${low ? 'text-red-700' : 'text-slate-900'}`}>
                        {stock}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-500 tabular-nums">
                        {m.minimum_stock_level}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusText
                          tone={m.is_archived ? 'neutral' : m.is_active ? 'success' : 'warning'}
                          label={m.is_archived ? 'Archived' : m.is_active ? 'Active' : 'Inactive'}
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => navigate('medicine-details', { id: m.id })}
                            title="View Details"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => navigate('edit-medicine', { id: m.id })}
                                title="Edit"
                                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-700"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setArchiveTarget(m)}
                                title={m.is_archived ? 'Restore' : 'Archive'}
                                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-red-700"
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={archiveTarget?.is_archived ? 'Restore Medicine' : 'Archive Medicine'}
        message={`Are you sure you want to ${archiveTarget?.is_archived ? 'restore' : 'archive'} "${archiveTarget?.medicine_name}"? Historical invoices and batch records remain preserved.`}
        confirmLabel={archiveTarget?.is_archived ? 'Restore' : 'Archive'}
        danger={!archiveTarget?.is_archived}
        onConfirm={handleConfirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );
};

export const MedicineFormPage: React.FC<{ editId?: string }> = ({ editId }) => {
  const { snapshot, navigate, notify, updateSnapshot, appendAudit } = useStore();
  const existing = editId ? snapshot?.medicines.find((m) => m.id === editId) : undefined;

  const [form, setForm] = useState({
    medicine_name: existing?.medicine_name || '',
    generic_name: existing?.generic_name || '',
    brand_name: existing?.brand_name || '',
    manufacturer: existing?.manufacturer || '',
    category_id: existing?.category_id || snapshot?.categories[0]?.id || '',
    strength: existing?.strength || '',
    dosage_form: existing?.dosage_form || 'Tablet',
    barcode: existing?.barcode || '',
    description: existing?.description || '',
    prescription_required: existing?.prescription_required ?? false,
    minimum_stock_level: existing?.minimum_stock_level ?? 15,
    is_active: existing?.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const catName = snapshot?.categories.find((c) => c.id === form.category_id)?.name || 'General';
      if (existing) {
        updateSnapshot((prev) => ({
          ...prev,
          medicines: prev.medicines.map((m) =>
            m.id === existing.id
              ? {
                  ...m,
                  ...form,
                  brand_name: form.brand_name || null,
                  manufacturer: form.manufacturer || null,
                  strength: form.strength || null,
                  barcode: form.barcode || null,
                  description: form.description || null,
                  category_name: catName,
                  updated_at: now,
                }
              : m
          ),
        }));
        appendAudit('UPDATE_MEDICINE', 'medicines', existing.id, { medicine_name: form.medicine_name });
        notify('success', `Updated ${form.medicine_name}.`);
      } else {
        const newId = `med-${Date.now()}`;
        updateSnapshot((prev) => ({
          ...prev,
          medicines: [
            {
              id: newId,
              medicine_name: form.medicine_name,
              generic_name: form.generic_name,
              brand_name: form.brand_name || null,
              manufacturer: form.manufacturer || null,
              category_id: form.category_id || null,
              category_name: catName,
              strength: form.strength || null,
              dosage_form: form.dosage_form,
              barcode: form.barcode || null,
              description: form.description || null,
              prescription_required: form.prescription_required,
              minimum_stock_level: form.minimum_stock_level,
              is_active: form.is_active,
              is_archived: false,
              created_at: now,
              updated_at: now,
            },
            ...prev.medicines,
          ],
        }));
        appendAudit('CREATE_MEDICINE', 'medicines', newId, { medicine_name: form.medicine_name });
        notify('success', `Added ${form.medicine_name} to catalog.`);
      }
      navigate('medicines');
    } finally {
      setSaving(false);
    }
  };

  if (!snapshot) return null;

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader
        title={existing ? `Edit Medicine — ${existing.medicine_name}` : 'Add New Medicine'}
        subtitle="Define medicine master metadata. Inventory quantities are tracked per batch."
        actions={
          <button
            type="button"
            onClick={() => navigate('medicines')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Medicines
          </button>
        }
      />

      <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Medicine Name *</label>
            <input
              required
              type="text"
              placeholder="e.g. Panadol 500mg"
              value={form.medicine_name}
              onChange={(e) => setForm({ ...form, medicine_name: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Generic Name *</label>
            <input
              required
              type="text"
              placeholder="e.g. Paracetamol"
              value={form.generic_name}
              onChange={(e) => setForm({ ...form, generic_name: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Brand Name</label>
            <input
              type="text"
              value={form.brand_name}
              onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Manufacturer</label>
            <input
              type="text"
              placeholder="e.g. GSK Pakistan"
              value={form.manufacturer}
              onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
            <select
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm focus:border-sky-600 focus:outline-none"
            >
              {snapshot.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Dosage Form *</label>
            <input
              required
              type="text"
              placeholder="Tablet / Capsule / Syrup 120ml"
              value={form.dosage_form}
              onChange={(e) => setForm({ ...form, dosage_form: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Strength</label>
            <input
              type="text"
              placeholder="e.g. 500 mg"
              value={form.strength}
              onChange={(e) => setForm({ ...form, strength: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Barcode (Scanner Wedge)</label>
            <input
              type="text"
              placeholder="Scan or enter EAN/UPC barcode"
              value={form.barcode}
              onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Minimum Stock Alert Level</label>
            <input
              type="number"
              min={0}
              value={form.minimum_stock_level}
              onChange={(e) => setForm({ ...form, minimum_stock_level: Number(e.target.value) })}
              className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div className="flex items-end gap-5 pb-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.prescription_required}
                onChange={(e) => setForm({ ...form, prescription_required: e.target.checked })}
                className="rounded border-slate-300 text-sky-600"
              />
              Prescription Required (Rx)
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="rounded border-slate-300 text-sky-600"
              />
              Active
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Clinical Notes / Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-md border border-slate-200 p-3 text-sm focus:border-sky-600 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => navigate('medicines')}
            className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-sky-600 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : existing ? 'Update Medicine' : 'Save Medicine'}
          </button>
        </div>
      </form>
    </div>
  );
};

export const MedicineDetailsPage: React.FC<{ medicineId?: string }> = ({ medicineId }) => {
  const { snapshot, navigate, hasPermission } = useStore();
  if (!snapshot) return null;
  const med = snapshot.medicines.find((m) => m.id === medicineId);
  if (!med) {
    return (
      <EmptyState
        icon={<Pill className="h-5 w-5" />}
        title="Medicine not found"
        description="The requested medicine record could not be located."
        action={
          <button type="button" onClick={() => navigate('medicines')} className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">
            Return to Catalog
          </button>
        }
      />
    );
  }

  const medBatches = snapshot.batches.filter((b) => b.medicine_id === med.id);
  const medMovements = snapshot.stockMovements.filter((sm) => sm.medicine_id === med.id).slice(0, 20);
  const sellable = getSellableStock(snapshot.batches, med.id);
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-5">
      <PageHeader
        title={med.medicine_name}
        subtitle={`${med.generic_name} · ${med.dosage_form} ${med.strength ? `· ${med.strength}` : ''}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('medicines')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            {hasPermission('medicines.manage') && (
              <button
                type="button"
                onClick={() => navigate('edit-medicine', { id: med.id })}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Medicine
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Sellable Stock (FEFO)</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">{sellable}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Minimum Level</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">{med.minimum_stock_level}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Batches</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">{medBatches.length}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Barcode</div>
          <div className="mt-1 font-mono text-sm font-semibold text-slate-900">{med.barcode || 'None'}</div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-slate-900">Batches for {med.medicine_name}</h2>
          <button type="button" onClick={() => navigate('batches')} className="text-xs font-medium text-sky-600 hover:underline">
            Manage All Batches
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Batch #</th>
                <th className="px-4 py-2">Expiry Date</th>
                <th className="px-4 py-2 text-right">Received</th>
                <th className="px-4 py-2 text-right">Remaining</th>
                <th className="px-4 py-2 text-right">Cost</th>
                <th className="px-4 py-2 text-right">Selling</th>
                <th className="px-4 py-2">Rack</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {medBatches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-400">
                    No batches recorded yet. Receive a purchase or add an opening batch.
                  </td>
                </tr>
              ) : (
                medBatches.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-2 font-mono font-semibold text-slate-900">{b.batch_number}</td>
                    <td className="px-4 py-2 font-mono">{formatKarachiDate(b.expiry_date)}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums">{b.received_quantity}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold tabular-nums">{b.remaining_quantity}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums">{formatPKR(b.purchase_price, sym)}</td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums">{formatPKR(b.selling_price, sym)}</td>
                    <td className="px-4 py-2">{b.location_rack || '—'}</td>
                    <td className="px-4 py-2">
                      <StatusText
                        tone={b.status === 'active' ? 'success' : b.status === 'expired' || b.status === 'damaged' ? 'danger' : 'neutral'}
                        label={b.status}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-slate-900">Immutable Stock Movement History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Batch</th>
                <th className="px-4 py-2">Movement</th>
                <th className="px-4 py-2 text-right">Change</th>
                <th className="px-4 py-2 text-right">After</th>
                <th className="px-4 py-2">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {medMovements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No stock movements recorded yet.
                  </td>
                </tr>
              ) : (
                medMovements.map((sm) => (
                  <tr key={sm.id}>
                    <td className="px-4 py-2 text-slate-600">{formatKarachiDate(sm.created_at)}</td>
                    <td className="px-4 py-2 font-mono">{sm.batch_number}</td>
                    <td className="px-4 py-2 capitalize">{sm.movement_type.replace(/_/g, ' ')}</td>
                    <td className={`px-4 py-2 text-right font-mono font-semibold tabular-nums ${sm.quantity_change >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {sm.quantity_change >= 0 ? `+${sm.quantity_change}` : sm.quantity_change}
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums">{sm.quantity_after}</td>
                    <td className="px-4 py-2 text-slate-600">{sm.reason || '—'}</td>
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

export const CategoriesPage: React.FC = () => {
  const { snapshot, notify, updateSnapshot, appendAudit, hasPermission } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const canManage = hasPermission('medicines.manage');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const newId = `cat-${Date.now()}`;
    updateSnapshot((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        {
          id: newId,
          name,
          description: description || null,
          is_default: false,
          is_active: true,
          created_at: new Date().toISOString(),
        },
      ],
    }));
    appendAudit('CREATE_CATEGORY', 'categories', newId, { name });
    notify('success', `Category "${name}" added.`);
    setName('');
    setDescription('');
    setModalOpen(false);
  };

  const handleDelete = async (id: string, catName: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
    }));
    appendAudit('DELETE_CATEGORY', 'categories', id, { name: catName });
    notify('success', `Category "${catName}" deleted.`);
  };

  if (!snapshot) return null;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Medicine Categories"
        subtitle="Standard dosage classifications and owner-defined pharmacy categories"
        actions={
          canManage ? (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Plus className="h-3.5 w-3.5" />
              New Category
            </button>
          ) : undefined
        }
      />

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Category Name</th>
              <th className="px-4 py-2.5">Description</th>
              <th className="px-4 py-2.5 text-right">Medicines Count</th>
              <th className="px-4 py-2.5">Origin</th>
              <th className="px-4 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {snapshot.categories.map((cat) => {
              const count = snapshot.medicines.filter((m) => m.category_id === cat.id && !m.is_archived).length;
              return (
                <tr key={cat.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{cat.name}</td>
                  <td className="px-4 py-2.5 text-slate-600">{cat.description || '—'}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{count}</td>
                  <td className="px-4 py-2.5 text-slate-500">{cat.is_default ? 'Standard' : 'Custom'}</td>
                  <td className="px-4 py-2.5 text-right">
                    {canManage && !cat.is_default && count === 0 ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(cat.id, cat.name)}
                        className="inline-flex items-center gap-1 text-red-600 hover:text-red-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Custom Category">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category Name *</label>
            <input
              required
              type="text"
              placeholder="e.g. Inhalers"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">
              Cancel
            </button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700">
              Create Category
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
