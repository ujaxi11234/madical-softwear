import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AppErrorLog,
  AuditLog,
  PageRoute,
  PaymentMethod,
  Sale,
  StaffProfile,
  SyncOperation,
  SystemHealthStatus,
  WorkspaceSnapshot,
} from '../types/pharmacy';
import { getKarachiTodayISO } from '../utils/formatters';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export interface NavigationParams {
  id?: string;
  tab?: string;
}

interface CheckoutPayload {
  operation_id?: string;
  customer_id: string | null;
  customer_name: string;
  items: Array<{
    medicine_id: string;
    batch_id: string;
    quantity: number;
    unit_price: number;
    discount_amount: number;
    manual_batch_override: boolean;
  }>;
  discount_amount: number;
  tax_amount: number;
  payments: Array<{ method: PaymentMethod; amount: number }>;
  prescription_ref?: string | null;
  notes?: string | null;
}

interface StoreContextValue {
  isBooting: boolean;
  hasOwner: boolean;
  ownerBootstrapPasscodeRequired: boolean;
  supabaseConfigured: boolean;
  user: StaffProfile | null;
  snapshot: WorkspaceSnapshot | null;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncAt: string | null;
  syncQueue: SyncOperation[];
  systemHealth: SystemHealthStatus | null;
  clientErrors: AppErrorLog[];
  lastDbError: string | null;
  lastConnectionAt: string | null;
  route: PageRoute;
  routeParams: NavigationParams;
  toasts: ToastMessage[];
  navigate: (route: PageRoute, params?: NavigationParams) => void;
  notify: (type: ToastMessage['type'], message: string) => void;
  dismissToast: (id: string) => void;
  updateSnapshot: (updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => void;
  setSnapshotDirect: (next: WorkspaceSnapshot) => void;
  appendAudit: (action: string, entityType: string, entityId: string | null, details?: Record<string, unknown>) => void;
  resetDemoData: () => void;
  simulateLiveSale: () => void;
  refreshAuthStatus: () => Promise<void>;
  refreshSystemHealth: () => Promise<SystemHealthStatus | null>;
  provisionOwner: (data: unknown) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  hasPermission: (key: string) => boolean;
  submitCheckout: (payload: CheckoutPayload) => Promise<{ sale: Sale; offlineProvisional: boolean }>;
  syncNow: () => Promise<void>;
  discardSyncOp: (operationId: string) => Promise<void>;
  updateUserProfile: (fullName: string, phone: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const STORAGE_KEY = 'medical_store_portfolio_snapshot_v2';

function daysOffsetISO(deltaDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString();
}

function monthsOffsetDate(deltaMonths: number, day = 15): string {
  const d = new Date();
  d.setMonth(d.getMonth() + deltaMonths);
  d.setDate(day);
  return d.toISOString();
}

function createInitialSnapshot(): WorkspaceSnapshot {
  const nowISO = new Date().toISOString();
  const todayDate = getKarachiTodayISO();

  const expSoon1 = daysOffsetISO(22).slice(0, 10);
  const expSoon2 = daysOffsetISO(52).slice(0, 10);
  const expHealthy1 = daysOffsetISO(280).slice(0, 10);
  const expHealthy2 = daysOffsetISO(420).slice(0, 10);
  const expHealthy3 = daysOffsetISO(540).slice(0, 10);

  const medicines = [
    {
      id: 'med-1',
      medicine_name: 'Panadol 500mg Tablet',
      generic_name: 'Paracetamol',
      brand_name: 'Panadol',
      manufacturer: 'GSK Pakistan',
      category_id: 'cat-1',
      category_name: 'Tablets & Capsules',
      strength: '500mg',
      dosage_form: 'Tablet',
      barcode: '8964000123011',
      description: 'Effective fever and mild to moderate pain reliever.',
      prescription_required: false,
      minimum_stock_level: 80,
      is_active: true,
      is_archived: false,
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'med-2',
      medicine_name: 'Augmentin 625mg Tablet',
      generic_name: 'Amoxicillin + Clavulanate Potassium',
      brand_name: 'Augmentin',
      manufacturer: 'GSK Pakistan',
      category_id: 'cat-1',
      category_name: 'Tablets & Capsules',
      strength: '625mg',
      dosage_form: 'Tablet',
      barcode: '8964000123028',
      description: 'Broad-spectrum antibiotic for bacterial infections.',
      prescription_required: true,
      minimum_stock_level: 40,
      is_active: true,
      is_archived: false,
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'med-3',
      medicine_name: 'Brufen 400mg Tablet',
      generic_name: 'Ibuprofen',
      brand_name: 'Brufen',
      manufacturer: 'Abbott Laboratories',
      category_id: 'cat-1',
      category_name: 'Tablets & Capsules',
      strength: '400mg',
      dosage_form: 'Tablet',
      barcode: '8964000123035',
      description: 'Non-steroidal anti-inflammatory drug (NSAID) for pain and inflammation.',
      prescription_required: false,
      minimum_stock_level: 50,
      is_active: true,
      is_archived: false,
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'med-4',
      medicine_name: 'Risek 40mg Capsule',
      generic_name: 'Omeprazole',
      brand_name: 'Risek',
      manufacturer: 'Getz Pharma',
      category_id: 'cat-1',
      category_name: 'Tablets & Capsules',
      strength: '40mg',
      dosage_form: 'Capsule',
      barcode: '8964000123042',
      description: 'Proton pump inhibitor for acidity, GERD, and ulcers.',
      prescription_required: false,
      minimum_stock_level: 45,
      is_active: true,
      is_archived: false,
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'med-5',
      medicine_name: 'Glucophage 500mg Tablet',
      generic_name: 'Metformin Hydrochloride',
      brand_name: 'Glucophage',
      manufacturer: 'Merck Pakistan',
      category_id: 'cat-1',
      category_name: 'Tablets & Capsules',
      strength: '500mg',
      dosage_form: 'Tablet',
      barcode: '8964000123059',
      description: 'First-line medication for type 2 diabetes management.',
      prescription_required: true,
      minimum_stock_level: 60,
      is_active: true,
      is_archived: false,
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'med-6',
      medicine_name: 'Disprin 300mg Tablet',
      generic_name: 'Aspirin',
      brand_name: 'Disprin',
      manufacturer: 'Reckitt Benckiser',
      category_id: 'cat-1',
      category_name: 'Tablets & Capsules',
      strength: '300mg',
      dosage_form: 'Tablet',
      barcode: '8964000123066',
      description: 'Analgesic and anti-platelet dispersible tablets.',
      prescription_required: false,
      minimum_stock_level: 75,
      is_active: true,
      is_archived: false,
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'med-7',
      medicine_name: 'Panadol Syrup 120ml',
      generic_name: 'Paracetamol',
      brand_name: 'Panadol',
      manufacturer: 'GSK Pakistan',
      category_id: 'cat-2',
      category_name: 'Syrups & Suspensions',
      strength: '120ml',
      dosage_form: 'Syrup',
      barcode: '8964000123073',
      description: 'Paediatric fever and pain relief syrup.',
      prescription_required: false,
      minimum_stock_level: 30,
      is_active: true,
      is_archived: false,
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'med-8',
      medicine_name: 'Entamizole Tablet',
      generic_name: 'Diloxanide Furoate + Metronidazole',
      brand_name: 'Entamizole',
      manufacturer: 'Searle Pakistan',
      category_id: 'cat-1',
      category_name: 'Tablets & Capsules',
      strength: '500mg',
      dosage_form: 'Tablet',
      barcode: '8964000123097',
      description: 'Antiamoebic and anti-infective agent for gastrointestinal infections.',
      prescription_required: true,
      minimum_stock_level: 35,
      is_active: true,
      is_archived: false,
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'med-9',
      medicine_name: 'Cefspan 400mg Capsule',
      generic_name: 'Cefixime',
      brand_name: 'Cefspan',
      manufacturer: 'Barrett Hodgson',
      category_id: 'cat-1',
      category_name: 'Tablets & Capsules',
      strength: '400mg',
      dosage_form: 'Capsule',
      barcode: '8964000123110',
      description: 'Third-generation oral cephalosporin antibiotic.',
      prescription_required: true,
      minimum_stock_level: 40,
      is_active: true,
      is_archived: false,
      created_at: nowISO,
      updated_at: nowISO,
    },
  ];

  const batches = [
    {
      id: 'batch-1',
      medicine_id: 'med-1',
      supplier_id: 'sup-1',
      purchase_id: 'pur-1',
      batch_number: 'PN-8821',
      purchase_date: daysOffsetISO(-60).slice(0, 10),
      expiry_date: expHealthy2,
      received_quantity: 500,
      remaining_quantity: 420,
      purchase_price: 2.5,
      selling_price: 3.5,
      status: 'active' as const,
      location_rack: 'Rack A-1',
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'batch-2',
      medicine_id: 'med-2',
      supplier_id: 'sup-1',
      purchase_id: 'pur-1',
      batch_number: 'AG-4029',
      purchase_date: daysOffsetISO(-45).slice(0, 10),
      expiry_date: expHealthy1,
      received_quantity: 200,
      remaining_quantity: 165,
      purchase_price: 85.0,
      selling_price: 115.0,
      status: 'active' as const,
      location_rack: 'Rack A-2',
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'batch-3',
      medicine_id: 'med-3',
      supplier_id: 'sup-2',
      purchase_id: 'pur-2',
      batch_number: 'BR-9912',
      purchase_date: daysOffsetISO(-40).slice(0, 10),
      expiry_date: expHealthy2,
      received_quantity: 300,
      remaining_quantity: 260,
      purchase_price: 4.5,
      selling_price: 6.5,
      status: 'active' as const,
      location_rack: 'Rack B-1',
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'batch-4',
      medicine_id: 'med-4',
      supplier_id: 'sup-3',
      purchase_id: 'pur-3',
      batch_number: 'RS-3341',
      purchase_date: daysOffsetISO(-30).slice(0, 10),
      expiry_date: expHealthy1,
      received_quantity: 250,
      remaining_quantity: 190,
      purchase_price: 18.0,
      selling_price: 26.0,
      status: 'active' as const,
      location_rack: 'Rack B-2',
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'batch-5',
      medicine_id: 'med-5',
      supplier_id: 'sup-4',
      purchase_id: 'pur-4',
      batch_number: 'GL-7720',
      purchase_date: daysOffsetISO(-25).slice(0, 10),
      expiry_date: expHealthy3,
      received_quantity: 400,
      remaining_quantity: 340,
      purchase_price: 6.0,
      selling_price: 9.0,
      status: 'active' as const,
      location_rack: 'Rack C-1',
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'batch-6',
      medicine_id: 'med-6',
      supplier_id: 'sup-1',
      purchase_id: 'pur-5',
      batch_number: 'DS-1092',
      purchase_date: daysOffsetISO(-20).slice(0, 10),
      expiry_date: expHealthy2,
      received_quantity: 500,
      remaining_quantity: 440,
      purchase_price: 1.5,
      selling_price: 2.25,
      status: 'active' as const,
      location_rack: 'Rack C-2',
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'batch-7',
      medicine_id: 'med-7',
      supplier_id: 'sup-1',
      purchase_id: 'pur-5',
      batch_number: 'PNS-5510',
      purchase_date: daysOffsetISO(-90).slice(0, 10),
      expiry_date: expSoon1,
      received_quantity: 100,
      remaining_quantity: 22,
      purchase_price: 75.0,
      selling_price: 105.0,
      status: 'active' as const,
      location_rack: 'Rack D-1',
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'batch-8',
      medicine_id: 'med-8',
      supplier_id: 'sup-4',
      purchase_id: 'pur-6',
      batch_number: 'ENT-6021',
      purchase_date: daysOffsetISO(-55).slice(0, 10),
      expiry_date: expSoon2,
      received_quantity: 200,
      remaining_quantity: 145,
      purchase_price: 5.0,
      selling_price: 7.5,
      status: 'active' as const,
      location_rack: 'Rack D-2',
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: 'batch-9',
      medicine_id: 'med-9',
      supplier_id: 'sup-3',
      purchase_id: 'pur-3',
      batch_number: 'CFS-1190',
      purchase_date: daysOffsetISO(-15).slice(0, 10),
      expiry_date: expHealthy1,
      received_quantity: 120,
      remaining_quantity: 28,
      purchase_price: 92.0,
      selling_price: 125.0,
      status: 'active' as const,
      location_rack: 'Rack E-1',
      created_at: nowISO,
      updated_at: nowISO,
    },
  ];

  // Rich 7-day + 6-month sales history for expressive dashboard graphs
  const sales: Sale[] = [
    {
      id: 'sale-today-1',
      invoice_number: 'INV-2026-0108',
      operation_id: 'op-sale-108',
      sale_date: daysOffsetISO(0),
      customer_id: 'cust-2',
      customer_name: 'Dr. Tariq Mahmood',
      subtotal: 4250,
      discount_amount: 150,
      tax_amount: 0,
      total_amount: 4100,
      paid_amount: 4100,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: 'RX-9821',
      notes: 'Clinic bulk order',
      items: [
        { id: 'si-108-1', sale_id: 'sale-today-1', medicine_id: 'med-2', batch_id: 'batch-2', medicine_name: 'Augmentin 625mg Tablet', batch_number: 'AG-4029', expiry_date: expHealthy1, quantity: 20, unit_cost: 85, unit_price: 115, discount_amount: 0, line_total: 2300, manual_batch_override: false },
        { id: 'si-108-2', sale_id: 'sale-today-1', medicine_id: 'med-4', batch_id: 'batch-4', medicine_name: 'Risek 40mg Capsule', batch_number: 'RS-3341', expiry_date: expHealthy1, quantity: 50, unit_cost: 18, unit_price: 26, discount_amount: 0, line_total: 1300, manual_batch_override: false },
        { id: 'si-108-3', sale_id: 'sale-today-1', medicine_id: 'med-3', batch_id: 'batch-3', medicine_name: 'Brufen 400mg Tablet', batch_number: 'BR-9912', expiry_date: expHealthy2, quantity: 100, unit_cost: 4.5, unit_price: 6.5, discount_amount: 0, line_total: 650, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'card', amount: 4100 }],
      created_by: 'usr-admin-1',
      created_by_name: 'Muhammad Ali',
      created_at: daysOffsetISO(0),
    },
    {
      id: 'sale-today-2',
      invoice_number: 'INV-2026-0107',
      operation_id: 'op-sale-107',
      sale_date: daysOffsetISO(0),
      customer_id: 'cust-1',
      customer_name: 'Walk-in Customer',
      subtotal: 1935,
      discount_amount: 0,
      tax_amount: 0,
      total_amount: 1935,
      paid_amount: 2000,
      outstanding_balance: 0,
      change_amount: 65,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: 'Cash counter sale',
      items: [
        { id: 'si-107-1', sale_id: 'sale-today-2', medicine_id: 'med-1', batch_id: 'batch-1', medicine_name: 'Panadol 500mg Tablet', batch_number: 'PN-8821', expiry_date: expHealthy2, quantity: 60, unit_cost: 2.5, unit_price: 3.5, discount_amount: 0, line_total: 210, manual_batch_override: false },
        { id: 'si-107-2', sale_id: 'sale-today-2', medicine_id: 'med-9', batch_id: 'batch-9', medicine_name: 'Cefspan 400mg Capsule', batch_number: 'CFS-1190', expiry_date: expHealthy1, quantity: 10, unit_cost: 92, unit_price: 125, discount_amount: 0, line_total: 1250, manual_batch_override: false },
        { id: 'si-107-3', sale_id: 'sale-today-2', medicine_id: 'med-7', batch_id: 'batch-7', medicine_name: 'Panadol Syrup 120ml', batch_number: 'PNS-5510', expiry_date: expSoon1, quantity: 4, unit_cost: 75, unit_price: 105, discount_amount: 0, line_total: 420, manual_batch_override: false },
        { id: 'si-107-4', sale_id: 'sale-today-2', medicine_id: 'med-6', batch_id: 'batch-6', medicine_name: 'Disprin 300mg Tablet', batch_number: 'DS-1092', expiry_date: expHealthy2, quantity: 24, unit_cost: 1.5, unit_price: 2.25, discount_amount: 0, line_total: 54, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'cash', amount: 1935 }],
      created_by: 'usr-cash-1',
      created_by_name: 'Bilal Ahmed',
      created_at: daysOffsetISO(0),
    },
    {
      id: 'sale-d1',
      invoice_number: 'INV-2026-0106',
      operation_id: 'op-sale-106',
      sale_date: daysOffsetISO(-1),
      customer_id: 'cust-3',
      customer_name: 'Muhammad Usman',
      subtotal: 5240,
      discount_amount: 140,
      tax_amount: 0,
      total_amount: 5100,
      paid_amount: 3650,
      outstanding_balance: 1450,
      change_amount: 0,
      payment_status: 'partial',
      is_provisional_offline: false,
      prescription_ref: 'RX-9810',
      notes: 'Monthly diabetic & gastric refill',
      items: [
        { id: 'si-106-1', sale_id: 'sale-d1', medicine_id: 'med-5', batch_id: 'batch-5', medicine_name: 'Glucophage 500mg Tablet', batch_number: 'GL-7720', expiry_date: expHealthy3, quantity: 120, unit_cost: 6, unit_price: 9, discount_amount: 0, line_total: 1080, manual_batch_override: false },
        { id: 'si-106-2', sale_id: 'sale-d1', medicine_id: 'med-4', batch_id: 'batch-4', medicine_name: 'Risek 40mg Capsule', batch_number: 'RS-3341', expiry_date: expHealthy1, quantity: 160, unit_cost: 18, unit_price: 26, discount_amount: 0, line_total: 4160, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'mobile_wallet', amount: 3650 }],
      created_by: 'usr-admin-1',
      created_by_name: 'Muhammad Ali',
      created_at: daysOffsetISO(-1),
    },
    {
      id: 'sale-d2',
      invoice_number: 'INV-2026-0105',
      operation_id: 'op-sale-105',
      sale_date: daysOffsetISO(-2),
      customer_id: 'cust-1',
      customer_name: 'Walk-in Customer',
      subtotal: 6850,
      discount_amount: 0,
      tax_amount: 0,
      total_amount: 6850,
      paid_amount: 6850,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: null,
      items: [
        { id: 'si-105-1', sale_id: 'sale-d2', medicine_id: 'med-2', batch_id: 'batch-2', medicine_name: 'Augmentin 625mg Tablet', batch_number: 'AG-4029', expiry_date: expHealthy1, quantity: 30, unit_cost: 85, unit_price: 115, discount_amount: 0, line_total: 3450, manual_batch_override: false },
        { id: 'si-105-2', sale_id: 'sale-d2', medicine_id: 'med-9', batch_id: 'batch-9', medicine_name: 'Cefspan 400mg Capsule', batch_number: 'CFS-1190', expiry_date: expHealthy1, quantity: 20, unit_cost: 92, unit_price: 125, discount_amount: 0, line_total: 2500, manual_batch_override: false },
        { id: 'si-105-3', sale_id: 'sale-d2', medicine_id: 'med-5', batch_id: 'batch-5', medicine_name: 'Glucophage 500mg Tablet', batch_number: 'GL-7720', expiry_date: expHealthy3, quantity: 100, unit_cost: 6, unit_price: 9, discount_amount: 0, line_total: 900, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'cash', amount: 6850 }],
      created_by: 'usr-cash-1',
      created_by_name: 'Bilal Ahmed',
      created_at: daysOffsetISO(-2),
    },
    {
      id: 'sale-d3',
      invoice_number: 'INV-2026-0104',
      operation_id: 'op-sale-104',
      sale_date: daysOffsetISO(-3),
      customer_id: 'cust-2',
      customer_name: 'Dr. Tariq Mahmood',
      subtotal: 3920,
      discount_amount: 120,
      tax_amount: 0,
      total_amount: 3800,
      paid_amount: 3800,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: 'RX-9799',
      notes: null,
      items: [
        { id: 'si-104-1', sale_id: 'sale-d3', medicine_id: 'med-7', batch_id: 'batch-7', medicine_name: 'Panadol Syrup 120ml', batch_number: 'PNS-5510', expiry_date: expSoon1, quantity: 16, unit_cost: 75, unit_price: 105, discount_amount: 0, line_total: 1680, manual_batch_override: false },
        { id: 'si-104-2', sale_id: 'sale-d3', medicine_id: 'med-1', batch_id: 'batch-1', medicine_name: 'Panadol 500mg Tablet', batch_number: 'PN-8821', expiry_date: expHealthy2, quantity: 640, unit_cost: 2.5, unit_price: 3.5, discount_amount: 0, line_total: 2240, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'bank_transfer', amount: 3800 }],
      created_by: 'usr-admin-1',
      created_by_name: 'Muhammad Ali',
      created_at: daysOffsetISO(-3),
    },
    {
      id: 'sale-d4',
      invoice_number: 'INV-2026-0103',
      operation_id: 'op-sale-103',
      sale_date: daysOffsetISO(-4),
      customer_id: 'cust-1',
      customer_name: 'Walk-in Customer',
      subtotal: 4600,
      discount_amount: 0,
      tax_amount: 0,
      total_amount: 4600,
      paid_amount: 4600,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: null,
      items: [
        { id: 'si-103-1', sale_id: 'sale-d4', medicine_id: 'med-2', batch_id: 'batch-2', medicine_name: 'Augmentin 625mg Tablet', batch_number: 'AG-4029', expiry_date: expHealthy1, quantity: 40, unit_cost: 85, unit_price: 115, discount_amount: 0, line_total: 4600, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'cash', amount: 4600 }],
      created_by: 'usr-pharm-1',
      created_by_name: 'Dr. Ahmed Khan',
      created_at: daysOffsetISO(-4),
    },
    {
      id: 'sale-d5',
      invoice_number: 'INV-2026-0102',
      operation_id: 'op-sale-102',
      sale_date: daysOffsetISO(-5),
      customer_id: 'cust-1',
      customer_name: 'Walk-in Customer',
      subtotal: 2950,
      discount_amount: 0,
      tax_amount: 0,
      total_amount: 2950,
      paid_amount: 2950,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: null,
      items: [
        { id: 'si-102-1', sale_id: 'sale-d5', medicine_id: 'med-4', batch_id: 'batch-4', medicine_name: 'Risek 40mg Capsule', batch_number: 'RS-3341', expiry_date: expHealthy1, quantity: 75, unit_cost: 18, unit_price: 26, discount_amount: 0, line_total: 1950, manual_batch_override: false },
        { id: 'si-102-2', sale_id: 'sale-d5', medicine_id: 'med-8', batch_id: 'batch-8', medicine_name: 'Entamizole Tablet', batch_number: 'ENT-6021', expiry_date: expSoon2, quantity: 100, unit_cost: 5, unit_price: 10, discount_amount: 0, line_total: 1000, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'cash', amount: 2950 }],
      created_by: 'usr-cash-1',
      created_by_name: 'Bilal Ahmed',
      created_at: daysOffsetISO(-5),
    },
    {
      id: 'sale-d6',
      invoice_number: 'INV-2026-0101',
      operation_id: 'op-sale-101',
      sale_date: daysOffsetISO(-6),
      customer_id: 'cust-2',
      customer_name: 'Dr. Tariq Mahmood',
      subtotal: 5600,
      discount_amount: 200,
      tax_amount: 0,
      total_amount: 5400,
      paid_amount: 5400,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: null,
      items: [
        { id: 'si-101-1', sale_id: 'sale-d6', medicine_id: 'med-9', batch_id: 'batch-9', medicine_name: 'Cefspan 400mg Capsule', batch_number: 'CFS-1190', expiry_date: expHealthy1, quantity: 32, unit_cost: 92, unit_price: 125, discount_amount: 0, line_total: 4000, manual_batch_override: false },
        { id: 'si-101-2', sale_id: 'sale-d6', medicine_id: 'med-3', batch_id: 'batch-3', medicine_name: 'Brufen 400mg Tablet', batch_number: 'BR-9912', expiry_date: expHealthy2, quantity: 200, unit_cost: 4.5, unit_price: 8, discount_amount: 0, line_total: 1600, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'card', amount: 5400 }],
      created_by: 'usr-admin-1',
      created_by_name: 'Muhammad Ali',
      created_at: daysOffsetISO(-6),
    },
    // Prior months for 6-month visual trends
    {
      id: 'sale-m1',
      invoice_number: 'INV-2026-0088',
      operation_id: 'op-sale-088',
      sale_date: monthsOffsetDate(-1, 14),
      customer_id: 'cust-2',
      customer_name: 'Dr. Tariq Mahmood',
      subtotal: 31200,
      discount_amount: 800,
      tax_amount: 0,
      total_amount: 30400,
      paid_amount: 30400,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: 'Monthly clinic supply',
      items: [
        { id: 'si-m1', sale_id: 'sale-m1', medicine_id: 'med-2', batch_id: 'batch-2', medicine_name: 'Augmentin 625mg Tablet', batch_number: 'AG-4029', expiry_date: expHealthy1, quantity: 240, unit_cost: 85, unit_price: 130, discount_amount: 0, line_total: 31200, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'bank_transfer', amount: 30400 }],
      created_by: 'usr-admin-1',
      created_by_name: 'Muhammad Ali',
      created_at: monthsOffsetDate(-1, 14),
    },
    {
      id: 'sale-m2',
      invoice_number: 'INV-2026-0071',
      operation_id: 'op-sale-071',
      sale_date: monthsOffsetDate(-2, 18),
      customer_id: 'cust-1',
      customer_name: 'Walk-in Customer',
      subtotal: 26500,
      discount_amount: 500,
      tax_amount: 0,
      total_amount: 26000,
      paid_amount: 26000,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: 'Counter summary batch',
      items: [
        { id: 'si-m2', sale_id: 'sale-m2', medicine_id: 'med-4', batch_id: 'batch-4', medicine_name: 'Risek 40mg Capsule', batch_number: 'RS-3341', expiry_date: expHealthy1, quantity: 900, unit_cost: 18, unit_price: 29, discount_amount: 0, line_total: 26100, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'cash', amount: 26000 }],
      created_by: 'usr-admin-1',
      created_by_name: 'Muhammad Ali',
      created_at: monthsOffsetDate(-2, 18),
    },
    {
      id: 'sale-m3',
      invoice_number: 'INV-2026-0054',
      operation_id: 'op-sale-054',
      sale_date: monthsOffsetDate(-3, 12),
      customer_id: 'cust-2',
      customer_name: 'Dr. Tariq Mahmood',
      subtotal: 23400,
      discount_amount: 400,
      tax_amount: 0,
      total_amount: 23000,
      paid_amount: 23000,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: null,
      items: [
        { id: 'si-m3', sale_id: 'sale-m3', medicine_id: 'med-5', batch_id: 'batch-5', medicine_name: 'Glucophage 500mg Tablet', batch_number: 'GL-7720', expiry_date: expHealthy3, quantity: 2600, unit_cost: 6, unit_price: 9, discount_amount: 0, line_total: 23400, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'card', amount: 23000 }],
      created_by: 'usr-admin-1',
      created_by_name: 'Muhammad Ali',
      created_at: monthsOffsetDate(-3, 12),
    },
    {
      id: 'sale-m4',
      invoice_number: 'INV-2026-0032',
      operation_id: 'op-sale-032',
      sale_date: monthsOffsetDate(-4, 20),
      customer_id: 'cust-1',
      customer_name: 'Walk-in Customer',
      subtotal: 19800,
      discount_amount: 300,
      tax_amount: 0,
      total_amount: 19500,
      paid_amount: 19500,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: null,
      items: [
        { id: 'si-m4', sale_id: 'sale-m4', medicine_id: 'med-1', batch_id: 'batch-1', medicine_name: 'Panadol 500mg Tablet', batch_number: 'PN-8821', expiry_date: expHealthy2, quantity: 5500, unit_cost: 2.4, unit_price: 3.6, discount_amount: 0, line_total: 19800, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'cash', amount: 19500 }],
      created_by: 'usr-admin-1',
      created_by_name: 'Muhammad Ali',
      created_at: monthsOffsetDate(-4, 20),
    },
    {
      id: 'sale-m5',
      invoice_number: 'INV-2026-0015',
      operation_id: 'op-sale-015',
      sale_date: monthsOffsetDate(-5, 10),
      customer_id: 'cust-1',
      customer_name: 'Walk-in Customer',
      subtotal: 17500,
      discount_amount: 0,
      tax_amount: 0,
      total_amount: 17500,
      paid_amount: 17500,
      outstanding_balance: 0,
      change_amount: 0,
      payment_status: 'paid',
      is_provisional_offline: false,
      prescription_ref: null,
      notes: null,
      items: [
        { id: 'si-m5', sale_id: 'sale-m5', medicine_id: 'med-3', batch_id: 'batch-3', medicine_name: 'Brufen 400mg Tablet', batch_number: 'BR-9912', expiry_date: expHealthy2, quantity: 2500, unit_cost: 4.5, unit_price: 7, discount_amount: 0, line_total: 17500, manual_batch_override: false },
      ],
      payment_splits: [{ method: 'cash', amount: 17500 }],
      created_by: 'usr-admin-1',
      created_by_name: 'Muhammad Ali',
      created_at: monthsOffsetDate(-5, 10),
    },
  ];

  const purchases = [
    {
      id: 'pur-1',
      purchase_number: 'PO-2026-0012',
      supplier_id: 'sup-1',
      supplier_name: 'GSK Pakistan',
      supplier_invoice_number: 'GSK-INV-9921',
      purchase_date: todayDate,
      status: 'received' as const,
      subtotal: 18250,
      discount_amount: 0,
      tax_amount: 0,
      total_amount: 18250,
      paid_amount: 10000,
      outstanding_balance: 8250,
      notes: 'Stock replenishment for Panadol and Augmentin.',
      items: [
        { id: 'pi-1', purchase_id: 'pur-1', medicine_id: 'med-1', medicine_name: 'Panadol 500mg Tablet', batch_number: 'PN-8821', expiry_date: expHealthy2, quantity: 500, purchase_price: 2.5, selling_price: 3.5, discount_amount: 0, tax_amount: 0, line_total: 1250 },
        { id: 'pi-2', purchase_id: 'pur-1', medicine_id: 'med-2', medicine_name: 'Augmentin 625mg Tablet', batch_number: 'AG-4029', expiry_date: expHealthy1, quantity: 200, purchase_price: 85.0, selling_price: 115.0, discount_amount: 0, tax_amount: 0, line_total: 17000 },
      ],
      created_by: 'usr-admin-1',
      received_by: 'usr-admin-1',
      received_at: nowISO,
      created_at: nowISO,
    },
    {
      id: 'pur-2',
      purchase_number: 'PO-2026-0011',
      supplier_id: 'sup-3',
      supplier_name: 'Getz Pharma',
      supplier_invoice_number: 'GTZ-88412',
      purchase_date: monthsOffsetDate(-1, 8).slice(0, 10),
      status: 'received' as const,
      subtotal: 15540,
      discount_amount: 0,
      tax_amount: 0,
      total_amount: 15540,
      paid_amount: 11040,
      outstanding_balance: 4500,
      notes: 'Risek & Cefspan distributor supply',
      items: [
        { id: 'pi-3', purchase_id: 'pur-2', medicine_id: 'med-4', medicine_name: 'Risek 40mg Capsule', batch_number: 'RS-3341', expiry_date: expHealthy1, quantity: 250, purchase_price: 18.0, selling_price: 26.0, discount_amount: 0, tax_amount: 0, line_total: 4500 },
        { id: 'pi-4', purchase_id: 'pur-2', medicine_id: 'med-9', medicine_name: 'Cefspan 400mg Capsule', batch_number: 'CFS-1190', expiry_date: expHealthy1, quantity: 120, purchase_price: 92.0, selling_price: 125.0, discount_amount: 0, tax_amount: 0, line_total: 11040 },
      ],
      created_by: 'usr-admin-1',
      received_by: 'usr-admin-1',
      received_at: monthsOffsetDate(-1, 8),
      created_at: monthsOffsetDate(-1, 8),
    },
    {
      id: 'pur-3',
      purchase_number: 'PO-2026-0009',
      supplier_id: 'sup-2',
      supplier_name: 'Abbott Laboratories',
      supplier_invoice_number: 'ABT-50291',
      purchase_date: monthsOffsetDate(-2, 10).slice(0, 10),
      status: 'received' as const,
      subtotal: 14200,
      discount_amount: 0,
      tax_amount: 0,
      total_amount: 14200,
      paid_amount: 14200,
      outstanding_balance: 0,
      notes: 'Settled distributor invoice',
      items: [],
      created_by: 'usr-admin-1',
      received_by: 'usr-admin-1',
      received_at: monthsOffsetDate(-2, 10),
      created_at: monthsOffsetDate(-2, 10),
    },
  ];

  return {
    settings: {
      id: 1,
      pharmacy_name: 'AL-SHIFA MEDICAL STORE',
      tagline: 'Executive Pharmacy Management & POS Suite',
      license_number: 'PK-KAR-MED-2026-8910',
      ntn_number: '3492810-7',
      phone: '+92 21 34567890',
      email: 'support@alshifamedical.pk',
      address: 'Main Tariq Road, Block 2, PECHS',
      city: 'Karachi',
      logo_url: '',
      currency: 'PKR',
      currency_symbol: 'Rs.',
      timezone: 'Asia/Karachi',
      language: 'en',
      default_tax_percent: 0,
      max_cashier_discount_percent: 15,
      invoice_prefix: 'INV',
      receipt_footer: 'Thank you for shopping at Al-Shifa Medical Store! Get well soon.',
      default_printer_format: '80mm',
      expiry_alert_days_1: 90,
      expiry_alert_days_2: 60,
      expiry_alert_days_3: 30,
      auto_backup_enabled: true,
      auto_backup_interval_hours: 12,
      sync_interval_seconds: 30,
      updated_at: nowISO,
    },
    categories: [
      { id: 'cat-1', name: 'Tablets & Capsules', description: 'Oral solid dosage medications', is_default: true, is_active: true, created_at: nowISO },
      { id: 'cat-2', name: 'Syrups & Suspensions', description: 'Liquid oral medications', is_default: false, is_active: true, created_at: nowISO },
      { id: 'cat-3', name: 'Injections & Infusions', description: 'Sterile parenteral medications', is_default: false, is_active: true, created_at: nowISO },
      { id: 'cat-4', name: 'Ointments & Creams', description: 'Topical dermatological preparations', is_default: false, is_active: true, created_at: nowISO },
      { id: 'cat-5', name: 'Surgical & First Aid', description: 'Bandages, syringes and supplies', is_default: false, is_active: true, created_at: nowISO },
    ],
    expenseCategories: [
      { id: 'exp-cat-1', name: 'Rent & Property', is_default: true },
      { id: 'exp-cat-2', name: 'Utilities (Electricity & Water)', is_default: true },
      { id: 'exp-cat-3', name: 'Staff Salaries', is_default: true },
      { id: 'exp-cat-4', name: 'Store Maintenance & Supplies', is_default: false },
      { id: 'exp-cat-5', name: 'Miscellaneous', is_default: false },
    ],
    permissions: [
      { role: 'owner', permission_key: 'pos.checkout', allowed: true, description: 'Process POS billing & invoices' },
      { role: 'pharmacist', permission_key: 'pos.checkout', allowed: true, description: 'Process POS billing & invoices' },
      { role: 'cashier', permission_key: 'pos.checkout', allowed: true, description: 'Process POS billing & invoices' },
      { role: 'owner', permission_key: 'medicines.manage', allowed: true, description: 'Add & edit medicines catalog' },
      { role: 'pharmacist', permission_key: 'medicines.manage', allowed: true, description: 'Add & edit medicines catalog' },
      { role: 'cashier', permission_key: 'medicines.manage', allowed: false, description: 'Add & edit medicines catalog' },
      { role: 'owner', permission_key: 'batches.adjust', allowed: true, description: 'Adjust batch stock & expiry write-offs' },
      { role: 'pharmacist', permission_key: 'batches.adjust', allowed: true, description: 'Adjust batch stock & expiry write-offs' },
      { role: 'cashier', permission_key: 'batches.adjust', allowed: false, description: 'Adjust batch stock & expiry write-offs' },
      { role: 'owner', permission_key: 'purchases.manage', allowed: true, description: 'Create & receive supplier purchases' },
      { role: 'pharmacist', permission_key: 'purchases.manage', allowed: true, description: 'Create & receive supplier purchases' },
      { role: 'cashier', permission_key: 'purchases.manage', allowed: false, description: 'Create & receive supplier purchases' },
      { role: 'owner', permission_key: 'reports.view', allowed: true, description: 'View profit & analytics reports' },
      { role: 'pharmacist', permission_key: 'reports.view', allowed: true, description: 'View profit & analytics reports' },
      { role: 'cashier', permission_key: 'reports.view', allowed: false, description: 'View profit & analytics reports' },
    ],
    medicines,
    batches,
    suppliers: [
      { id: 'sup-1', supplier_name: 'GSK Pakistan', company_name: 'GlaxoSmithKline Pakistan Ltd.', contact_person: 'Mr. Rashid Minhas', phone: '+92 21 111 475 253', email: 'orders@gsk.pk', address: 'F-268, S.I.T.E., Karachi', tax_number: '1234567-8', opening_balance: 0, current_balance: 8250, is_active: true, created_at: nowISO },
      { id: 'sup-2', supplier_name: 'Abbott Laboratories', company_name: 'Abbott Laboratories Pakistan Ltd.', contact_person: 'Ms. Sadia Khan', phone: '+92 21 111 222 688', email: 'supply@abbott.com.pk', address: 'Plot No. 25, Korangi Industrial Area, Karachi', tax_number: '2345678-9', opening_balance: 0, current_balance: 0, is_active: true, created_at: nowISO },
      { id: 'sup-3', supplier_name: 'Getz Pharma', company_name: 'Getz Pharma (Pvt) Ltd.', contact_person: 'Mr. Kamran Akmal', phone: '+92 21 111 438 974', email: 'info@getzpharma.com', address: '30-28 Sector 27, Korangi Industrial Area, Karachi', tax_number: '3456789-0', opening_balance: 0, current_balance: 4500, is_active: true, created_at: nowISO },
      { id: 'sup-4', supplier_name: 'Searle Pakistan', company_name: 'The Searle Company Limited', contact_person: 'Dr. Faisal Iqbal', phone: '+92 21 111 732 753', email: 'contact@searlecompany.com', address: '1st Floor, Imperial Court, Dr. Ziauddin Road, Karachi', tax_number: '4567890-1', opening_balance: 0, current_balance: 0, is_active: true, created_at: nowISO },
    ],
    purchases,
    customers: [
      { id: 'cust-1', full_name: 'Walk-in Customer', phone: '0300-0000000', email: null, address: 'Karachi', customer_type: 'walk_in', opening_balance: 0, current_balance: 0, credit_limit: 0, notes: 'General cash walk-in customer', is_active: true, created_at: nowISO },
      { id: 'cust-2', full_name: 'Dr. Tariq Mahmood', phone: '0321-2345678', email: 'tariq.m@gmail.com', address: 'House 14, Block 5, Clifton, Karachi', customer_type: 'corporate', opening_balance: 0, current_balance: 0, credit_limit: 50000, prescription_notes: 'Clinic monthly restock account', notes: 'Partner physician account', is_active: true, created_at: nowISO },
      { id: 'cust-3', full_name: 'Muhammad Usman', phone: '0333-9876543', email: 'usman.m@yahoo.com', address: 'Flat 302, Palm Towers, Tariq Road, Karachi', customer_type: 'credit', opening_balance: 0, current_balance: 1450, credit_limit: 10000, prescription_notes: 'Monthly Glucophage 500mg & Risek 40mg', notes: 'Monthly credit settlement account', is_active: true, created_at: nowISO },
      { id: 'cust-4', full_name: 'Ayesha Siddiqui', phone: '0301-8899776', email: 'ayesha.s@outlook.com', address: 'Gulshan-e-Iqbal Block 13-D, Karachi', customer_type: 'regular', opening_balance: 0, current_balance: 0, credit_limit: 15000, notes: 'Preferred regular customer', is_active: true, created_at: nowISO },
    ],
    sales,
    salesReturns: [],
    expenses: [
      {
        id: 'exp-1',
        title: 'Monthly Electricity Bill (K-Electric)',
        category_id: 'exp-cat-2',
        category_name: 'Utilities (Electricity & Water)',
        amount: 14500,
        payment_method: 'bank_transfer',
        expense_date: todayDate,
        status: 'posted',
        description: 'Store electricity and cold-chain refrigeration',
        created_by: 'usr-admin-1',
        created_by_name: 'Muhammad Ali',
        created_at: nowISO,
        updated_at: nowISO,
      },
      {
        id: 'exp-2',
        title: 'Cold-Chain & Store Packaging Supplies',
        category_id: 'exp-cat-4',
        category_name: 'Store Maintenance & Supplies',
        amount: 3200,
        payment_method: 'cash',
        expense_date: daysOffsetISO(-2).slice(0, 10),
        status: 'posted',
        description: 'Thermal receipt rolls and dispensing bags',
        created_by: 'usr-admin-1',
        created_by_name: 'Muhammad Ali',
        created_at: daysOffsetISO(-2),
        updated_at: daysOffsetDateSafe(-2),
      },
    ],
    payments: [
      {
        id: 'pay-1',
        reference_number: 'PAY-2026-0108',
        payment_date: daysOffsetISO(0),
        direction: 'in',
        payment_type: 'sale_payment',
        payment_method: 'card',
        amount: 4100,
        sale_id: 'sale-today-1',
        purchase_id: null,
        customer_id: 'cust-2',
        supplier_id: null,
        expense_id: null,
        party_name: 'Dr. Tariq Mahmood',
        notes: 'Invoice INV-2026-0108 card settlement',
        created_by: 'usr-admin-1',
        created_at: daysOffsetISO(0),
      },
      {
        id: 'pay-2',
        reference_number: 'PAY-2026-0107',
        payment_date: daysOffsetISO(0),
        direction: 'in',
        payment_type: 'sale_payment',
        payment_method: 'cash',
        amount: 1935,
        sale_id: 'sale-today-2',
        purchase_id: null,
        customer_id: 'cust-1',
        supplier_id: null,
        expense_id: null,
        party_name: 'Walk-in Customer',
        notes: 'Invoice INV-2026-0107 counter cash',
        created_by: 'usr-cash-1',
        created_at: daysOffsetISO(0),
      },
      {
        id: 'pay-3',
        reference_number: 'PAY-2026-0106',
        payment_date: daysOffsetISO(-1),
        direction: 'in',
        payment_type: 'sale_payment',
        payment_method: 'mobile_wallet',
        amount: 3650,
        sale_id: 'sale-d1',
        purchase_id: null,
        customer_id: 'cust-3',
        supplier_id: null,
        expense_id: null,
        party_name: 'Muhammad Usman',
        notes: 'Invoice INV-2026-0106 JazzCash/Easypaisa',
        created_by: 'usr-admin-1',
        created_at: daysOffsetISO(-1),
      },
      {
        id: 'pay-4',
        reference_number: 'PAY-2026-0105',
        payment_date: daysOffsetISO(-2),
        direction: 'in',
        payment_type: 'sale_payment',
        payment_method: 'cash',
        amount: 6850,
        sale_id: 'sale-d2',
        purchase_id: null,
        customer_id: 'cust-1',
        supplier_id: null,
        expense_id: null,
        party_name: 'Walk-in Customer',
        notes: 'Invoice INV-2026-0105',
        created_by: 'usr-cash-1',
        created_at: daysOffsetISO(-2),
      },
      {
        id: 'pay-5',
        reference_number: 'PAY-EXP-001',
        payment_date: daysOffsetISO(-2),
        direction: 'out',
        payment_type: 'expense',
        payment_method: 'cash',
        amount: 3200,
        sale_id: null,
        purchase_id: null,
        customer_id: null,
        supplier_id: null,
        expense_id: 'exp-2',
        party_name: 'Packaging Supplies',
        notes: 'Thermal paper & pharmacy bags',
        created_by: 'usr-admin-1',
        created_at: daysOffsetISO(-2),
      },
      {
        id: 'pay-6',
        reference_number: 'PAY-SUP-001',
        payment_date: daysOffsetISO(-3),
        direction: 'in',
        payment_type: 'cash_in',
        payment_method: 'cash',
        amount: 15000,
        sale_id: null,
        purchase_id: null,
        customer_id: null,
        supplier_id: null,
        expense_id: null,
        party_name: 'Opening Cash Drawer Float',
        notes: 'Register float allocation',
        created_by: 'usr-admin-1',
        created_at: daysOffsetISO(-3),
      },
    ],
    stockMovements: [
      {
        id: 'sm-1',
        medicine_id: 'med-1',
        medicine_name: 'Panadol 500mg Tablet',
        batch_id: 'batch-1',
        batch_number: 'PN-8821',
        movement_type: 'sale',
        quantity_change: -60,
        quantity_before: 480,
        quantity_after: 420,
        reference_type: 'sale',
        reference_id: 'sale-today-2',
        reason: 'POS Sale INV-2026-0107',
        performed_by: 'usr-cash-1',
        performed_by_name: 'Bilal Ahmed',
        created_at: daysOffsetISO(0),
      },
      {
        id: 'sm-2',
        medicine_id: 'med-2',
        medicine_name: 'Augmentin 625mg Tablet',
        batch_id: 'batch-2',
        batch_number: 'AG-4029',
        movement_type: 'sale',
        quantity_change: -20,
        quantity_before: 185,
        quantity_after: 165,
        reference_type: 'sale',
        reference_id: 'sale-today-1',
        reason: 'POS Sale INV-2026-0108',
        performed_by: 'usr-admin-1',
        performed_by_name: 'Muhammad Ali',
        created_at: daysOffsetISO(0),
      },
    ],
    notifications: [
      {
        id: 'notif-1',
        notification_type: 'system',
        severity: 'info',
        title: 'Interactive Portfolio Showcase Active',
        message: 'All modules run locally in your browser with sample Pakistani pharmacy inventory, FEFO batch rules, and live POS checkout.',
        target_role: 'owner',
        reference_type: null,
        reference_id: null,
        is_read: false,
        read_at: null,
        created_at: nowISO,
      },
      {
        id: 'notif-2',
        notification_type: 'expiring_soon',
        severity: 'warning',
        title: 'Batch Approaching Expiry (< 30 Days)',
        message: 'Panadol Syrup 120ml (Batch PNS-5510, 22 units remaining) expires within 30 days.',
        target_role: 'owner',
        reference_type: 'batch',
        reference_id: 'batch-7',
        is_read: false,
        read_at: null,
        created_at: daysOffsetISO(-1),
      },
      {
        id: 'notif-3',
        notification_type: 'low_stock',
        severity: 'warning',
        title: 'Low Stock Alert: Cefspan 400mg',
        message: 'Cefspan 400mg Capsule has 28 units left (below minimum threshold of 40 units).',
        target_role: 'owner',
        reference_type: 'medicine',
        reference_id: 'med-9',
        is_read: false,
        read_at: null,
        created_at: daysOffsetISO(-1),
      },
    ],
    auditLogs: [
      {
        id: 'audit-1',
        actor_id: 'usr-admin-1',
        actor_name: 'Muhammad Ali',
        actor_role: 'owner',
        action: 'PORTFOLIO_DEMO_READY',
        entity_type: 'workspace',
        entity_id: null,
        details: { mode: 'static_frontend_portfolio' },
        created_at: nowISO,
      },
    ],
    dailyClosings: [],
    staff: [
      {
        id: 'usr-admin-1',
        full_name: 'Muhammad Ali',
        email: 'owner@alshifamedical.pk',
        phone: '+92 300 1234567',
        role: 'owner',
        is_active: true,
        last_login_at: nowISO,
        created_at: nowISO,
      },
      {
        id: 'usr-pharm-1',
        full_name: 'Dr. Ahmed Khan',
        email: 'pharmacist@alshifamedical.pk',
        phone: '+92 321 7654321',
        role: 'pharmacist',
        is_active: true,
        last_login_at: daysOffsetISO(-1),
        created_at: nowISO,
      },
      {
        id: 'usr-cash-1',
        full_name: 'Bilal Ahmed',
        email: 'cashier@alshifamedical.pk',
        phone: '+92 333 5554433',
        role: 'cashier',
        is_active: true,
        last_login_at: daysOffsetISO(0),
        created_at: nowISO,
      },
    ],
    backups: [
      {
        id: 'bk-1',
        backup_name: `alshifa_snapshot_${todayDate}.json`,
        backup_type: 'manual',
        status: 'verified',
        record_counts: { medicines: 9, batches: 9, sales: 13, purchases: 3 },
        checksum: 'sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        file_size_bytes: 18432,
        verified_at: nowISO,
        created_by: 'usr-admin-1',
        created_at: nowISO,
      },
    ],
    syncHistory: [],
  };
}

function daysOffsetDateSafe(delta: number): string {
  return daysOffsetISO(delta);
}

function buildHealthFromSnapshot(snap: WorkspaceSnapshot): SystemHealthStatus {
  return {
    checked_at: new Date().toISOString(),
    database: {
      status: 'connected',
      engine: 'Browser LocalStorage (Static Portfolio Demo)',
      last_successful_connection_at: new Date().toISOString(),
      supabase_configured: false,
      latency_ms: 1,
      record_counts: {
        medicines: snap.medicines.length,
        batches: snap.batches.length,
        sales: snap.sales.length,
        customers: snap.customers.length,
      },
    },
    backend: {
      status: 'healthy',
      uptime_seconds: 3600,
      active_lock_queue: 0,
      auto_backup_scheduler_active: false,
    },
    storage: {
      status: 'healthy',
      data_dir_writable: true,
      backups_dir_writable: true,
      backup_files_on_disk: snap.backups.length,
      db_file_size_bytes: JSON.stringify(snap).length,
    },
    backups: {
      total_backups: snap.backups.length,
      last_successful_backup_at: snap.backups[0]?.created_at ?? null,
      last_backup_name: snap.backups[0]?.backup_name ?? null,
      verification_status: snap.backups[0]?.status === 'verified' ? 'verified' : 'none',
      last_verified_at: snap.backups[0]?.verified_at ?? null,
      auto_backup_enabled: snap.settings.auto_backup_enabled,
      auto_backup_interval_hours: snap.settings.auto_backup_interval_hours ?? 12,
    },
    sync: {
      pending_operations: 0,
      failed_operations: 0,
      conflict_operations: 0,
      applied_operations: snap.sales.length,
    },
    errors: {
      unresolved_count: 0,
      total_count: 0,
      recent: [],
    },
  };
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<StaffProfile | null>({
    id: 'usr-admin-1',
    full_name: 'Muhammad Ali',
    email: 'owner@alshifamedical.pk',
    phone: '+92 300 1234567',
    role: 'owner',
    is_active: true,
    last_login_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  });

  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(() => {
    if (typeof window === 'undefined') return createInitialSnapshot();
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WorkspaceSnapshot;
        if (parsed && Array.isArray(parsed.medicines) && parsed.settings) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted storage
    }
    return createInitialSnapshot();
  });

  const [lastSyncAt, setLastSyncAt] = useState<string | null>(new Date().toISOString());
  const [route, setRoute] = useState<PageRoute>('dashboard');
  const [routeParams, setRouteParams] = useState<NavigationParams>({});
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore quota errors
    }
  }, [snapshot]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-4), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const navigate = useCallback((nextRoute: PageRoute, params: NavigationParams = {}) => {
    setRoute(nextRoute);
    setRouteParams(params);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const updateSnapshot = useCallback((updater: (prev: WorkspaceSnapshot) => WorkspaceSnapshot) => {
    setSnapshot((prev) => updater(prev));
  }, []);

  const setSnapshotDirect = useCallback((next: WorkspaceSnapshot) => {
    setSnapshot(next);
  }, []);

  const appendAudit = useCallback(
    (action: string, entityType: string, entityId: string | null, details: Record<string, unknown> = {}) => {
      const entry: AuditLog = {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actor_id: user?.id || 'usr-admin-1',
        actor_name: user?.full_name || 'Muhammad Ali',
        actor_role: user?.role || 'owner',
        action,
        entity_type: entityType,
        entity_id: entityId,
        details,
        created_at: new Date().toISOString(),
      };
      setSnapshot((prev) => ({
        ...prev,
        auditLogs: [entry, ...prev.auditLogs].slice(0, 200),
      }));
    },
    [user]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSnapshot();
    setSnapshot(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    notify('success', 'Demo data restored to original portfolio state.');
  }, [notify]);

  const updateUserProfile = useCallback(
    (fullName: string, phone: string) => {
      setUser((prev) => (prev ? { ...prev, full_name: fullName, phone } : prev));
      setSnapshot((prev) => ({
        ...prev,
        staff: prev.staff.map((st) =>
          st.id === (user?.id || 'usr-admin-1') ? { ...st, full_name: fullName, phone } : st
        ),
      }));
    },
    [user]
  );

  const hasPermission = useCallback(() => true, []);

  const submitCheckout = useCallback(
    async (payload: CheckoutPayload): Promise<{ sale: Sale; offlineProvisional: boolean }> => {
      const saleId = `sale-${Date.now()}`;
      const invoiceNumber = `${snapshot.settings.invoice_prefix || 'INV'}-${new Date().getFullYear()}-${String(
        snapshot.sales.length + 101
      ).padStart(4, '0')}`;
      const subtotal = payload.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
      const discount = payload.discount_amount || 0;
      const tax = payload.tax_amount || 0;
      const totalAmount = Math.max(0, subtotal - discount + tax);
      const totalPaid = payload.payments.reduce((s, p) => s + p.amount, 0);
      const outstanding = Math.max(0, totalAmount - totalPaid);

      const newSale: Sale = {
        id: saleId,
        invoice_number: invoiceNumber,
        operation_id: payload.operation_id || crypto.randomUUID(),
        sale_date: new Date().toISOString(),
        customer_id: payload.customer_id,
        customer_name: payload.customer_name || 'Walk-in Customer',
        subtotal,
        discount_amount: discount,
        tax_amount: tax,
        total_amount: totalAmount,
        paid_amount: totalPaid,
        outstanding_balance: outstanding,
        change_amount: Math.max(0, totalPaid - totalAmount),
        payment_status: totalPaid >= totalAmount ? 'paid' : totalPaid > 0 ? 'partial' : 'credit',
        is_provisional_offline: false,
        prescription_ref: payload.prescription_ref || null,
        notes: payload.notes || null,
        items: payload.items.map((item, idx) => {
          const med = snapshot.medicines.find((m) => m.id === item.medicine_id);
          const bat = snapshot.batches.find((b) => b.id === item.batch_id);
          return {
            id: `si-${Date.now()}-${idx}`,
            sale_id: saleId,
            medicine_id: item.medicine_id,
            batch_id: item.batch_id,
            medicine_name: med?.medicine_name || 'Medicine',
            batch_number: bat?.batch_number || 'BATCH-1',
            expiry_date: bat?.expiry_date || '2027-12-31',
            quantity: item.quantity,
            unit_cost: bat?.purchase_price || 0,
            unit_price: item.unit_price,
            discount_amount: item.discount_amount || 0,
            line_total: item.quantity * item.unit_price - (item.discount_amount || 0),
            manual_batch_override: item.manual_batch_override,
          };
        }),
        payment_splits: payload.payments,
        created_by: user?.id || 'usr-admin-1',
        created_by_name: user?.full_name || 'Muhammad Ali',
        created_at: new Date().toISOString(),
      };

      setSnapshot((prev) => {
        const movements = [...prev.stockMovements];
        const updatedBatches = prev.batches.map((b) => {
          const matchedItems = payload.items.filter((it) => it.batch_id === b.id);
          if (matchedItems.length === 0) return b;
          const totalDeduct = matchedItems.reduce((s, it) => s + it.quantity, 0);
          const afterQty = Math.max(0, b.remaining_quantity - totalDeduct);
          const med = prev.medicines.find((m) => m.id === b.medicine_id);
          movements.unshift({
            id: `sm-${Date.now()}-${b.id}`,
            medicine_id: b.medicine_id,
            medicine_name: med?.medicine_name || 'Medicine',
            batch_id: b.id,
            batch_number: b.batch_number,
            movement_type: 'sale',
            quantity_change: -totalDeduct,
            quantity_before: b.remaining_quantity,
            quantity_after: afterQty,
            reference_type: 'sale',
            reference_id: saleId,
            reason: `POS Sale ${invoiceNumber}`,
            performed_by: user?.id || 'usr-admin-1',
            performed_by_name: user?.full_name || 'Muhammad Ali',
            created_at: new Date().toISOString(),
          });
          return {
            ...b,
            remaining_quantity: afterQty,
            status: afterQty <= 0 ? ('depleted' as const) : b.status,
            updated_at: new Date().toISOString(),
          };
        });

        const updatedCustomers = prev.customers.map((c) =>
          c.id === payload.customer_id && outstanding > 0
            ? { ...c, current_balance: Number((c.current_balance + outstanding).toFixed(2)) }
            : c
        );

        const newPayments = payload.payments
          .filter((p) => p.amount > 0 && p.method !== 'credit_adjustment')
          .map((p, idx) => ({
            id: `pay-${Date.now()}-${idx}`,
            reference_number: `PAY-${Date.now().toString().slice(-6)}-${idx + 1}`,
            payment_date: new Date().toISOString(),
            direction: 'in' as const,
            payment_type: 'sale_payment' as const,
            payment_method: p.method,
            amount: Math.min(p.amount, totalAmount),
            sale_id: saleId,
            purchase_id: null,
            customer_id: payload.customer_id,
            supplier_id: null,
            expense_id: null,
            party_name: payload.customer_name || 'Walk-in Customer',
            notes: `POS Checkout ${invoiceNumber}`,
            created_by: user?.id || 'usr-admin-1',
            created_at: new Date().toISOString(),
          }));

        return {
          ...prev,
          sales: [newSale, ...prev.sales],
          batches: updatedBatches,
          customers: updatedCustomers,
          payments: [...newPayments, ...prev.payments],
          stockMovements: movements,
        };
      });

      notify('success', `Invoice ${invoiceNumber} completed — Rs. ${totalAmount.toFixed(2)}`);
      return { sale: newSale, offlineProvisional: false };
    },
    [snapshot, user, notify]
  );

  const simulateLiveSale = useCallback(() => {
    const candidateBatches = snapshot.batches.filter((b) => b.status === 'active' && b.remaining_quantity >= 10);
    if (candidateBatches.length === 0) {
      notify('warning', 'Demo stock depleted — resetting demo inventory.');
      resetDemoData();
      return;
    }
    const picked = candidateBatches[Math.floor(Math.random() * candidateBatches.length)];
    const qty = Math.min(picked.remaining_quantity, Math.floor(Math.random() * 6) + 2);
    const total = Number((qty * picked.selling_price).toFixed(2));
    const customers = snapshot.customers;
    const cust = customers[Math.floor(Math.random() * customers.length)];
    const methods: PaymentMethod[] = ['cash', 'card', 'mobile_wallet'];
    const method = methods[Math.floor(Math.random() * methods.length)];

    void submitCheckout({
      customer_id: cust?.id ?? null,
      customer_name: cust?.full_name ?? 'Walk-in Customer',
      items: [
        {
          medicine_id: picked.medicine_id,
          batch_id: picked.id,
          quantity: qty,
          unit_price: picked.selling_price,
          discount_amount: 0,
          manual_batch_override: false,
        },
      ],
      discount_amount: 0,
      tax_amount: 0,
      payments: [{ method, amount: total }],
      notes: 'Simulated live counter order',
    });
  }, [snapshot.batches, snapshot.customers, submitCheckout, notify, resetDemoData]);

  const systemHealth = buildHealthFromSnapshot(snapshot);

  const refreshAuthStatus = useCallback(async () => {}, []);
  const refreshSystemHealth = useCallback(async () => systemHealth, [systemHealth]);
  const provisionOwner = useCallback(async () => {}, []);
  const login = useCallback(async () => {}, []);
  const logout = useCallback(async () => {
    notify('info', 'Portfolio Demo Mode — no authentication required.');
  }, [notify]);
  const refreshWorkspace = useCallback(async () => {
    setLastSyncAt(new Date().toISOString());
  }, []);
  const syncNow = useCallback(async () => {
    setLastSyncAt(new Date().toISOString());
    notify('success', 'Demo workspace state saved locally.');
  }, [notify]);
  const discardSyncOp = useCallback(async () => {}, []);

  return (
    <StoreContext.Provider
      value={{
        isBooting: false,
        hasOwner: true,
        ownerBootstrapPasscodeRequired: false,
        supabaseConfigured: false,
        user,
        snapshot,
        isOnline: true,
        isSyncing: false,
        lastSyncAt,
        syncQueue: [],
        systemHealth,
        clientErrors: [],
        lastDbError: null,
        lastConnectionAt: new Date().toISOString(),
        route,
        routeParams,
        toasts,
        navigate,
        notify,
        dismissToast,
        updateSnapshot,
        setSnapshotDirect,
        appendAudit,
        resetDemoData,
        simulateLiveSale,
        refreshAuthStatus,
        refreshSystemHealth,
        provisionOwner,
        login,
        logout,
        refreshWorkspace,
        hasPermission,
        submitCheckout,
        syncNow,
        discardSyncOp,
        updateUserProfile,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = (): StoreContextValue => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
