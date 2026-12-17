import { Medicine, MedicineBatch } from '../types/pharmacy';
import { getDaysUntilExpiry, isBatchExpired } from '../utils/formatters';

/**
 * Returns eligible batches sorted strictly by First Expiring, First Out (FEFO).
 * Excludes expired, depleted, damaged, or quarantined batches.
 */
export function getEligibleFEFO_Batches(batches: MedicineBatch[], medicineId: string): MedicineBatch[] {
  return batches
    .filter(
      (b) =>
        b.medicine_id === medicineId &&
        b.status === 'active' &&
        b.remaining_quantity > 0 &&
        !isBatchExpired(b)
    )
    .sort((a, b) => {
      const expCmp = a.expiry_date.localeCompare(b.expiry_date);
      if (expCmp !== 0) return expCmp;
      return a.created_at.localeCompare(b.created_at);
    });
}

/**
 * Selects the earliest-expiring eligible batch for a medicine.
 */
export function selectFirstFEFOBatch(batches: MedicineBatch[], medicineId: string): MedicineBatch | null {
  const eligible = getEligibleFEFO_Batches(batches, medicineId);
  return eligible[0] ?? null;
}

/**
 * Computes total sellable stock across active, non-expired batches.
 */
export function getSellableStock(batches: MedicineBatch[], medicineId: string): number {
  return getEligibleFEFO_Batches(batches, medicineId).reduce((sum, b) => sum + b.remaining_quantity, 0);
}

/**
 * Computes total physical stock across active batches (including near expiry, excluding damaged/expired status).
 */
export function getMedicineTotalBatchStock(batches: MedicineBatch[], medicineId: string): number {
  return batches
    .filter((b) => b.medicine_id === medicineId && b.status === 'active')
    .reduce((sum, b) => sum + b.remaining_quantity, 0);
}

export type ExpiryTier = 'expired' | 'critical_30' | 'warning_60' | 'notice_90' | 'healthy';

export function classifyBatchExpiry(
  expiryDate: string,
  days1 = 90,
  days2 = 60,
  days3 = 30
): { tier: ExpiryTier; daysRemaining: number } {
  const days = getDaysUntilExpiry(expiryDate);
  if (days <= 0) return { tier: 'expired', daysRemaining: days };
  if (days <= days3) return { tier: 'critical_30', daysRemaining: days };
  if (days <= days2) return { tier: 'warning_60', daysRemaining: days };
  if (days <= days1) return { tier: 'notice_90', daysRemaining: days };
  return { tier: 'healthy', daysRemaining: days };
}

export function isLowStockMedicine(medicine: Medicine, batches: MedicineBatch[]): boolean {
  if (!medicine.is_active || medicine.is_archived) return false;
  return getSellableStock(batches, medicine.id) <= medicine.minimum_stock_level;
}
