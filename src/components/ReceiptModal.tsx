import React, { useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import type { Sale, StorePublicInfo } from '../types';
import { buildBarcodeBars, formatDateTime, formatUZS } from '../utils/format';

interface ReceiptModalProps {
  sale: Sale | null;
  store: StorePublicInfo;
  onClose: () => void;
}

const PAYMENT_LABELS: Record<string, string> = {
  naqd: 'Naqd pul',
  karta: 'Plastik karta',
  nasiya: 'Nasiya (Qarz)',
  aralash: 'Aralash to\'lov',
};

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ sale, store, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!sale) return null;

  const bars = buildBarcodeBars(sale.receiptNumber);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtmlReceipt = () => {
    const rowsHtml = sale.items
      .map(
        (item, idx) => `
      <tr>
        <td style="padding:6px 0;border-bottom:1px dashed #cbd5e1;">
          <div style="font-weight:600;color:#0f172a;">${idx + 1}. ${escapeHtml(item.name)}</div>
          <div style="font-size:11px;color:#475569;">${item.qty} × ${formatUZS(item.price)}</div>
        </td>
        <td style="padding:6px 0;border-bottom:1px dashed #cbd5e1;text-align:right;font-weight:600;white-space:nowrap;">
          ${formatUZS(item.total)}
        </td>
      </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="uz">
<head>
<meta charset="utf-8" />
<title>Chek ${escapeHtml(sale.receiptNumber)} - ${escapeHtml(store.name)}</title>
<style>
  body { font-family: 'Segoe UI', system-ui, sans-serif; background: #f1f5f9; padding: 24px; color: #0f172a; }
  .sheet { max-width: 360px; margin: 0 auto; background: #fff; padding: 24px; border-radius: 12px; box-shadow: 0 10px 30px rgba(15,23,42,.08); }
  @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; padding: 8px; } .no-print { display: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div style="text-align:center;border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:12px;">
      <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">${escapeHtml(store.name)}</div>
      ${store.address ? `<div style="font-size:12px;color:#475569;margin-top:2px;">${escapeHtml(store.address)}</div>` : ''}
      ${store.phone ? `<div style="font-size:12px;color:#475569;">Tel: ${escapeHtml(store.phone)}</div>` : ''}
    </div>
    <div style="font-size:12px;line-height:1.6;margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;"><span>Chek raqami:</span><strong>#${escapeHtml(sale.receiptNumber)}</strong></div>
      <div style="display:flex;justify-content:space-between;"><span>Sana va vaqt:</span><span>${formatDateTime(sale.createdAt)}</span></div>
      <div style="display:flex;justify-content:space-between;"><span>Kassir:</span><span>${escapeHtml(sale.cashierName)}</span></div>
      <div style="display:flex;justify-content:space-between;"><span>To'lov turi:</span><span>${PAYMENT_LABELS[sale.paymentMethod] || sale.paymentMethod}</span></div>
      ${sale.customerName ? `<div style="display:flex;justify-content:space-between;"><span>Mijoz:</span><span>${escapeHtml(sale.customerName)}</span></div>` : ''}
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;border-top:2px dashed #0f172a;">
      ${rowsHtml}
    </table>
    <div style="margin-top:12px;font-size:13px;line-height:1.7;">
      <div style="display:flex;justify-content:space-between;"><span>Oraliq summa:</span><span>${formatUZS(sale.subtotal)}</span></div>
      ${sale.discount > 0 ? `<div style="display:flex;justify-content:space-between;color:#059669;"><span>Chegirma:</span><span>-${formatUZS(sale.discount)}</span></div>` : ''}
      <div style="display:flex;justify-content:space-between;font-size:17px;font-weight:800;border-top:2px solid #0f172a;padding-top:8px;margin-top:6px;">
        <span>JAMI TO'LOV:</span><span>${formatUZS(sale.total)}</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#475569;"><span>To'landi:</span><span>${formatUZS(sale.paidAmount)}</span></div>
      ${sale.debtAmount > 0 ? `<div style="display:flex;justify-content:space-between;font-size:12px;color:#dc2626;font-weight:700;"><span>Qarz (Nasiya):</span><span>${formatUZS(sale.debtAmount)}</span></div>` : ''}
    </div>
    <div style="text-align:center;margin-top:16px;padding-top:12px;border-top:1px dashed #cbd5e1;font-size:12px;color:#475569;">
      <div style="font-family:monospace;letter-spacing:2px;font-weight:700;color:#0f172a;margin-bottom:4px;">*${escapeHtml(sale.receiptNumber)}*</div>
      Xaridingiz uchun rahmat! • SmartStore POS
    </div>
    <button class="no-print" onclick="window.print()" style="margin-top:16px;width:100%;padding:10px;border:none;border-radius:8px;background:#0f172a;color:#fff;font-weight:600;cursor:pointer;">PDF / Chop etish</button>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sale.receiptNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyText = async () => {
    const lines = [
      `🧾 CHEK #${sale.receiptNumber} — ${store.name}`,
      `📅 ${formatDateTime(sale.createdAt)}`,
      ...sale.items.map((it) => `• ${it.name} (${it.qty} × ${formatUZS(it.price)}) = ${formatUZS(it.total)}`),
      sale.discount > 0 ? `Chegirma: -${formatUZS(sale.discount)}` : '',
      `💰 JAMI: ${formatUZS(sale.total)}`,
      `To'landi: ${formatUZS(sale.paidAmount)} (${PAYMENT_LABELS[sale.paymentMethod] || sale.paymentMethod})`,
      sale.debtAmount > 0 ? `Qarz: ${formatUZS(sale.debtAmount)}` : '',
      `Xaridingiz uchun rahmat!`,
    ]
      .filter(Boolean)
      .join('\n');

    await navigator.clipboard.writeText(lines);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0f1629] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h3 className="font-display text-base font-bold text-white">Professional Chek</h3>
            <p className="font-mono text-xs text-cyan-300">#{sale.receiptNumber}</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-950/60 p-4 sm:p-5">
          {/* Crisp Paper Receipt */}
          <div
            id="printable-receipt"
            className="mx-auto w-full max-w-[340px] rounded-xl bg-white p-5 text-slate-900 shadow-lg"
          >
            {/* Store Header */}
            <div className="border-b-2 border-slate-900 pb-3 text-center">
              <div className="font-display text-lg font-extrabold tracking-tight text-slate-950">
                {store.name}
              </div>
              {store.address && (
                <div className="mt-0.5 text-[11px] text-slate-600">{store.address}</div>
              )}
              {store.phone && (
                <div className="font-mono text-[11px] text-slate-600">Tel: {store.phone}</div>
              )}
            </div>

            {/* Metadata */}
            <div className="mt-3 space-y-1 text-xs text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">Chek №:</span>
                <span className="font-mono font-bold text-slate-950">#{sale.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sana:</span>
                <span className="font-mono tabular-nums">{formatDateTime(sale.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kassir:</span>
                <span className="font-medium">{sale.cashierName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">To&apos;lov:</span>
                <span className="font-semibold text-slate-900">
                  {PAYMENT_LABELS[sale.paymentMethod] || sale.paymentMethod}
                </span>
              </div>
              {sale.customerName && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Mijoz:</span>
                  <span className="font-semibold text-slate-900">{sale.customerName}</span>
                </div>
              )}
            </div>

            {/* Itemized Table */}
            <div className="mt-3 border-y-2 border-dashed border-slate-300 py-2">
              <div className="mb-1.5 flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span>Mahsulot</span>
                <span>Summa</span>
              </div>
              <div className="divide-y divide-dashed divide-slate-200">
                {sale.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="flex items-start justify-between gap-2 py-1.5 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">
                        {idx + 1}. {item.name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {item.qty} × {formatUZS(item.price)}
                      </div>
                    </div>
                    <div className="shrink-0 font-mono font-bold text-slate-900 tabular-nums">
                      {formatUZS(item.total)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals */}
            <div className="mt-3 space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Oraliq summa:</span>
                <span className="font-mono tabular-nums">{formatUZS(sale.subtotal)}</span>
              </div>
              {sale.discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Chegirma:</span>
                  <span className="font-mono tabular-nums">-{formatUZS(sale.discount)}</span>
                </div>
              )}
              <div className="mt-1.5 flex items-baseline justify-between border-t-2 border-slate-900 pt-2">
                <span className="font-display text-sm font-extrabold text-slate-950">JAMI TO&apos;LOV:</span>
                <span className="font-mono text-base font-extrabold text-slate-950 tabular-nums">
                  {formatUZS(sale.total)}
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>To&apos;landi:</span>
                <span className="font-mono font-semibold tabular-nums">{formatUZS(sale.paidAmount)}</span>
              </div>
              {sale.debtAmount > 0 && (
                <div className="flex justify-between text-[11px] font-bold text-rose-600">
                  <span>Qolgan qarz (Nasiya):</span>
                  <span className="font-mono tabular-nums">{formatUZS(sale.debtAmount)}</span>
                </div>
              )}
            </div>

            {/* Scannable Barcode Visual */}
            <div className="mt-4 border-t border-dashed border-slate-300 pt-3 text-center">
              <div className="mx-auto flex h-10 w-48 items-stretch justify-center gap-[1.5px]">
                {bars.map((w, idx) => (
                  <div
                    key={idx}
                    className={idx % 2 === 0 ? 'bg-slate-950' : 'bg-transparent'}
                    style={{ width: `${w * 1.4}px` }}
                  />
                ))}
              </div>
              <div className="mt-1 font-mono text-[10px] tracking-[0.2em] text-slate-700">
                {sale.receiptNumber}
              </div>
              <p className="mt-2 text-[11px] font-semibold text-slate-800">
                Xaridingiz uchun rahmat!
              </p>
              <p className="text-[10px] text-slate-500">SmartStore POS Fiskal Chek</p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-3 gap-2 border-t border-white/10 bg-[#0b1020] p-3">
          <button
            onClick={handlePrint}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>PDF / Chop</span>
          </button>
          <button
            onClick={handleDownloadHtmlReceipt}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Yuklash</span>
          </button>
          <button
            onClick={handleCopyText}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-semibold text-slate-200 transition hover:bg-white/10 whitespace-nowrap"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Nusxalandi' : 'Matn'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
