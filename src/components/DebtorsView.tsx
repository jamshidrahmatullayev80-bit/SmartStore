import React, { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Phone, Plus, Search, UserCheck, Users, X } from 'lucide-react';
import type { Debtor } from '../types';
import { formatDateTime, formatUZS } from '../utils/format';

interface DebtorsViewProps {
  debtors: Debtor[];
  onCreateDebtor: (payload: {
    name: string;
    phone: string;
    note?: string;
    initialDebt?: number;
  }) => Promise<void>;
  onRecordPayment: (
    debtorId: string,
    payload: { amount: number; paymentMethod: 'naqd' | 'karta'; note?: string }
  ) => Promise<void>;
}

export const DebtorsView: React.FC<DebtorsViewProps> = ({
  debtors,
  onCreateDebtor,
  onRecordPayment,
}) => {
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [payingDebtor, setPayingDebtor] = useState<Debtor | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Add debtor form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [initialDebt, setInitialDebt] = useState('');

  // Payment form
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'naqd' | 'karta'>('naqd');
  const [payNote, setPayNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalReceivable = useMemo(
    () => debtors.reduce((sum, d) => sum + d.totalDebt, 0),
    [debtors]
  );

  const activeDebtorsCount = useMemo(
    () => debtors.filter((d) => d.totalDebt > 0).length,
    [debtors]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return debtors;
    return debtors.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.phone.toLowerCase().includes(q)
    );
  }, [debtors, search]);

  const handleAddDebtor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onCreateDebtor({
        name,
        phone,
        note,
        initialDebt: Number(initialDebt) || 0,
      });
      setName('');
      setPhone('');
      setNote('');
      setInitialDebt('');
      setAddOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setSaving(false);
    }
  };

  const openPayment = (d: Debtor) => {
    setPayingDebtor(d);
    setPayAmount(String(d.totalDebt));
    setPayMethod('naqd');
    setPayNote('');
    setError(null);
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDebtor) return;
    setError(null);
    setSaving(true);
    try {
      await onRecordPayment(payingDebtor.id, {
        amount: Number(payAmount) || 0,
        paymentMethod: payMethod,
        note: payNote,
      });
      setPayingDebtor(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "To'lovda xatolik");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-amber-500/25 bg-[#11172a]/90 p-4">
          <div className="text-xs font-medium text-slate-400">Jami olinadigan qarzlar</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {formatUZS(totalReceivable)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
          <div className="text-xs font-medium text-slate-400">Faol qarzdorlar soni</div>
          <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
            {activeDebtorsCount} / {debtors.length} kishi
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#11172a]/90 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Qarzdor ismi yoki telefon raqami..."
            className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/80 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setAddOpen(true);
          }}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Qarzdor qo&apos;shish</span>
        </button>
      </div>

      {/* Debtors List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-500" />
          <p className="mt-3 text-sm text-slate-400">Qarzdorlar ro&apos;yxati bo&apos;sh.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((d) => {
            const expanded = expandedId === d.id;
            const settled = d.totalDebt === 0;
            return (
              <div
                key={d.id}
                className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4 transition hover:border-white/20"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-display text-base font-bold text-white">{d.name}</h4>
                    {d.phone && (
                      <a
                        href={`tel:${d.phone.replace(/\s+/g, '')}`}
                        className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs text-cyan-300 hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>{d.phone}</span>
                      </a>
                    )}
                    {d.note && <p className="mt-1 text-xs text-slate-400">{d.note}</p>}
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">Qoldiq qarz</div>
                    <div
                      className={`font-mono text-lg font-extrabold tabular-nums ${
                        settled ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {formatUZS(d.totalDebt)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : d.id)}
                    className="min-h-[38px] rounded-xl px-3 text-xs font-medium text-slate-300 hover:bg-white/5"
                  >
                    {expanded ? 'Tarixni yopish' : `Tarix (${d.transactions.length})`}
                  </button>

                  {settled ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>To&apos;liq yopilgan</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openPayment(d)}
                      className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 whitespace-nowrap"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>To&apos;lov qabul qilish</span>
                    </button>
                  )}
                </div>

                {expanded && (
                  <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
                    {d.transactions.length === 0 ? (
                      <div className="text-xs text-slate-500">Harakatlar yo&apos;q</div>
                    ) : (
                      d.transactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-medium text-slate-200">{tx.note}</div>
                            <div className="font-mono text-[10px] text-slate-500">
                              {formatDateTime(tx.createdAt)}
                            </div>
                          </div>
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              tx.type === 'payment' ? 'text-emerald-400' : 'text-amber-400'
                            }`}
                          >
                            {tx.type === 'payment' ? '-' : '+'}
                            {formatUZS(tx.amount)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Debtor Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0f1629] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-white">Yangi qarzdor</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddDebtor} className="space-y-3 p-5">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Mijoz ismi *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masalan: Azizbek Alimov"
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Telefon raqami</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 90 123 45 67"
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Boshlang&apos;ich qarz (so&apos;m)
                </label>
                <input
                  type="number"
                  min={0}
                  value={initialDebt}
                  onChange={(e) => setInitialDebt(e.target.value)}
                  placeholder="0"
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Izoh</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Qo'shimcha ma'lumot..."
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {error}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="min-h-[44px] rounded-xl border border-white/10 px-4 text-xs font-semibold text-slate-300 hover:bg-white/5"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-xl bg-emerald-500 px-5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {payingDebtor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0f1629] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-cyan-400" />
                <h3 className="font-display text-base font-bold text-white">
                  Qarz to&apos;lovini qabul qilish
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPayingDebtor(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handlePaySubmit} className="space-y-3.5 p-5">
              <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3 text-xs">
                <div className="text-slate-400">Mijoz: {payingDebtor.name}</div>
                <div className="mt-1 font-mono text-base font-bold text-amber-400 tabular-nums">
                  Joriy qarz: {formatUZS(payingDebtor.totalDebt)}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">To&apos;lov summasi *</label>
                <input
                  type="number"
                  min={1}
                  max={payingDebtor.totalDebt}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['naqd', 'karta'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMethod(m)}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold transition ${
                      payMethod === m
                        ? 'border border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                        : 'border border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {m === 'naqd' ? 'Naqd pul' : 'Plastik karta'}
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Izoh</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Masalan: Qisman to'lov"
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingDebtor(null)}
                  className="min-h-[44px] rounded-xl border border-white/10 px-4 text-xs font-semibold text-slate-300 hover:bg-white/5"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-xl bg-emerald-500 px-5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  Tasdiqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
