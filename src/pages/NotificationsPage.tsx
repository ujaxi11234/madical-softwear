import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatKarachiDateTime } from '../utils/formatters';
import { EmptyState, PageHeader, StatusText } from '../components/ui/CommonUI';

export const NotificationsPage: React.FC = () => {
  const { snapshot, notify, updateSnapshot } = useStore();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const items = useMemo(() => {
    if (!snapshot) return [];
    return snapshot.notifications.filter((n) => (filter === 'unread' ? !n.is_read : true));
  }, [snapshot, filter]);

  const markOne = (id: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    }));
  };

  const markAll = () => {
    updateSnapshot((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, is_read: true })),
    }));
    notify('success', 'All notifications marked as read.');
  };

  if (!snapshot) return null;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notification Center"
        subtitle="Automated alerts for low stock, expiring batches, and supplier/customer balances"
        actions={
          <>
            <div className="flex items-center rounded-md border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`rounded px-3 py-1 font-medium ${filter === 'all' ? 'bg-[#0B1F3B] text-white' : 'text-slate-600'}`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`rounded px-3 py-1 font-medium ${filter === 'unread' ? 'bg-[#0B1F3B] text-white' : 'text-slate-600'}`}
              >
                Unread
              </button>
            </div>
            <button
              type="button"
              onClick={markAll}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All as Read
            </button>
          </>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="No notifications"
          description="You are caught up. Alerts appear automatically when stock runs low or batches approach expiry."
        />
      ) : (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {items.map((n) => (
            <div key={n.id} className={`flex items-start justify-between gap-4 p-4 ${n.is_read ? 'opacity-70' : 'bg-sky-50/20'}`}>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <StatusText
                    tone={n.severity === 'critical' ? 'danger' : n.severity === 'warning' ? 'warning' : 'info'}
                    label={n.notification_type.replace(/_/g, ' ')}
                  />
                  <span className="text-[11px] text-slate-400">· {formatKarachiDateTime(n.created_at)}</span>
                </div>
                <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                <p className="text-xs text-slate-600">{n.message}</p>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markOne(n.id)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
