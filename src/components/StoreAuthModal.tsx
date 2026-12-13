import React, { useState } from 'react';
import { Database, KeyRound, Lock, PlusCircle, ShieldCheck, Store, X } from 'lucide-react';
import type { StorePublicInfo } from '../types';
import { ModalShell } from './ModalShell';

interface StoreAuthModalProps {
  open: boolean;
  embedded?: boolean;
  currentStore?: StorePublicInfo | null;
  onClose?: () => void;
  onRegisterStore: (payload: {
    name: string;
    slug: string;
    password: string;
    ownerName: string;
    phone: string;
    address: string;
  }) => Promise<void>;
  onLoginStore: (slug: string, password: string) => Promise<void>;
}

export const StoreAuthModal: React.FC<StoreAuthModalProps> = ({
  open,
  embedded = false,
  currentStore = null,
  onClose,
  onRegisterStore,
  onLoginStore,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [password, setPassword] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open && !embedded) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        await onRegisterStore({ name, slug, password, ownerName, phone, address });
      } else {
        await onLoginStore(slug, password);
      }
      if (onClose) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  };

  const cardContent = (
    <>
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-white">
              {embedded ? 'SmartStore POS — Bazaga kirish' : "Boshqa bazaga o'tish"}
            </h3>
            <p className="text-[11px] text-slate-400">
              {currentStore ? (
                <>
                  Joriy baza: <strong className="text-cyan-300">{currentStore.name}</strong>
                </>
              ) : (
                "Shaxsiy login va parol orqali himoyalangan do'kon bazasi"
              )}
            </p>
          </div>
        </div>
        {!embedded && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
              mode === 'login'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Bazamga kirish</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
              mode === 'register'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Yangi baza yaratish</span>
          </button>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-[11px] leading-relaxed text-slate-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            {mode === 'register'
              ? "Yangi baza 0 dan boshlanadi (hech qanday namuna ma'lumot qo'shilmaydi). Shu login va parolni tergan boshqa foydalanuvchi ham aynan shu bazaga ulanadi."
              : "Login va parol to'g'ri bo'lsa, o'zingizning alohida bazangiz ochiladi. Boshqa foydalanuvchilarning ma'lumotlari mutlaqo ko'rinmaydi."}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs text-slate-300">Do&apos;kon nomi *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masalan: Baraka Market"
                className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-slate-300">Baza logini (ID) *</label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
              placeholder="masalan: baraka_market"
              className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Parol *</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kamida 4 ta belgi"
                className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 pl-10 pr-3.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Egasi / Kassir</label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Ismingiz"
                    className="h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Telefon</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998 90 ..."
                    className="h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Manzil (chekda ko&apos;rinadi)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Shahar, ko'cha..."
                  className="h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-xs font-extrabold text-slate-950 hover:brightness-105 disabled:opacity-50"
          >
            <Store className="h-4 w-4" />
            <span>
              {loading
                ? 'Tekshirilmoqda...'
                : mode === 'register'
                ? 'Yangi bazani yaratish (0 dan)'
                : 'Bazaga kirish'}
            </span>
          </button>
        </form>
      </div>
    </>
  );

  if (embedded) {
    return (
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0f1629] shadow-2xl">
        {cardContent}
      </div>
    );
  }

  return (
    <ModalShell open={open} maxWidthClass="max-w-md">
      {cardContent}
    </ModalShell>
  );
};
