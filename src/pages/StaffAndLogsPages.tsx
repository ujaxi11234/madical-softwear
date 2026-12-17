import React, { useMemo, useState } from 'react';
import { Plus, ShieldCheck, UserCog } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatKarachiDateTime } from '../utils/formatters';
import { Modal, PageHeader, PaginationBar, SearchInput, StatusText } from '../components/ui/CommonUI';
import type { RolePermission, StaffProfile, UserRole } from '../types/pharmacy';

export const StaffManagementPage: React.FC = () => {
  const { snapshot, user, notify, updateSnapshot, appendAudit } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffProfile | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: 'cashier' as UserRole,
    is_active: true,
  });

  const openModal = (staff?: StaffProfile) => {
    if (staff) {
      setEditing(staff);
      setForm({
        full_name: staff.full_name,
        email: staff.email,
        phone: staff.phone || '',
        role: staff.role,
        is_active: staff.is_active,
      });
    } else {
      setEditing(null);
      setForm({
        full_name: '',
        email: '',
        phone: '',
        role: 'cashier',
        is_active: true,
      });
    }
    setModalOpen(true);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const nowISO = new Date().toISOString();
    if (editing) {
      updateSnapshot((prev) => ({
        ...prev,
        staff: prev.staff.map((st) =>
          st.id === editing.id
            ? {
                ...st,
                full_name: form.full_name,
                phone: form.phone,
                role: form.role,
                is_active: form.is_active,
              }
            : st
        ),
      }));
      appendAudit('staff.updated', 'staff', editing.id, { full_name: form.full_name, role: form.role });
      notify('success', `Updated staff profile for ${form.full_name}.`);
    } else {
      const newStaff: StaffProfile = {
        id: `usr-${Date.now()}`,
        email: form.email,
        full_name: form.full_name,
        phone: form.phone || null,
        role: form.role,
        is_active: true,
        last_login_at: nowISO,
        created_at: nowISO,
      };
      updateSnapshot((prev) => ({
        ...prev,
        staff: [...prev.staff, newStaff],
      }));
      appendAudit('staff.created', 'staff', newStaff.id, { full_name: form.full_name, role: form.role });
      notify('success', `Added ${form.role} profile for ${form.full_name}.`);
    }
    setModalOpen(false);
  };

  const handleTogglePermission = (perm: RolePermission) => {
    if (perm.role === 'owner') return;
    updateSnapshot((prev) => ({
      ...prev,
      permissions: prev.permissions.map((p) =>
        p.role === perm.role && p.permission_key === perm.permission_key
          ? { ...p, allowed: !p.allowed }
          : p
      ),
    }));
    appendAudit('permissions.updated', 'permissions', perm.permission_key, {
      role: perm.role,
      allowed: !perm.allowed,
    });
    notify('success', `Updated permission "${perm.permission_key}" for ${perm.role}.`);
  };

  if (!snapshot) return null;

  const permKeys = Array.from(new Set(snapshot.permissions.map((p) => p.permission_key)));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Role Permissions"
        subtitle="Manage employee profiles, status, and RBAC permission matrix (interactive portfolio demonstration)"
        actions={
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Staff Member
          </button>
        }
      />

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold flex items-center gap-2">
          <UserCog className="h-4 w-4 text-sky-600" />
          Employee Directory & Roles
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Email / Phone</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Last Active</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.staff.map((st) => (
                <tr key={st.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">
                    {st.full_name} {st.id === user?.id && <span className="text-[10px] text-sky-600">(Active Demo Profile)</span>}
                  </td>
                  <td className="px-4 py-2.5">
                    <div>{st.email}</div>
                    <div className="text-[11px] text-slate-500">{st.phone || '—'}</div>
                  </td>
                  <td className="px-4 py-2.5 uppercase font-mono text-[11px] font-semibold text-slate-700">{st.role}</td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {st.last_login_at ? formatKarachiDateTime(st.last_login_at) : 'Recently active'}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusText tone={st.is_active ? 'success' : 'danger'} label={st.is_active ? 'Active' : 'Inactive'} />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button type="button" onClick={() => openModal(st)} className="rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100">
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-sky-600" />
          Role Permissions Matrix (Portfolio Demo)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Permission</th>
                <th className="px-4 py-2.5">Description</th>
                <th className="px-4 py-2.5 text-center">Owner</th>
                <th className="px-4 py-2.5 text-center">Pharmacist</th>
                <th className="px-4 py-2.5 text-center">Cashier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {permKeys.map((key) => {
                const ownerP = snapshot.permissions.find((p) => p.role === 'owner' && p.permission_key === key);
                const pharmP = snapshot.permissions.find((p) => p.role === 'pharmacist' && p.permission_key === key);
                const cashP = snapshot.permissions.find((p) => p.role === 'cashier' && p.permission_key === key);
                return (
                  <tr key={key} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono text-[11px] font-semibold text-slate-800">{key}</td>
                    <td className="px-4 py-2 text-slate-600">{ownerP?.description || pharmP?.description || ''}</td>
                    <td className="px-4 py-2 text-center">
                      <input type="checkbox" checked readOnly disabled className="rounded border-slate-300 text-sky-600 opacity-60" />
                    </td>
                    <td className="px-4 py-2 text-center">
                      {pharmP && (
                        <input
                          type="checkbox"
                          checked={pharmP.allowed}
                          onChange={() => handleTogglePermission(pharmP)}
                          className="rounded border-slate-300 text-sky-600 cursor-pointer"
                        />
                      )}
                    </td>
                    <td className="px-4 py-2 text-center">
                      {cashP && (
                        <input
                          type="checkbox"
                          checked={cashP.allowed}
                          onChange={() => handleTogglePermission(cashP)}
                          className="rounded border-slate-300 text-sky-600 cursor-pointer"
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Staff — ${editing.full_name}` : 'Add Staff Profile'}>
        <form onSubmit={handleSaveStaff} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
            <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
          </div>
          {!editing && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role *</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm">
                <option value="cashier">Cashier</option>
                <option value="pharmacist">Pharmacist</option>
                <option value="owner">Owner / Administrator</option>
              </select>
            </div>
          </div>
          {editing && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="rounded border-slate-300 text-sky-600" />
              Account Active
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium">Cancel</button>
            <button type="submit" className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white">Save Staff</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const ActivityLogsPage: React.FC = () => {
  const { snapshot } = useStore();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const filtered = useMemo(() => {
    if (!snapshot) return [];
    const q = query.trim().toLowerCase();
    return snapshot.auditLogs.filter((a) =>
      !q
        ? true
        : a.actor_name.toLowerCase().includes(q) ||
          a.action.toLowerCase().includes(q) ||
          a.entity_type.toLowerCase().includes(q)
    );
  }, [snapshot, query]);

  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (!snapshot) return null;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Activity Audit Logs"
        subtitle="Chronological record of sales, medicine edits, purchases, returns, and adjustments in this browser session"
      />

      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search by staff name, action, or table..." className="max-w-md" />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Staff Member</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Entity</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{formatKarachiDateTime(log.created_at)}</td>
                  <td className="px-4 py-2 font-medium text-slate-900">{log.actor_name}</td>
                  <td className="px-4 py-2 uppercase font-mono text-[11px] text-slate-600">{log.actor_role}</td>
                  <td className="px-4 py-2 font-mono text-sky-700">{log.action}</td>
                  <td className="px-4 py-2 font-mono text-slate-600">{log.entity_type}</td>
                  <td className="px-4 py-2 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                    {JSON.stringify(log.details)}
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
