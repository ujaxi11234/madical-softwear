import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  CreditCard,
  Banknote,
  Split,
  AlertCircle,
  WifiOff,
  RotateCcw,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getEligibleFEFO_Batches, getSellableStock, selectFirstFEFOBatch } from '../services/fefo';
import { clearDraft, loadDraft, saveDraft } from '../utils/draftStorage';
import { formatKarachiDate, formatKarachiDateTime, formatPKR } from '../utils/formatters';
import { ReceiptPrintModal } from '../components/ReceiptPrinter';
import type { Medicine, POSDraftState, PaymentMethod, Sale } from '../types/pharmacy';

interface CartLine {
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
}

export const POSPage: React.FC = () => {
  const { snapshot, user, isOnline, hasPermission, submitCheckout, notify } = useStore();
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [taxPercent, setTaxPercent] = useState<number>(snapshot?.settings.default_tax_percent ?? 0);
  const [paymentMode, setPaymentMode] = useState<'cash' | 'card' | 'mobile_wallet' | 'bank_transfer' | 'split' | 'credit'>('cash');
  const [amountReceived, setAmountReceived] = useState<string>('');
  const [splitCash, setSplitCash] = useState<string>('0');
  const [splitCard, setSplitCard] = useState<string>('0');
  const [splitWallet, setSplitWallet] = useState<string>('0');
  const [prescriptionRef, setPrescriptionRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [printedSale, setPrintedSale] = useState<Sale | null>(null);
  const [operationId, setOperationId] = useState<string>(() => crypto.randomUUID());
  const [recoveredDraft, setRecoveredDraft] = useState<POSDraftState | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const canOverrideBatch = hasPermission('pos.manual_batch');
  const canHighDiscount = hasPermission('pos.high_discount');

  // Check for interrupted POS sale draft in IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    loadDraft<POSDraftState>('pos_cart')
      .then((draft) => {
        if (mounted && draft && draft.cart.length > 0) {
          setRecoveredDraft(draft);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Persist active cart & checkout inputs to IndexedDB for crash recovery
  useEffect(() => {
    if (cart.length === 0) {
      return;
    }
    const draftPayload: POSDraftState = {
      draft_key: 'pos_cart',
      operation_id: operationId,
      cart,
      customer_id: selectedCustomerId,
      discount_amount: discountAmount,
      tax_percent: taxPercent,
      payment_mode: paymentMode,
      amount_received: amountReceived,
      split_cash: splitCash,
      split_card: splitCard,
      split_wallet: splitWallet,
      prescription_ref: prescriptionRef,
      in_checkout: submitting,
      updated_at: new Date().toISOString(),
    };
    void saveDraft(draftPayload).catch(() => {});
  }, [
    cart,
    operationId,
    selectedCustomerId,
    discountAmount,
    taxPercent,
    paymentMode,
    amountReceived,
    splitCash,
    splitCard,
    splitWallet,
    prescriptionRef,
    submitting,
  ]);

  const handleRestoreDraft = () => {
    if (!recoveredDraft) return;
    setOperationId(recoveredDraft.operation_id || crypto.randomUUID());
    setCart(recoveredDraft.cart);
    setSelectedCustomerId(recoveredDraft.customer_id);
    setDiscountAmount(recoveredDraft.discount_amount);
    setTaxPercent(recoveredDraft.tax_percent);
    setPaymentMode(recoveredDraft.payment_mode);
    setAmountReceived(recoveredDraft.amount_received);
    setSplitCash(recoveredDraft.split_cash);
    setSplitCard(recoveredDraft.split_card);
    setSplitWallet(recoveredDraft.split_wallet);
    setPrescriptionRef(recoveredDraft.prescription_ref);
    setRecoveredDraft(null);
    notify('info', 'Interrupted POS sale restored with original transaction ID.');
  };

  const handleDiscardDraft = async () => {
    setRecoveredDraft(null);
    await clearDraft('pos_cart').catch(() => {});
  };

  const catalog = useMemo(() => {
    if (!snapshot) return [];
    const q = search.trim().toLowerCase();
    return snapshot.medicines
      .filter((m) => m.is_active && !m.is_archived)
      .filter((m) => {
        if (!q) return true;
        return (
          m.medicine_name.toLowerCase().includes(q) ||
          m.generic_name.toLowerCase().includes(q) ||
          (m.brand_name && m.brand_name.toLowerCase().includes(q)) ||
          (m.barcode && m.barcode.toLowerCase().includes(q))
        );
      })
      .slice(0, 30);
  }, [snapshot, search]);

  const addMedicineToCart = (med: Medicine, specificBatchId?: string, isManual = false) => {
    if (!snapshot) return;
    const batch = specificBatchId
      ? getEligibleFEFO_Batches(snapshot.batches, med.id).find((b) => b.id === specificBatchId)
      : selectFirstFEFOBatch(snapshot.batches, med.id);

    if (!batch) {
      notify('error', `No active non-expired stock available for ${med.medicine_name}.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((c) => c.batch_id === batch.id);
      if (existing) {
        if (existing.quantity + 1 > batch.remaining_quantity) {
          notify('warning', `Max available quantity in batch ${batch.batch_number} is ${batch.remaining_quantity}.`);
          return prev;
        }
        return prev.map((c) => (c.batch_id === batch.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          key: crypto.randomUUID(),
          medicine_id: med.id,
          medicine_name: med.medicine_name,
          batch_id: batch.id,
          batch_number: batch.batch_number,
          expiry_date: batch.expiry_date,
          max_qty: batch.remaining_quantity,
          quantity: 1,
          unit_price: batch.selling_price,
          discount_amount: 0,
          manual_batch_override: isManual,
        },
      ];
    });
  };

  // Keyboard-wedge barcode scanner handler (Enter key triggers exact barcode match)
  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !snapshot) return;
    const code = search.trim();
    if (!code) return;
    const exact = snapshot.medicines.find(
      (m) => m.is_active && !m.is_archived && m.barcode && m.barcode.toLowerCase() === code.toLowerCase()
    );
    if (exact) {
      e.preventDefault();
      addMedicineToCart(exact);
      setSearch('');
    } else if (catalog.length === 1) {
      e.preventDefault();
      addMedicineToCart(catalog[0]);
      setSearch('');
    }
  };

  const handleBatchSwitch = (lineKey: string, newBatchId: string) => {
    if (!snapshot || !canOverrideBatch) return;
    const line = cart.find((c) => c.key === lineKey);
    if (!line) return;
    const batch = getEligibleFEFO_Batches(snapshot.batches, line.medicine_id).find((b) => b.id === newBatchId);
    if (!batch) return;
    setCart((prev) =>
      prev.map((c) =>
        c.key === lineKey
          ? {
              ...c,
              batch_id: batch.id,
              batch_number: batch.batch_number,
              expiry_date: batch.expiry_date,
              max_qty: batch.remaining_quantity,
              quantity: Math.min(c.quantity, batch.remaining_quantity),
              unit_price: batch.selling_price,
              manual_batch_override: true,
            }
          : c
      )
    );
  };

  const subtotal = useMemo(
    () => cart.reduce((s, c) => s + Math.max(0, c.unit_price * c.quantity - c.discount_amount), 0),
    [cart]
  );

  const taxAmount = Number((((subtotal - discountAmount) * Math.max(0, taxPercent)) / 100).toFixed(2));
  const grandTotal = Math.max(0, Number((subtotal - discountAmount + Math.max(0, taxAmount)).toFixed(2)));

  const parsedPayments = useMemo((): Array<{ method: PaymentMethod; amount: number }> => {
    if (paymentMode === 'credit') return [];
    if (paymentMode === 'split') {
      const list: Array<{ method: PaymentMethod; amount: number }> = [];
      if (Number(splitCash) > 0) list.push({ method: 'cash', amount: Number(splitCash) });
      if (Number(splitCard) > 0) list.push({ method: 'card', amount: Number(splitCard) });
      if (Number(splitWallet) > 0) list.push({ method: 'mobile_wallet', amount: Number(splitWallet) });
      return list;
    }
    const amt = amountReceived === '' ? grandTotal : Number(amountReceived);
    return amt > 0 ? [{ method: paymentMode, amount: amt }] : [];
  }, [paymentMode, amountReceived, grandTotal, splitCash, splitCard, splitWallet]);

  const totalTendered = parsedPayments.reduce((s, p) => s + p.amount, 0);
  const remainingBalance = Math.max(0, Number((grandTotal - totalTendered).toFixed(2)));
  const changeAmount = totalTendered > grandTotal ? Number((totalTendered - grandTotal).toFixed(2)) : 0;

  const selectedCustomer = snapshot?.customers.find((c) => c.id === selectedCustomerId) || null;
  const maxCashierDiscPct = snapshot?.settings.max_cashier_discount_percent ?? 5;
  const currentDiscPct = subtotal > 0 ? (discountAmount / subtotal) * 100 : 0;
  const discountExceedsCashierCap = !canHighDiscount && currentDiscPct > maxCashierDiscPct;

  const handleCheckout = async () => {
    if (!snapshot || cart.length === 0) return;
    if (discountExceedsCashierCap) {
      notify('error', `Discount exceeds authorized limit (${maxCashierDiscPct}%).`);
      return;
    }
    if (remainingBalance > 0 && !selectedCustomer) {
      notify('error', 'Select a registered customer for credit or partial balance sales.');
      return;
    }

    setSubmitting(true);
    try {
      await saveDraft({
        draft_key: 'pos_cart',
        operation_id: operationId,
        cart,
        customer_id: selectedCustomerId,
        discount_amount: discountAmount,
        tax_percent: taxPercent,
        payment_mode: paymentMode,
        amount_received: amountReceived,
        split_cash: splitCash,
        split_card: splitCard,
        split_wallet: splitWallet,
        prescription_ref: prescriptionRef,
        in_checkout: true,
        updated_at: new Date().toISOString(),
      }).catch(() => {});

      const { sale, offlineProvisional } = await submitCheckout({
        operation_id: operationId,
        customer_id: selectedCustomer?.id ?? null,
        customer_name: selectedCustomer?.full_name ?? 'Walk-in Customer',
        items: cart.map((c) => ({
          medicine_id: c.medicine_id,
          batch_id: c.batch_id,
          quantity: c.quantity,
          unit_price: c.unit_price,
          discount_amount: c.discount_amount,
          manual_batch_override: c.manual_batch_override,
        })),
        discount_amount: discountAmount,
        tax_amount: Math.max(0, taxAmount),
        payments: parsedPayments,
        prescription_ref: prescriptionRef || null,
      });

      notify(
        offlineProvisional ? 'warning' : 'success',
        offlineProvisional
          ? `Provisional offline sale ${sale.invoice_number} saved to IndexedDB queue.`
          : `Invoice ${sale.invoice_number} completed.`
      );
      setPrintedSale(sale);
      setCart([]);
      setDiscountAmount(0);
      setAmountReceived('');
      setSplitCash('0');
      setSplitCard('0');
      setSplitWallet('0');
      setPrescriptionRef('');
      setSelectedCustomerId('');
      setPaymentMode('cash');
      setOperationId(crypto.randomUUID());
      setRecoveredDraft(null);
      await clearDraft('pos_cart').catch(() => {});
      searchInputRef.current?.focus();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (!snapshot) return null;
  const sym = snapshot.settings.currency_symbol || 'Rs.';

  return (
    <div className="space-y-3">
      {recoveredDraft && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              <strong>Interrupted POS sale found</strong> ({recoveredDraft.cart.length} item(s) · saved{' '}
              {formatKarachiDateTime(recoveredDraft.updated_at)}
              {recoveredDraft.in_checkout ? ' · checkout was interrupted' : ''}).
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="rounded-md bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
            >
              Restore Sale
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="rounded-md border border-amber-300 bg-white px-2.5 py-1.5 font-medium text-amber-800 hover:bg-amber-100"
            >
              Discard
            </button>
          </div>
        </div>
      )}
    <div className="flex flex-col gap-4 lg:flex-row lg:h-[calc(100vh-7.5rem)]">
      {/* Left: Medicine Search & Catalog */}
      <div className="flex flex-1 flex-col rounded-lg border border-slate-200 bg-white overflow-hidden min-w-0">
        <div className="border-b border-slate-200 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-base font-bold text-slate-900">Point of Sale (FEFO)</h1>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              {!isOnline && (
                <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                  <WifiOff className="h-3.5 w-3.5" />
                  Offline Queue Active
                </span>
              )}
              <span>Cashier: {user?.full_name}</span>
            </div>
          </div>

          <div className="relative">
            <Barcode className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-sky-600" />
            <input
              ref={searchInputRef}
              autoFocus
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleBarcodeEnter}
              placeholder="Scan barcode (press Enter) or search medicine / generic name..."
              className="h-10 w-full rounded-md border border-slate-300 bg-slate-50 pl-9 pr-3 text-sm focus:border-sky-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {catalog.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No matching active medicines found.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {catalog.map((med) => {
                const fefoBatch = selectFirstFEFOBatch(snapshot.batches, med.id);
                const sellable = getSellableStock(snapshot.batches, med.id);
                const disabled = !fefoBatch || sellable <= 0;

                return (
                  <button
                    key={med.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => addMedicineToCart(med)}
                    className={`flex flex-col justify-between rounded-md border p-3 text-left transition-colors ${
                      disabled
                        ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                        : 'border-slate-200 bg-white hover:border-sky-500 hover:bg-sky-50/30'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-xs text-slate-900 line-clamp-1">
                          {med.medicine_name}
                        </span>
                        {med.prescription_required && (
                          <span className="font-mono text-[10px] font-bold text-amber-700 shrink-0">Rx</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 truncate">{med.generic_name}</div>
                    </div>

                    <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-2 text-[11px]">
                      <div>
                        {fefoBatch ? (
                          <span className="font-mono text-slate-600">
                            {fefoBatch.batch_number} · {formatKarachiDate(fefoBatch.expiry_date)}
                          </span>
                        ) : (
                          <span className="text-red-600 font-medium">No valid batch</span>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-slate-900 tabular-nums">
                          {fefoBatch ? formatPKR(fefoBatch.selling_price, sym) : '—'}
                        </div>
                        <div className={`font-mono tabular-nums ${sellable <= med.minimum_stock_level ? 'text-amber-700' : 'text-slate-500'}`}>
                          Stock: {sellable}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Cart & Billing Checkout Panel */}
      <div className="flex w-full lg:w-[440px] shrink-0 flex-col rounded-lg border border-slate-200 bg-white overflow-hidden">
        {/* Customer & Prescription */}
        <div className="border-b border-slate-200 p-3 space-y-2 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="h-9 flex-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-800"
            >
              <option value="">Walk-in Customer (Cash/Card)</option>
              {snapshot.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} {c.phone ? `(${c.phone})` : ''} {c.current_balance > 0 ? `· Due: ${formatPKR(c.current_balance, sym)}` : ''}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Rx Ref #"
              value={prescriptionRef}
              onChange={(e) => setPrescriptionRef(e.target.value)}
              className="h-9 w-28 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
            />
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-3">
          {cart.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center text-center text-xs text-slate-400">
              <ShoppingCart className="mb-2 h-6 w-6 text-slate-300" />
              Cart is empty. Scan a barcode or select medicines on the left.
            </div>
          ) : (
            cart.map((line) => {
              const eligibleBatches = getEligibleFEFO_Batches(snapshot.batches, line.medicine_id);
              const lineTotal = Math.max(0, line.unit_price * line.quantity - line.discount_amount);
              return (
                <div key={line.key} className="py-2.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">{line.medicine_name}</div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        {canOverrideBatch && eligibleBatches.length > 1 ? (
                          <select
                            value={line.batch_id}
                            onChange={(e) => handleBatchSwitch(line.key, e.target.value)}
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px]"
                          >
                            {eligibleBatches.map((eb) => (
                              <option key={eb.id} value={eb.id}>
                                {eb.batch_number} (Exp {eb.expiry_date} · Qty {eb.remaining_quantity})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="font-mono">
                            FEFO: {line.batch_number} · Exp {line.expiry_date}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCart((prev) => {
                          const next = prev.filter((c) => c.key !== line.key);
                          if (next.length === 0) {
                            void clearDraft('pos_cart').catch(() => {});
                          }
                          return next;
                        });
                      }}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((c) =>
                              c.key === line.key ? { ...c, quantity: Math.max(1, c.quantity - 1) } : c
                            )
                          )
                        }
                        className="rounded border border-slate-200 p-1 hover:bg-slate-100"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={line.max_qty}
                        value={line.quantity}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(line.max_qty, Number(e.target.value) || 1));
                          setCart((prev) => prev.map((c) => (c.key === line.key ? { ...c, quantity: val } : c)));
                        }}
                        className="h-7 w-12 rounded border border-slate-200 text-center font-mono text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((c) =>
                              c.key === line.key
                                ? { ...c, quantity: Math.min(c.max_qty, c.quantity + 1) }
                                : c
                            )
                          )
                        }
                        className="rounded border border-slate-200 p-1 hover:bg-slate-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <span className="ml-1 font-mono text-[11px] text-slate-500 tabular-nums">
                        × {formatPKR(line.unit_price, sym)}
                      </span>
                    </div>

                    <div className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {formatPKR(lineTotal, sym)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Totals & Payment Controls */}
        <div className="border-t border-slate-200 bg-slate-50 p-3.5 space-y-3">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">Discount ({sym})</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value) || 0))}
                className="h-8 w-full rounded border border-slate-200 bg-white px-2 font-mono text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">Tax (%)</label>
              <input
                type="number"
                min={0}
                step="0.1"
                value={taxPercent}
                onChange={(e) => setTaxPercent(Math.max(0, Number(e.target.value) || 0))}
                className="h-8 w-full rounded border border-slate-200 bg-white px-2 font-mono text-xs tabular-nums"
              />
            </div>
          </div>

          {discountExceedsCashierCap && (
            <div className="flex items-center gap-1.5 text-[11px] text-red-700 font-medium">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Cashier discount cap is {maxCashierDiscPct}% ({currentDiscPct.toFixed(1)}% applied).
            </div>
          )}

          {/* Payment Method Selector */}
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            {[
              { id: 'cash', label: 'Cash', icon: <Banknote className="h-3 w-3" /> },
              { id: 'card', label: 'Card', icon: <CreditCard className="h-3 w-3" /> },
              { id: 'mobile_wallet', label: 'Wallet' },
              { id: 'bank_transfer', label: 'Bank' },
              { id: 'split', label: 'Split', icon: <Split className="h-3 w-3" /> },
              { id: 'credit', label: 'Credit' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMode(m.id as typeof paymentMode)}
                className={`flex items-center justify-center gap-1 rounded border py-1.5 font-medium transition-colors ${
                  paymentMode === m.id
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {m.icon}
                {m.label}
              </button>
            ))}
          </div>

          {paymentMode === 'split' ? (
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div>
                <label className="text-slate-500">Cash</label>
                <input
                  type="number"
                  min={0}
                  value={splitCash}
                  onChange={(e) => setSplitCash(e.target.value)}
                  className="h-8 w-full rounded border border-slate-200 bg-white px-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="text-slate-500">Card</label>
                <input
                  type="number"
                  min={0}
                  value={splitCard}
                  onChange={(e) => setSplitCard(e.target.value)}
                  className="h-8 w-full rounded border border-slate-200 bg-white px-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="text-slate-500">Wallet</label>
                <input
                  type="number"
                  min={0}
                  value={splitWallet}
                  onChange={(e) => setSplitWallet(e.target.value)}
                  className="h-8 w-full rounded border border-slate-200 bg-white px-2 font-mono text-xs"
                />
              </div>
            </div>
          ) : paymentMode !== 'credit' ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">Amount Received ({sym})</span>
              <input
                type="number"
                min={0}
                placeholder={grandTotal.toFixed(2)}
                value={amountReceived}
                onChange={(e) => setAmountReceived(e.target.value)}
                className="h-8 w-36 rounded border border-slate-200 bg-white px-2 text-right font-mono text-xs tabular-nums"
              />
            </div>
          ) : null}

          {/* Billing Summary */}
          <div className="space-y-1 border-t border-slate-200 pt-2.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatPKR(subtotal, sym)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-900">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">{formatPKR(grandTotal, sym)}</span>
            </div>
            {changeAmount > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Change Return</span>
                <span className="font-mono tabular-nums">{formatPKR(changeAmount, sym)}</span>
              </div>
            )}
            {remainingBalance > 0 && (
              <div className="flex justify-between text-amber-700 font-semibold">
                <span>Credit Balance</span>
                <span className="font-mono tabular-nums">{formatPKR(remainingBalance, sym)}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || submitting || discountExceedsCashierCap}
            onClick={handleCheckout}
            className="w-full rounded-md bg-[#0B1F3B] py-2.5 text-sm font-semibold text-white hover:bg-[#132f57] disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Processing Checkout...'
              : isOnline
              ? `Complete Sale · ${formatPKR(grandTotal, sym)}`
              : `Save Provisional Offline Sale · ${formatPKR(grandTotal, sym)}`}
          </button>
        </div>
      </div>

      <ReceiptPrintModal
        open={Boolean(printedSale)}
        onClose={() => setPrintedSale(null)}
        sale={printedSale}
        settings={snapshot.settings}
      />
    </div>
    </div>
  );
};
