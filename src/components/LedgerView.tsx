import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import type { LedgerEntry, LedgerType } from '../types';
import { formatDateTime, formatUZS } from '../utils/format';

interface LedgerViewProps {
  ledger: LedgerEntry[];
  onAddEntry: (payload: {
    type: LedgerType;
    category: string;
    amount: number;
    description: string;
    paymentMethod: 'naqd' | 'karta';
  }) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

const KIRIM_CATEGORIES = ['Savdo tushumi', "Qarz to'lovi", 'Investitsiya', 'Boshqa kirim'];
const CHIQIM_CATEGORIES = [
  'Tovar xaridi',
  'Ijara haqi',
  'Xodim maoshi',
  'Kommunal & Internet',
  'Transport & Logistika',
  'Reklama',
  'Soliq va yig\'imlar',
  'Boshqa chiqim',
];

export const LedgerView: React.FC<LedgerViewProps> = ({
  ledger,
  onAddEntry,
  onDeleteEntry,
}) => {
  const [filterType, setFilterType] = useState<'all' | LedgerType>('all');
  const [entryType, setEntryType] = useState<LedgerType>('chiqim');
  const [category, setCategory] = useState('Tovar xaridi');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'naqd' | 'karta'>('naqd');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick Profit & Break-even Calculator state (starts at 0)
  const [calcCost, setCalcCost] = useState('');
  const [calcSell, setCalcSell] = useState('');
  const [calcQty, setCalcQty] = useState('');
  const [calcOverhead, setCalcOverhead] = useState('');

  const totals = useMemo(() => {
    let totalKirim = 0;
    let totalChiqim = 0;
    let naqdBalance = 0;
    let kartaBalance = 0;

    for (const item of ledger) {
      if (item.type === 'kirim') {
        totalKirim += item.amount;
        if (item.paymentMethod === 'karta') kartaBalance += item.amount;
        else naqdBalance += item.amount;
      } else {
        totalChiqim += item.amount;
        if (item.paymentMethod === 'karta') kartaBalance -= item.amount;
        else naqdBalance -= item.amount;
      }
    }

    return {
      totalKirim,
      totalChiqim,
      netProfit: totalKirim - totalChiqim,
      naqdBalance,
      kartaBalance,
    };
  }, [ledger]);

  const filtered = useMemo(() => {
    if (filterType === 'all') return ledger;
    return ledger.filter((e) => e.type === filterType);
  }, [ledger, filterType]);

  const calcResult = useMemo(() => {
    const cost = Math.max(0, Number(calcCost) || 0);
    const sell = Math.max(0, Number(calcSell) || 0);
    const qty = Math.max(0, Number(calcQty) || 0);
    const overhead = Math.max(0, Number(calcOverhead) || 0);

    const unitProfit = sell - cost;
    const grossProfit = unitProfit * qty;
    const netProfit = grossProfit - overhead;
    const markupPct = cost > 0 ? Math.round((unitProfit / cost) * 100) : 0;
    const marginPct = sell > 0 ? Math.round((unitProfit / sell) * 100) : 0;
    const breakEvenUnits = unitProfit > 0 ? Math.ceil(overhead / unitProfit) : 0;

    return { unitProfit, grossProfit, netProfit, markupPct, marginPct, breakEvenUnits };
  }, [calcCost, calcSell, calcQty, calcOverhead]);

  const handleTypeSwitch = (nextType: LedgerType) => {
    setEntryType(nextType);
    setCategory(nextType === 'kirim' ? KIRIM_CATEGORIES[2] : CHIQIM_CATEGORIES[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const numAmount = Math.round(Number(amount) || 0);
    if (numAmount <= 0) {
      setError("Summa 0 dan katta bo'lishi kerak");
      return;
    }
    setSubmitting(true);
    try {
      await onAddEntry({
        type: entryType,
        category,
        amount: numAmount,
        description,
        paymentMethod,
      });
      setAmount('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setSubmitting(false);
    }
  };

  const categoryOptions = entryType === 'kirim' ? KIRIM_CATEGORIES : CHIQIM_CATEGORIES;

  return (
    <div className="space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-500/25 bg-[#11172a]/90 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Jami Kirim</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            +{formatUZS(totals.totalKirim)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            Naqd: {formatUZS(totals.naqdBalance)} · Karta: {formatUZS(totals.kartaBalance)}
          </div>
        </div>

        <div className="rounded-2xl border border-rose-500/25 bg-[#11172a]/90 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Jami Chiqim</span>
            <ArrowUpRight className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-rose-400 tabular-nums">
            -{formatUZS(totals.totalChiqim)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Xarajatlar va tovar xaridlari</div>
        </div>

        <div className="rounded-2xl border border-cyan-500/25 bg-[#11172a]/90 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Sof Balans (Kirim - Chiqim)</span>
            <Wallet className="h-4 w-4 text-cyan-400" />
          </div>
          <div
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              totals.netProfit >= 0 ? 'text-cyan-300' : 'text-rose-400'
            }`}
          >
            {formatUZS(totals.netProfit)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Avtomatik + qo&apos;lda yozuvlar</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Add Entry + Interactive Calculator */}
        <div className="space-y-5 lg:col-span-5">
          {/* Add Kirim / Chiqim Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4 space-y-3.5"
          >
            <h3 className="font-display text-base font-bold text-white">
              Kirim / Chiqim yozish
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleTypeSwitch('kirim')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                  entryType === 'kirim'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <ArrowDownLeft className="h-4 w-4" />
                <span>Kirim (+)</span>
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('chiqim')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                  entryType === 'chiqim'
                    ? 'bg-rose-500 text-white'
                    : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <ArrowUpRight className="h-4 w-4" />
                <span>Chiqim (-)</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Kategoriya</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                >
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">To&apos;lov turi</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as 'naqd' | 'karta')}
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                >
                  <option value="naqd">Naqd pul</option>
                  <option value="karta">Plastik karta</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Summa (so&apos;m) *</label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="150000"
                className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Izoh</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Masalan: Ijara to'lovi yoki qo'shimcha tushum"
                className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-xs font-extrabold text-slate-950 transition hover:brightness-105 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>{submitting ? 'Saqlanmoqda...' : "Ro'yxatga qo'shish"}</span>
            </button>
          </form>

          {/* Interactive Kirim-Chiqim & Foyda Hisoblagich (Calculator) */}
          <div className="rounded-2xl border border-cyan-500/20 bg-[#11172a]/90 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-cyan-400" />
              <h3 className="font-display text-sm font-bold text-white">
                Tezkor Foyda va Chiqim Hisoblagichi
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-400">Tannarx (1 dona)</label>
                <input
                  type="number"
                  value={calcCost}
                  onChange={(e) => setCalcCost(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Sotuv narxi</label>
                <input
                  type="number"
                  value={calcSell}
                  onChange={(e) => setCalcSell(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Sotish rejasi (dona)</label>
                <input
                  type="number"
                  value={calcQty}
                  onChange={(e) => setCalcQty(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Qo&apos;shimcha chiqim</label>
                <input
                  type="number"
                  value={calcOverhead}
                  onChange={(e) => setCalcOverhead(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-white/10 bg-slate-950/70 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Ustama / Marja:</span>
                <span className="font-mono font-bold text-cyan-300 tabular-nums">
                  +{calcResult.markupPct}% ({calcResult.marginPct}% marja)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Yalpi foyda:</span>
                <span className="font-mono font-semibold text-white tabular-nums">
                  {formatUZS(calcResult.grossProfit)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Zararsizlik nuqtasi:</span>
                <span className="font-mono text-amber-300 tabular-nums">
                  {calcResult.breakEvenUnits} dona sotuv
                </span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-1.5">
                <span className="font-semibold text-white">Sof foyda (chiqimdan keyin):</span>
                <span
                  className={`font-mono font-extrabold tabular-nums ${
                    calcResult.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatUZS(calcResult.netProfit)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Kirim-Chiqim History */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                Kirim-Chiqim Tarixi
              </h3>
              <div className="flex items-center gap-1 rounded-xl bg-slate-950/80 p-1">
                {(['all', 'kirim', 'chiqim'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilterType(tab)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      filterType === tab
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab === 'all' ? 'Barchasi' : tab === 'kirim' ? 'Kirim' : 'Chiqim'}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 divide-y divide-white/5">
              {filtered.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Hozircha kirim-chiqim yozuvlari mavjud emas.
                </div>
              ) : (
                filtered.map((entry) => {
                  const isKirim = entry.type === 'kirim';
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isKirim
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-rose-500/15 text-rose-400'
                          }`}
                        >
                          {isKirim ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-white">
                            {entry.description}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                            <span>{entry.category}</span>
                            <span>·</span>
                            <span>{entry.paymentMethod === 'karta' ? 'Karta' : 'Naqd'}</span>
                            <span>·</span>
                            <span className="font-mono tabular-nums">
                              {formatDateTime(entry.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono text-sm font-bold tabular-nums ${
                            isKirim ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isKirim ? '+' : '-'}
                          {formatUZS(entry.amount)}
                        </span>
                        {!entry.refReceipt && (
                          <button
                            type="button"
                            onClick={() => void onDeleteEntry(entry.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                            aria-label="O'chirish"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
