import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Receipt,
  Pill,
  Tags,
  Boxes,
  Layers,
  ClockAlert,
  Truck,
  Building2,
  Users,
  RotateCcw,
  Wallet,
  BookOpen,
  Landmark,
  BarChart3,
  UserCog,
  Bell,
  ShieldAlert,
  DatabaseBackup,
  Settings,
  Search,
  Sparkles,
  User,
  ChevronDown,
  Menu,
  X,
  Activity,
  HardDrive,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { PageRoute } from '../types/pharmacy';
import { PWAInstallButton } from './PWAInstallButton';

interface NavItem {
  route: PageRoute;
  label: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { route: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { route: 'pos', label: 'Point of Sale', icon: <ShoppingCart className="h-4 w-4" /> },
  { route: 'sales', label: 'Sales', icon: <Receipt className="h-4 w-4" /> },
  { route: 'medicines', label: 'Medicines', icon: <Pill className="h-4 w-4" /> },
  { route: 'categories', label: 'Categories', icon: <Tags className="h-4 w-4" /> },
  { route: 'inventory', label: 'Inventory', icon: <Boxes className="h-4 w-4" /> },
  { route: 'batches', label: 'Batches', icon: <Layers className="h-4 w-4" /> },
  { route: 'expiry', label: 'Expiry Management', icon: <ClockAlert className="h-4 w-4" /> },
  { route: 'purchases', label: 'Purchases', icon: <Truck className="h-4 w-4" /> },
  { route: 'suppliers', label: 'Suppliers', icon: <Building2 className="h-4 w-4" /> },
  { route: 'customers', label: 'Customers', icon: <Users className="h-4 w-4" /> },
  { route: 'sales-returns', label: 'Sales Returns', icon: <RotateCcw className="h-4 w-4" /> },
  { route: 'expenses', label: 'Expenses', icon: <Wallet className="h-4 w-4" /> },
  { route: 'accounts', label: 'Accounts', icon: <Landmark className="h-4 w-4" /> },
  { route: 'cashbook', label: 'Cashbook', icon: <BookOpen className="h-4 w-4" /> },
  { route: 'reports', label: 'Reports', icon: <BarChart3 className="h-4 w-4" /> },
  { route: 'staff', label: 'Staff & Roles', icon: <UserCog className="h-4 w-4" /> },
  { route: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { route: 'activity-logs', label: 'Activity Logs', icon: <ShieldAlert className="h-4 w-4" /> },
  { route: 'backup', label: 'Snapshot Export', icon: <DatabaseBackup className="h-4 w-4" /> },
  { route: 'system-health', label: 'Diagnostics', icon: <Activity className="h-4 w-4" /> },
  { route: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, snapshot, route, navigate, resetDemoData, simulateLiveSale } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [demoPopoverOpen, setDemoPopoverOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');

  const unreadNotifications = useMemo(
    () => (snapshot?.notifications || []).filter((n) => !n.is_read).length,
    [snapshot]
  );

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q || !snapshot) return [];
    const results: Array<{ label: string; meta: string; route: PageRoute; id?: string }> = [];

    for (const m of snapshot.medicines) {
      if (
        m.medicine_name.toLowerCase().includes(q) ||
        m.generic_name.toLowerCase().includes(q) ||
        (m.barcode && m.barcode.toLowerCase().includes(q))
      ) {
        results.push({
          label: m.medicine_name,
          meta: `Medicine · ${m.generic_name}`,
          route: 'medicine-details',
          id: m.id,
        });
      }
      if (results.length >= 6) break;
    }

    for (const s of snapshot.sales) {
      if (s.invoice_number.toLowerCase().includes(q) || s.customer_name.toLowerCase().includes(q)) {
        results.push({
          label: s.invoice_number,
          meta: `Invoice · ${s.customer_name}`,
          route: 'invoice-details',
          id: s.id,
        });
      }
      if (results.length >= 9) break;
    }

    for (const c of snapshot.customers) {
      if (c.full_name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q))) {
        results.push({
          label: c.full_name,
          meta: `Customer · ${c.phone || 'No phone'}`,
          route: 'customer-details',
          id: c.id,
        });
      }
      if (results.length >= 12) break;
    }

