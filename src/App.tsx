import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { AppShell } from './components/AppShell';
import { ToastContainer } from './components/ui/CommonUI';
import { DashboardPage } from './pages/DashboardPage';
import { POSPage } from './pages/POSPage';
import { SalesHistoryPage, InvoiceDetailsPage } from './pages/SalesPages';
import {
  MedicineListPage,
  MedicineFormPage,
  MedicineDetailsPage,
  CategoriesPage,
} from './pages/MedicinesPages';
import {
  InventoryPage,
  BatchesPage,
  StockAdjustmentsPage,
  ExpiryManagementPage,
} from './pages/InventoryPages';
import { PurchasesPage, PurchaseDetailsPage } from './pages/PurchasesPages';
import { SuppliersPage, SupplierDetailsPage } from './pages/SuppliersPages';
import { CustomersPage, CustomerDetailsPage } from './pages/CustomersPages';
import { SalesReturnsPage } from './pages/SalesReturnsPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { AccountsPage, CashbookPage, DailyClosingPage } from './pages/AccountsPages';
import { ReportsPage } from './pages/ReportsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { StaffManagementPage, ActivityLogsPage } from './pages/StaffAndLogsPages';
import { BackupPage } from './pages/BackupPage';
import { SystemHealthPage } from './pages/SystemHealthPage';
import { SettingsPage, UserProfilePage } from './pages/SettingsAndProfilePages';
import { ErrorBoundary } from './components/ErrorBoundary';

const MainRouter: React.FC = () => {
  const { isBooting, route, routeParams, toasts, dismissToast } = useStore();

  if (isBooting) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-600">
        Initializing MEDICAL STORE Portfolio Demo...
      </div>
    );
  }

  const renderPage = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardPage />;
      case 'pos':
        return <POSPage />;
      case 'sales':
        return <SalesHistoryPage />;
      case 'invoice-details':
        return <InvoiceDetailsPage saleId={routeParams.id} />;
      case 'medicines':
        return <MedicineListPage />;
      case 'add-medicine':
        return <MedicineFormPage />;
      case 'edit-medicine':
        return <MedicineFormPage editId={routeParams.id} />;
      case 'medicine-details':
        return <MedicineDetailsPage medicineId={routeParams.id} />;
      case 'categories':
        return <CategoriesPage />;
      case 'batches':
        return <BatchesPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'stock-adjustments':
        return <StockAdjustmentsPage />;
      case 'expiry':
        return <ExpiryManagementPage />;
      case 'purchases':
        return <PurchasesPage />;
      case 'purchase-details':
        return <PurchaseDetailsPage purchaseId={routeParams.id} />;
      case 'suppliers':
        return <SuppliersPage />;
      case 'supplier-details':
        return <SupplierDetailsPage supplierId={routeParams.id} />;
      case 'customers':
        return <CustomersPage />;
      case 'customer-details':
        return <CustomerDetailsPage customerId={routeParams.id} />;
      case 'sales-returns':
        return <SalesReturnsPage initialSaleId={routeParams.id} />;
      case 'expenses':
        return <ExpensesPage />;
      case 'accounts':
        return <AccountsPage />;
      case 'cashbook':
        return <CashbookPage />;
      case 'daily-closing':
        return <DailyClosingPage />;
      case 'reports':
        return <ReportsPage />;
      case 'notifications':
        return <NotificationsPage />;
      case 'staff':
        return <StaffManagementPage />;
      case 'activity-logs':
        return <ActivityLogsPage />;
      case 'backup':
        return <BackupPage />;
      case 'system-health':
        return <SystemHealthPage />;
      case 'settings':
        return <SettingsPage initialTab={routeParams.tab} />;
      case 'profile':
        return <UserProfilePage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      <AppShell>{renderPage()}</AppShell>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <MainRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
