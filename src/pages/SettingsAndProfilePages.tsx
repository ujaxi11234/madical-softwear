import React, { useState } from 'react';
import { Save, RotateCcw, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { PageHeader } from '../components/ui/CommonUI';

export const SettingsPage: React.FC<{ initialTab?: string }> = ({ initialTab }) => {
  const { snapshot, notify, updateSnapshot, appendAudit, resetDemoData, simulateLiveSale } = useStore();

  const [tab, setTab] = useState(
    initialTab && ['pharmacy', 'billing', 'inventory', 'demo'].includes(initialTab) ? initialTab : 'pharmacy'
  );
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(() => ({
    pharmacy_name: snapshot?.settings.pharmacy_name || 'MEDICAL STORE',
    tagline: snapshot?.settings.tagline || '',
    license_number: snapshot?.settings.license_number || '',
    ntn_number: snapshot?.settings.ntn_number || '',
    phone: snapshot?.settings.phone || '',
    email: snapshot?.settings.email || '',
    address: snapshot?.settings.address || '',
    city: snapshot?.settings.city || 'Karachi',
    currency: snapshot?.settings.currency || 'PKR',
    currency_symbol: snapshot?.settings.currency_symbol || 'Rs.',
    timezone: snapshot?.settings.timezone || 'Asia/Karachi',
    default_tax_percent: snapshot?.settings.default_tax_percent ?? 0,
    max_cashier_discount_percent: snapshot?.settings.max_cashier_discount_percent ?? 5,
    invoice_prefix: snapshot?.settings.invoice_prefix || 'INV',
    receipt_footer: snapshot?.settings.receipt_footer || '',
    default_printer_format: snapshot?.settings.default_printer_format || '80mm',
    expiry_alert_days_1: snapshot?.settings.expiry_alert_days_1 ?? 90,
    expiry_alert_days_2: snapshot?.settings.expiry_alert_days_2 ?? 60,
    expiry_alert_days_3: snapshot?.settings.expiry_alert_days_3 ?? 30,
  }));

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    updateSnapshot((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...form,
        updated_at: new Date().toISOString(),
      },
    }));
    appendAudit('settings.updated', 'settings', 'pharmacy', { pharmacy_name: form.pharmacy_name });
    notify('success', 'Pharmacy demo settings saved to browser storage.');
    setSaving(false);
  };

  if (!snapshot) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pharmacy Settings"
        subtitle="Configure store profile, invoice & thermal printer format, expiry alert windows, and demo data controls"
      />

      <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1.5 text-xs">
        {[
          { key: 'pharmacy', label: 'Pharmacy Profile' },
          { key: 'billing', label: 'Invoice, Tax & Printer' },
          { key: 'inventory', label: 'Expiry & Inventory Alerts' },
          { key: 'demo', label: 'Demo Data Controls' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-md px-3 py-1.5 font-medium ${
              tab === t.key ? 'bg-[#0B1F3B] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'demo' ? (
        <div className="max-w-2xl rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="text-sm font-semibold text-slate-900">Portfolio Demo Workspace Controls</div>
          <p className="text-xs text-slate-600 leading-relaxed">
            All records in this portfolio demonstration are stored locally in your browser&apos;s{' '}
            <code className="font-mono">localStorage</code>. You can simulate live counter orders or reset the workspace back to its initial curated dataset at any time.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={simulateLiveSale}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Simulate Counter Sale
            </button>
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Dataset
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSaveSettings} className="max-w-3xl rounded-lg border border-slate-200 bg-white p-6 space-y-5">
          {tab === 'pharmacy' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Pharmacy Name</label>
                <input value={form.pharmacy_name} onChange={(e) => setForm({ ...form, pharmacy_name: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tagline</label>
                <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Drug Sale License #</label>
                <input value={form.license_number} onChange={(e) => setForm({ ...form, license_number: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">NTN Number</label>
                <input value={form.ntn_number} onChange={(e) => setForm({ ...form, ntn_number: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Street Address</label>
                <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
              </div>
            </div>
          )}

          {tab === 'billing' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Default Printer Format</label>
                <select value={form.default_printer_format} onChange={(e) => setForm({ ...form, default_printer_format: e.target.value as '58mm' | '80mm' | 'a4' })} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
                  <option value="58mm">58mm Thermal Receipt</option>
                  <option value="80mm">80mm Thermal Receipt</option>
                  <option value="a4">A4 Standard Invoice</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Invoice Prefix</label>
                <input value={form.invoice_prefix} onChange={(e) => setForm({ ...form, invoice_prefix: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Default Tax (%)</label>
                <input type="number" min={0} step="0.1" value={form.default_tax_percent} onChange={(e) => setForm({ ...form, default_tax_percent: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Max Cashier Discount (%)</label>
                <input type="number" min={0} max={100} step="0.5" value={form.max_cashier_discount_percent} onChange={(e) => setForm({ ...form, max_cashier_discount_percent: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Receipt Footer Notice</label>
                <textarea rows={2} value={form.receipt_footer} onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })} className="w-full rounded-md border border-slate-200 p-2.5 text-xs" />
              </div>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Expiry Notice Window (Days)</label>
                <input type="number" min={1} value={form.expiry_alert_days_1} onChange={(e) => setForm({ ...form, expiry_alert_days_1: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Expiry Warning Window (Days)</label>
                <input type="number" min={1} value={form.expiry_alert_days_2} onChange={(e) => setForm({ ...form, expiry_alert_days_2: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Expiry Critical Window (Days)</label>
                <input type="number" min={1} value={form.expiry_alert_days_3} onChange={(e) => setForm({ ...form, expiry_alert_days_3: Number(e.target.value) })} className="h-9 w-full rounded-md border border-slate-200 px-3 font-mono text-sm" />
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700">
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export const UserProfilePage: React.FC = () => {
  const { user, notify, updateUserProfile } = useStore();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');

  if (!user) return null;

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile(fullName, phone);
    notify('success', 'Demo profile details updated.');
  };

  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title="Demo Profile" subtitle={`${user.email} · Role: ${user.role.toUpperCase()} (Portfolio Demo)`} />

      <form onSubmit={handleProfileSave} className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-900">Pharmacist / Store Profile</h2>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
        </div>
        <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700">
          Update Profile
        </button>
      </form>
    </div>
  );
};
