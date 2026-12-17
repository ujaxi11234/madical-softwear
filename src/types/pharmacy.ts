export type UserRole = 'owner' | 'pharmacist' | 'cashier';

export type PageRoute =
  | 'dashboard'
  | 'pos'
  | 'sales'
  | 'invoice-details'
  | 'medicines'
  | 'add-medicine'
  | 'edit-medicine'
  | 'medicine-details'
  | 'categories'
  | 'batches'
  | 'inventory'
  | 'stock-adjustments'
  | 'expiry'
  | 'purchases'
  | 'purchase-details'
  | 'suppliers'
  | 'supplier-details'
  | 'customers'
  | 'customer-details'
  | 'sales-returns'
  | 'expenses'
  | 'accounts'
  | 'cashbook'
  | 'daily-closing'
  | 'reports'
  | 'notifications'
  | 'staff'
  | 'activity-logs'
  | 'backup'
  | 'system-health'
  | 'settings'
  | 'profile';

export interface StaffProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface RolePermission {
  role: UserRole;
  permission_key: string;
  allowed: boolean;
  description: string;
}

export interface MedicineCategory {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Medicine {
  id: string;
  medicine_name: string;
  generic_name: string;
  brand_name: string | null;
  manufacturer: string | null;
  category_id: string | null;
  category_name?: string;
  strength: string | null;
  dosage_form: string;
  barcode: string | null;
  description: string | null;
  prescription_required: boolean;
  minimum_stock_level: number;
  is_active: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export type BatchStatus = 'active' | 'depleted' | 'expired' | 'damaged' | 'quarantined';

export interface MedicineBatch {
  id: string;
  medicine_id: string;
  supplier_id: string | null;
  purchase_id: string | null;
  batch_number: string;
  purchase_date: string;
  expiry_date: string;
  received_quantity: number;
  remaining_quantity: number;
  purchase_price: number;
  selling_price: number;
  status: BatchStatus;
  location_rack: string | null;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  supplier_name: string;
  company_name: string | null;
  contact_person: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  tax_number: string | null;
  opening_balance: number;
  current_balance: number;
  is_active: boolean;
  created_at: string;
}

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  medicine_id: string;
  medicine_name: string;
  batch_number: string;
  expiry_date: string;
  quantity: number;
  purchase_price: number;
  selling_price: number;
  discount_amount: number;
  tax_amount: number;
  line_total: number;
}

export type PurchaseStatus = 'draft' | 'received' | 'returned' | 'cancelled';

export interface Purchase {
  id: string;
  purchase_number: string;
  operation_id?: string;
  supplier_id: string;
  supplier_name?: string;
  supplier_invoice_number: string;
  purchase_date: string;
  status: PurchaseStatus;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  outstanding_balance: number;
  invoice_attachment_name?: string | null;
  invoice_attachment_data?: string | null;
  notes: string | null;
  items: PurchaseItem[];
  created_by: string | null;
  received_by: string | null;
  received_at: string | null;
  created_at: string;
}

export type CustomerType = 'walk_in' | 'regular' | 'credit' | 'corporate';

export interface Customer {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  customer_type: CustomerType;
  opening_balance: number;
  current_balance: number;
  credit_limit: number;
  prescription_notes?: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'mobile_wallet' | 'credit_adjustment';

export interface SaleItem {
  id: string;
  sale_id: string;
  medicine_id: string;
  batch_id: string;
  medicine_name: string;
  batch_number: string;
  expiry_date: string;
  quantity: number;
  unit_cost: number;
  unit_price: number;
  discount_amount: number;
  line_total: number;
  manual_batch_override: boolean;
}

export type SalePaymentStatus = 'paid' | 'partial' | 'credit' | 'cancelled' | 'refunded';

export interface Sale {
  id: string;
  invoice_number: string;
  operation_id: string;
  sale_date: string;
  customer_id: string | null;
  customer_name: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  outstanding_balance: number;
  change_amount: number;
  payment_status: SalePaymentStatus;
  is_provisional_offline: boolean;
  prescription_ref: string | null;
  notes: string | null;
  items: SaleItem[];
  payment_splits: Array<{ method: PaymentMethod; amount: number }>;
  created_by: string | null;
  created_by_name?: string;
  cancelled_by?: string | null;
  cancellation_reason?: string | null;
  cancelled_at?: string | null;
  created_at: string;
}

export interface SalesReturnItem {
  id: string;
  return_id: string;
  sale_item_id: string;
  medicine_id: string;
  batch_id: string;
  medicine_name: string;
  batch_number: string;
  quantity: number;
  unit_refund: number;
  line_total: number;
  condition: 'resellable' | 'damaged' | 'expired';
  restocked: boolean;
}

export interface SalesReturn {
  id: string;
  return_number: string;
  operation_id?: string;
  sale_id: string;
  invoice_number: string;
  customer_id: string | null;
  customer_name: string;
  return_date: string;
  refund_method: 'cash' | 'card' | 'credit_adjustment' | 'bank_transfer';
  refund_amount: number;
  reason: string;
  items: SalesReturnItem[];
  approved_by: string | null;
  approved_by_name?: string;
  created_by: string | null;
  created_at: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  is_default: boolean;
}

export interface Expense {
  id: string;
  title: string;
  category_id: string | null;
  category_name: string;
  amount: number;
  payment_method: PaymentMethod;
  expense_date: string;
  status: 'draft' | 'posted';
  description: string | null;
  receipt_attachment_name?: string | null;
  created_by: string | null;
  created_by_name?: string;
  created_at: string;
  updated_at: string;
}

export type PaymentDirection = 'in' | 'out';
export type PaymentType =
  | 'sale_payment'
  | 'customer_collection'
  | 'supplier_payment'
  | 'sale_refund'
  | 'purchase_refund'
  | 'expense'
  | 'cash_in'
  | 'cash_out';

export interface PaymentRecord {
  id: string;
  reference_number: string;
  operation_id?: string;
  payment_date: string;
  direction: PaymentDirection;
  payment_type: PaymentType;
  payment_method: PaymentMethod;
  amount: number;
  sale_id: string | null;
  purchase_id: string | null;
  customer_id: string | null;
  supplier_id: string | null;
  expense_id: string | null;
  party_name?: string;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export type StockMovementType =
  | 'purchase_receive'
  | 'sale'
  | 'sale_cancellation'
  | 'sales_return'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'damaged'
  | 'expired'
  | 'transfer_in'
  | 'transfer_out'
  | 'purchase_return';

export interface StockMovement {
  id: string;
  medicine_id: string;
  medicine_name?: string;
  batch_id: string;
  batch_number?: string;
  movement_type: StockMovementType;
  quantity_change: number;
  quantity_before: number;
  quantity_after: number;
  reference_type: string | null;
  reference_id: string | null;
  reason: string | null;
  performed_by: string | null;
  performed_by_name?: string;
  created_at: string;
}

export interface PharmacyNotification {
  id: string;
  notification_type: 'low_stock' | 'expiring_soon' | 'expired' | 'supplier_due' | 'customer_due' | 'sync_failed' | 'backup_failed' | 'system';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  target_role: UserRole | null;
  reference_type: string | null;
  reference_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface DailyCashClosing {
  id: string;
  closing_date: string;
  opening_cash: number;
  cash_sales: number;
  customer_collections: number;
  other_cash_in: number;
  cash_expenses: number;
  cash_refunds: number;
  supplier_cash_payments: number;
  other_cash_out: number;
  expected_cash: number;
  counted_cash: number;
  variance: number;
  notes: string | null;
  closed_by: string | null;
  closed_by_name?: string;
  closed_at: string;
}

export interface SyncOperation {
  id: string;
  operation_id: string;
  device_id: string;
  entity_type: 'sale' | 'customer' | 'payment' | 'stock_adjustment';
  action: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'applied' | 'conflict' | 'failed';
  conflict_reason: string | null;
  retry_count?: number;
  last_attempt_at?: string | null;
  error_history?: string[];
  created_by: string | null;
  created_at: string;
  processed_at: string | null;
}

export interface PharmacySettings {
  id: number;
  pharmacy_name: string;
  tagline: string;
  license_number: string;
  ntn_number: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  logo_url: string;
  currency: string;
  currency_symbol: string;
  timezone: string;
  language: string;
  default_tax_percent: number;
  max_cashier_discount_percent: number;
  invoice_prefix: string;
  receipt_footer: string;
  default_printer_format: '58mm' | '80mm' | 'a4';
  expiry_alert_days_1: number;
  expiry_alert_days_2: number;
  expiry_alert_days_3: number;
  auto_backup_enabled: boolean;
  auto_backup_interval_hours?: number;
  sync_interval_seconds: number;
  supabase_url?: string;
  supabase_anon_key?: string;
  updated_at: string;
}

export interface BackupRecord {
  id: string;
  backup_name: string;
  backup_type: 'manual' | 'automatic' | 'pre_restore';
  status: 'pending' | 'completed' | 'verified' | 'failed';
  record_counts: Record<string, number>;
  checksum: string;
  file_size_bytes: number;
  file_path?: string | null;
  verified_at?: string | null;
  verification_error?: string | null;
  created_by: string | null;
  created_at: string;
}

export interface AppErrorLog {
  id: string;
  source: 'frontend' | 'backend' | 'database' | 'backup' | 'sync';
  severity: 'warning' | 'error' | 'critical';
  message: string;
  stack?: string | null;
  route?: string | null;
  actor_id?: string | null;
  actor_name?: string | null;
  resolved: boolean;
  resolved_at?: string | null;
  created_at: string;
}

export interface SystemHealthStatus {
  checked_at: string;
  database: {
    status: 'connected' | 'degraded' | 'disconnected';
    engine: string;
    last_successful_connection_at: string | null;
    supabase_configured: boolean;
    latency_ms: number;
    record_counts: Record<string, number>;
  };
  backend: {
    status: 'healthy' | 'degraded';
    uptime_seconds: number;
    active_lock_queue: number;
    auto_backup_scheduler_active: boolean;
  };
  storage: {
    status: 'healthy' | 'error';
    data_dir_writable: boolean;
    backups_dir_writable: boolean;
    backup_files_on_disk: number;
    db_file_size_bytes: number;
  };
  backups: {
    total_backups: number;
    last_successful_backup_at: string | null;
    last_backup_name: string | null;
    verification_status: 'verified' | 'failed' | 'unverified' | 'none';
    last_verified_at: string | null;
    auto_backup_enabled: boolean;
    auto_backup_interval_hours: number;
  };
  sync: {
    pending_operations: number;
    failed_operations: number;
    conflict_operations: number;
    applied_operations: number;
  };
  errors: {
    unresolved_count: number;
    total_count: number;
    recent: AppErrorLog[];
  };
}

export interface POSDraftState {
  draft_key: 'pos_cart';
  operation_id: string;
  cart: Array<{
    key: string;
    medicine_id: string;
    medicine_name: string;
    batch_id: string;
    batch_number: string;
    expiry_date: string;
    max_qty: number;
    quantity: number;
    unit_price: number;
    discount_amount: number;
    manual_batch_override: boolean;
  }>;
  customer_id: string;
  discount_amount: number;
  tax_percent: number;
  payment_mode: 'cash' | 'card' | 'mobile_wallet' | 'bank_transfer' | 'split' | 'credit';
  amount_received: string;
  split_cash: string;
  split_card: string;
  split_wallet: string;
  prescription_ref: string;
  in_checkout: boolean;
  updated_at: string;
}

export interface PurchaseDraftState {
  draft_key: 'purchase_draft';
  operation_id: string;
  supplier_id: string;
  supplier_invoice_number: string;
  purchase_date: string;
  discount_amount: number;
  tax_amount: number;
  paid_amount: number;
  payment_method: PaymentMethod;
  notes: string;
  receive_immediately: boolean;
  items: Array<{
    medicine_id: string;
    batch_number: string;
    expiry_date: string;
    quantity: number;
    purchase_price: number;
    selling_price: number;
  }>;
  updated_at: string;
}

export interface WorkspaceSnapshot {
  settings: PharmacySettings;
  categories: MedicineCategory[];
  expenseCategories: ExpenseCategory[];
  permissions: RolePermission[];
  medicines: Medicine[];
  batches: MedicineBatch[];
  suppliers: Supplier[];
  purchases: Purchase[];
  customers: Customer[];
  sales: Sale[];
  salesReturns: SalesReturn[];
  expenses: Expense[];
  payments: PaymentRecord[];
  stockMovements: StockMovement[];
  notifications: PharmacyNotification[];
  auditLogs: AuditLog[];
  dailyClosings: DailyCashClosing[];
  staff: StaffProfile[];
  backups: BackupRecord[];
  syncHistory: SyncOperation[];
  errorLogs?: AppErrorLog[];
}
