import React, { useMemo, useState } from 'react';
import { BarChart3, Download, Receipt, Search } from 'lucide-react';
import type { LedgerEntry, Sale } from '../types';
import { formatDateTime, formatShortDate, formatUZS } from '../utils/format';

interface ReportsViewProps {
  sales: Sale[];
  ledger: LedgerEntry[];
  onOpenReceipt: (sale: Sale) => void;
}

type Period = 'kunlik' | 'haftalik' | 'oylik';

export const ReportsView: React.FC<ReportsViewProps> = ({
  sales,
  ledger,
  onOpenReceipt,
}) => {
  const [period, setPeriod] = useState<Period>('haftalik');
  const [search, setSearch] = useState('');

  const periodCutoff = useMemo(() => {
    const now = Date.now();
    if (period === 'kunlik') return now - 24 * 60 * 60 * 1000;
    if (period === 'haftalik') return now - 7 * 24 * 60 * 60 * 1000;
    return now - 30 * 24 * 60 * 60 * 1000;
  }, [period]);

  const periodSales = useMemo(
    () => sales.filter((s) => new Date(s.createdAt).getTime() >= periodCutoff),
    [sales, periodCutoff]
  );

  const periodLedger = useMemo(
    () => ledger.filter((l) => new Date(l.createdAt).getTime() >= periodCutoff),
    [ledger, periodCutoff]
  );

  const summary = useMemo(() => {
    const revenue = periodSales.reduce((s, x) => s + x.total, 0);
    const profit = periodSales.reduce((s, x) => s + x.profit, 0);
    const expenses = periodLedger
      .filter((l) => l.type === 'chiqim')
      .reduce((s, x) => s + x.amount, 0);
    const naqd = periodSales
      .filter((s) => s.paymentMethod === 'naqd')
      .reduce((s, x) => s + x.paidAmount, 0);
    const karta = periodSales
      .filter((s) => s.paymentMethod === 'karta')
      .reduce((s, x) => s + x.paidAmount, 0);
    const nasiya = periodSales.reduce((s, x) => s + x.debtAmount, 0);

    return { revenue, profit, expenses, naqd, karta, nasiya };
  }, [periodSales, periodLedger]);

  // Daily bars for SVG chart
  const chartDays = useMemo(() => {
    const buckets: Array<{ label: string; revenue: number; expense: number }> = [];
    const daysCount = period === 'kunlik' ? 1 : period === 'haftalik' ? 7 : 10;
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const dayKey = d.toISOString().slice(0, 10);
      const rev = sales
        .filter((s) => s.createdAt.slice(0, 10) === dayKey)
        .reduce((sum, s) => sum + s.total, 0);
      const exp = ledger
        .filter((l) => l.type === 'chiqim' && l.createdAt.slice(0, 10) === dayKey)
        .reduce((sum, l) => sum + l.amount, 0);
      buckets.push({
        label: formatShortDate(d.toISOString()),
        revenue: rev,
        expense: exp,
      });
    }
    return buckets;
  }, [sales, ledger, period]);

  const maxChartVal = useMemo(
    () => Math.max(10000, ...chartDays.map((b) => Math.max(b.revenue, b.expense))),
    [chartDays]
  );

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; total: number }>();
    for (const s of periodSales) {
      for (const item of s.items) {
        const cur = map.get(item.productId) || { name: item.name, qty: 0, total: 0 };
        cur.qty += item.qty;
        cur.total += item.total;
        map.set(item.productId, cur);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [periodSales]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter(
      (s) =>
        s.receiptNumber.toLowerCase().includes(q) ||
        (s.customerName || '').toLowerCase().includes(q) ||
        s.items.some((i) => i.name.toLowerCase().includes(q))
    );
  }, [sales, search]);

  const handleExportCsv = () => {
    const header = ['Chek', 'Sana', 'To\'lov turi', 'Jami', 'Foyda', 'To\'landi', 'Qarz', 'Mijoz'];
    const rows = filteredSales.map((s) => [
      s.receiptNumber,
      formatDateTime(s.createdAt),
      s.paymentMethod,
      String(s.total),
      String(s.profit),
      String(s.paidAmount),
      String(s.debtAmount),
      s.customerName || '-',
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smartstore-hisobot-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header & Period Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#11172a]/90 p-3.5">
        <div className="flex items-center gap-1 rounded-xl bg-slate-950/80 p-1">
          {(['kunlik', 'haftalik', 'oylik'] as Period[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold capitalize transition ${
                period === p
                  ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {p === 'kunlik' ? 'Kunlik (24s)' : p === 'haftalik' ? 'Haftalik (7k)' : 'Oylik (30k)'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
        >
          <Download className="h-4 w-4 text-cyan-400" />
          <span>CSV Yuklash</span>
        </button>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
          <div className="text-xs text-slate-400">Savdo tushumi</div>
          <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
            {formatUZS(summary.revenue)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {periodSales.length} ta chek
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
          <div className="text-xs text-slate-400">Savdo foydasi</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {formatUZS(summary.profit)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Tannarxdan sof farq</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
          <div className="text-xs text-slate-400">Davr chiqimlari</div>
          <div className="mt-1 font-mono text-xl font-bold text-rose-400 tabular-nums">
            {formatUZS(summary.expenses)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Kirim-Chiqim bo&apos;yicha</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
          <div className="text-xs text-slate-400">To&apos;lov turlari</div>
          <div className="mt-1.5 space-y-0.5 font-mono text-[11px] tabular-nums">
            <div className="flex justify-between text-emerald-300">
              <span>Naqd:</span>
              <span>{formatUZS(summary.naqd)}</span>
            </div>
            <div className="flex justify-between text-cyan-300">
              <span>Karta:</span>
              <span>{formatUZS(summary.karta)}</span>
            </div>
            <div className="flex justify-between text-amber-300">
              <span>Nasiya:</span>
              <span>{formatUZS(summary.nasiya)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Chart + Top Products */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4 lg:col-span-8">
          <div className="flex items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-cyan-400" />
              <h3 className="font-display text-sm font-bold text-white">
                Savdo va Chiqimlar Dinamikasi
              </h3>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                Savdo
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-rose-400" />
                Chiqim
              </span>
            </div>
          </div>

          <div className="mt-2 h-52 w-full">
            <svg viewBox="0 0 600 180" className="h-full w-full overflow-visible">
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 150 - ratio * 130;
                return (
                  <line
                    key={ratio}
                    x1={0}
                    y1={y}
                    x2={600}
                    y2={y}
                    stroke="rgba(255,255,255,0.06)"
                    strokeDasharray="3 3"
                  />
                );
              })}

              {chartDays.map((day, idx) => {
                const slotW = 600 / Math.max(1, chartDays.length);
                const centerX = idx * slotW + slotW / 2;
                const barW = Math.min(20, slotW * 0.28);
                const revH = Math.max(3, (day.revenue / maxChartVal) * 130);
                const expH = Math.max(3, (day.expense / maxChartVal) * 130);

                return (
                  <g key={day.label + idx}>
                    <rect
                      x={centerX - barW - 2}
                      y={150 - revH}
                      width={barW}
                      height={revH}
                      rx={4}
                      fill="#34d399"
                      opacity={0.9}
                    />
                    <rect
                      x={centerX + 2}
                      y={150 - expH}
                      width={barW}
                      height={expH}
                      rx={4}
                      fill="#fb7185"
                      opacity={0.85}
                    />
                    <text
                      x={centerX}
                      y={170}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {day.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4 lg:col-span-4">
          <h3 className="font-display text-sm font-bold text-white">Top sotilgan tovarlar</h3>
          <div className="mt-3 space-y-2.5">
            {topProducts.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Ushbu davrda sotuvlar yo&apos;q
              </div>
            ) : (
              topProducts.map((tp, idx) => (
                <div
                  key={tp.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-slate-950/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">
                      {idx + 1}. {tp.name}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {tp.qty} ta sotildi
                    </div>
                  </div>
                  <div className="shrink-0 font-mono font-bold text-cyan-300 tabular-nums">
                    {formatUZS(tp.total)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Receipts History Table (Sotuvlar / Cheklar) */}
      <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
        <div className="flex flex-col gap-3 border-b border-white/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Sotuvlar va Cheklar Tarixi
            </h3>
            <p className="text-xs text-slate-400">
              Chekni PDF formatda yuklab olish uchun istalgan qatorni bosing
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chek № yoki mahsulot..."
              className="h-10 w-full rounded-xl border border-white/10 bg-slate-950 pl-9 pr-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3">
          {filteredSales.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Cheklar topilmadi.
            </div>
          ) : (
            <>
              {/* Mobile Receipt Cards */}
              <div className="space-y-2.5 md:hidden">
                {filteredSales.map((sale) => (
                  <button
                    key={sale.id}
                    type="button"
                    onClick={() => onOpenReceipt(sale)}
                    className="w-full rounded-xl border border-white/10 bg-slate-950/60 p-3 text-left transition hover:border-cyan-400/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">
                        #{sale.receiptNumber}
                      </span>
                      <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                        {formatUZS(sale.total)}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs text-slate-200">
                      {sale.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="capitalize">
                        {sale.paymentMethod}
                        {sale.customerName ? ` (${sale.customerName})` : ''}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatDateTime(sale.createdAt)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] text-slate-400">
                      <th className="py-2.5 pr-3">Chek №</th>
                      <th className="py-2.5 pr-3">Sana</th>
                      <th className="py-2.5 pr-3">Mahsulotlar</th>
                      <th className="py-2.5 pr-3">To&apos;lov</th>
                      <th className="py-2.5 pr-3 text-right">Summa</th>
                      <th className="py-2.5 text-right">PDF Chek</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredSales.map((sale) => (
                      <tr
                        key={sale.id}
                        onClick={() => onOpenReceipt(sale)}
                        className="cursor-pointer transition hover:bg-white/[0.04]"
                      >
                        <td className="py-3 pr-3 font-mono font-bold text-cyan-300">
                          #{sale.receiptNumber}
                        </td>
                        <td className="py-3 pr-3 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                          {formatDateTime(sale.createdAt)}
                        </td>
                        <td className="py-3 pr-3 text-slate-200 max-w-[220px] truncate">
                          {sale.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
                        </td>
                        <td className="py-3 pr-3 capitalize text-slate-300">
                          {sale.paymentMethod}
                          {sale.customerName ? ` (${sale.customerName})` : ''}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums whitespace-nowrap">
                          {formatUZS(sale.total)}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenReceipt(sale);
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>Chek / PDF</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
