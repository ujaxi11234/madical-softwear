import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import type { PharmacySettings, Sale } from '../types/pharmacy';
import { formatKarachiDateTime, formatPKR } from '../utils/formatters';

export const ReceiptPrintModal: React.FC<{
  open: boolean;
  onClose: () => void;
  sale: Sale | null;
  settings: PharmacySettings;
}> = ({ open, onClose, sale, settings }) => {
  const [format, setFormat] = useState<'58mm' | '80mm' | 'a4'>(settings.default_printer_format || '80mm');

  if (!open || !sale) return null;

  const containerClass =
    format === '58mm'
      ? 'receipt-58mm mx-auto w-[230px] border border-slate-200 bg-white p-3 font-mono text-[11px] text-slate-900'
      : format === '80mm'
      ? 'receipt-80mm mx-auto w-[310px] border border-slate-200 bg-white p-4 font-mono text-xs text-slate-900'
      : 'invoice-a4 mx-auto w-full max-w-2xl border border-slate-200 bg-white p-8 text-sm text-slate-900';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-lg border border-slate-200 bg-slate-50 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5 no-print">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Print Invoice — {sale.invoice_number}
            </h2>
            <p className="text-xs text-slate-500">Select thermal paper width or A4 layout</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-md border border-slate-200 bg-slate-100 p-0.5 text-xs">
              {(['58mm', '80mm', 'a4'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`rounded px-2.5 py-1 font-medium uppercase ${
                    format === fmt ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="max-h-[75vh] overflow-y-auto p-6">
          <div className={containerClass}>
            <div className="text-center border-b border-dashed border-slate-400 pb-3">
              <div className="font-display text-base font-bold uppercase tracking-wide">
                {settings.pharmacy_name}
              </div>
              {settings.tagline && <div className="text-[11px] text-slate-600">{settings.tagline}</div>}
              {settings.address && (
                <div className="text-[11px] text-slate-600">
                  {settings.address}, {settings.city}
                </div>
              )}
              {settings.phone && <div className="text-[11px] text-slate-600">Tel: {settings.phone}</div>}
              {settings.license_number && (
                <div className="text-[10px] text-slate-500">Drug License: {settings.license_number}</div>
              )}
              {sale.is_provisional_offline && (
                <div className="mt-1.5 border border-amber-500 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                  Provisional Offline Receipt (Pending Sync)
                </div>
              )}
              {sale.payment_status === 'cancelled' && (
                <div className="mt-1.5 border border-red-500 bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">
                  CANCELLED INVOICE
                </div>
              )}
            </div>

            <div className="my-2.5 space-y-1 border-b border-dashed border-slate-400 pb-2.5 text-[11px]">
              <div className="flex justify-between">
                <span>Invoice:</span>
                <span className="font-semibold">{sale.invoice_number}</span>
              </div>
              <div className="flex justify-between">
                <span>Date:</span>
                <span>{formatKarachiDateTime(sale.sale_date)}</span>
              </div>
              <div className="flex justify-between">
                <span>Customer:</span>
                <span>{sale.customer_name}</span>
              </div>
              {sale.created_by_name && (
                <div className="flex justify-between">
                  <span>Cashier:</span>
                  <span>{sale.created_by_name}</span>
                </div>
              )}
            </div>

            <table className="w-full text-left border-b border-dashed border-slate-400 pb-2">
              <thead>
                <tr className="border-b border-slate-300 text-[10px] uppercase text-slate-600">
                  <th className="py-1">Item</th>
                  <th className="py-1 text-right">Qty</th>
                  <th className="py-1 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {sale.items.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="py-1 pr-2">
                      <div className="font-semibold">{item.medicine_name}</div>
                      <div className="text-[10px] text-slate-500">
                        B:{item.batch_number} · Exp:{item.expiry_date}
                      </div>
                    </td>
                    <td className="py-1 text-right tabular-nums">{item.quantity}</td>
                    <td className="py-1 text-right tabular-nums">
                      {formatPKR(item.line_total, settings.currency_symbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-2.5 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatPKR(sale.subtotal, settings.currency_symbol)}</span>
              </div>
              {sale.discount_amount > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatPKR(sale.discount_amount, settings.currency_symbol)}</span>
                </div>
              )}
              {sale.tax_amount > 0 && (
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span className="tabular-nums">{formatPKR(sale.tax_amount, settings.currency_symbol)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-300 pt-1 text-xs font-bold">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatPKR(sale.total_amount, settings.currency_symbol)}</span>
              </div>
              <div className="flex justify-between">
                <span>Paid ({sale.payment_splits.map((p) => p.method).join('+') || 'Credit'})</span>
                <span className="tabular-nums">{formatPKR(sale.paid_amount, settings.currency_symbol)}</span>
              </div>
              {sale.change_amount > 0 && (
                <div className="flex justify-between">
                  <span>Change</span>
                  <span className="tabular-nums">{formatPKR(sale.change_amount, settings.currency_symbol)}</span>
                </div>
              )}
              {sale.outstanding_balance > 0 && (
                <div className="flex justify-between font-semibold text-red-700">
                  <span>Credit Balance</span>
                  <span className="tabular-nums">{formatPKR(sale.outstanding_balance, settings.currency_symbol)}</span>
                </div>
              )}
            </div>

            {settings.receipt_footer && (
              <div className="mt-4 border-t border-dashed border-slate-400 pt-2.5 text-center text-[10px] text-slate-500">
                {settings.receipt_footer}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