    return results;
  }, [globalQuery, snapshot]);

  const isRouteActive = (itemRoute: PageRoute): boolean => {
    if (route === itemRoute) return true;
    if (itemRoute === 'medicines' && ['add-medicine', 'edit-medicine', 'medicine-details'].includes(route)) return true;
    if (itemRoute === 'sales' && route === 'invoice-details') return true;
    if (itemRoute === 'batches' && route === 'stock-adjustments') return true;
    if (itemRoute === 'purchases' && route === 'purchase-details') return true;
    if (itemRoute === 'suppliers' && route === 'supplier-details') return true;
    if (itemRoute === 'customers' && route === 'customer-details') return true;
    if (itemRoute === 'cashbook' && route === 'daily-closing') return true;
    return false;
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Deep Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#0B1F3B] text-slate-100 transition-transform lg:static lg:translate-x-0 no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sky-600 font-display text-base font-bold text-white">
              +
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold tracking-tight text-white">
                {snapshot?.settings.pharmacy_name || 'MEDICAL STORE'}
              </div>
              <div className="truncate text-[11px] text-slate-400">Pharmacy CRM Demo</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const active = isRouteActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => {
                  navigate(item.route);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.route === 'notifications' && unreadNotifications > 0 && (
                  <span className="ml-2 font-mono text-[11px] font-semibold text-sky-200 tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-2">
          <PWAInstallButton variant="sidebar" />
          <div className="px-2 text-[11px] text-slate-400">
            {snapshot?.settings.currency || 'PKR'} · {snapshot?.settings.timezone || 'Asia/Karachi'}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top Navigation */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6 no-print">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-sky-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-700 border border-sky-200 shrink-0">
              DEMO PROJECT · PORTFOLIO
            </span>

            {/* Global Search */}
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search medicines, barcodes, invoices, customers..."
                className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-10 z-50 rounded-md border border-slate-200 bg-white py-1 shadow-lg">
                  {searchResults.map((res, idx) => (
                    <button
                      key={`${res.route}-${res.id}-${idx}`}
                      type="button"
                      onClick={() => {
                        navigate(res.route, res.id ? { id: res.id } : {});
                        setGlobalQuery('');
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50"
                    >
                      <span className="font-medium text-slate-900 truncate">{res.label}</span>
                      <span className="ml-2 text-[11px] text-slate-500 shrink-0">{res.meta}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden xl:block">
              <PWAInstallButton variant="header" />
            </div>

            {/* Browser Storage & Demo Data Controls */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setDemoPopoverOpen((v) => !v)}
                className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <HardDrive className="h-3.5 w-3.5 text-sky-600" />
                <span className="hidden md:inline">Local Demo</span>
              </button>

              {demoPopoverOpen && (
                <div className="absolute right-0 top-10 z-50 w-72 rounded-lg border border-slate-200 bg-white p-3.5 shadow-lg text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Portfolio Demo Storage</span>
                    <span className="text-emerald-700 font-medium">Browser Only</span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
                    All POS orders, stock edits, and ledgers run locally in your browser without any backend server.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        simulateLiveSale();
                        setDemoPopoverOpen(false);
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-sky-600 py-1.5 font-medium text-white hover:bg-sky-700"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Simulate Sale
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setDemoPopoverOpen(false);
                      }}
                      className="rounded-md border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Notifications Button */}
            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label="Notifications"
              className="relative rounded-md border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </button>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded bg-[#0B1F3B] text-[11px] font-bold text-white">
                  {user?.full_name.slice(0, 1).toUpperCase() || 'M'}
                </div>
                <div className="hidden sm:block max-w-[130px]">
                  <div className="truncate text-xs font-semibold text-slate-900">{user?.full_name}</div>
                  <div className="truncate text-[10px] uppercase tracking-wider text-slate-500">Portfolio Demo</div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-11 z-50 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      navigate('profile');
                      setProfileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50"
                  >
                    <User className="h-3.5 w-3.5" />
                    Demo Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('daily-closing');
                      setProfileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-50"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Daily Cash Closing
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      resetDemoData();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-sky-700 hover:bg-sky-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Demo Dataset
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
};
