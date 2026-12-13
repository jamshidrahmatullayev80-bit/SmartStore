import React from 'react';
import { Printer, Sparkles, Zap } from 'lucide-react';
import type { Product } from '../types';
import { formatUZS } from '../utils/format';

export type AppTab = 'kassa' | 'products' | 'ledger' | 'debtors' | 'reports' | 'promo';

interface PromoReelsViewProps {
  products: Product[];
  onNavigate: (tab: AppTab) => void;
  onOpenBotModal: () => void;
}

const FEATURES = [
  { icon: '📦', title: 'Mahsulotlar', desc: "Shtrix-kod bilan qo'shish, qoldiqni kuzatish" },
  { icon: '🛒', title: 'Kassa', desc: '60 FPS kamera, tezkor skaner, fonar' },
  { icon: '🧾', title: 'Sotuvlar', desc: 'Cheklar tarixi, PDF formatda yuklash' },
  { icon: '💳', title: 'Qarzdorlar', desc: "Ism, telefon, to'lov qabul qilish" },
  { icon: '🗄️', title: 'Database', desc: "Har kim o'z bazasini yaratadi, parol bilan himoyalangan" },
  { icon: '📈', title: 'Hisobotlar', desc: 'Kunlik, haftalik, oylik statistika' },
];

export const PromoReelsView: React.FC<PromoReelsViewProps> = ({
  products,
  onNavigate,
  onOpenBotModal,
}) => {
  const previewProducts = products.slice(0, 3);
  const previewTotal = previewProducts.reduce((s, p) => s + p.sellPrice, 0);

  return (
    <div className="flex flex-col items-center gap-6 py-2">
      {/* Action Bar above 9:16 Reels Canvas */}
      <div className="flex w-full max-w-[430px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#11172a]/90 px-4 py-3">
        <div>
          <h2 className="font-display text-sm font-bold text-white">
            9:16 Instagram Reels Promo Banner
          </h2>
          <p className="text-[11px] text-slate-400">
            Interaktiv 3D mahsulot taqdimot posteri
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenBotModal}
            className="min-h-[38px] rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            Telegram Bot
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Chop etish</span>
          </button>
        </div>
      </div>

      {/* 9:16 Vertical Reels Poster */}
      <div className="relative w-full max-w-[420px] overflow-hidden rounded-[34px] border border-white/20 bg-gradient-to-b from-[#0a0e1a] via-[#1b1740] to-[#764ba2] shadow-[0_30px_90px_rgba(118,75,162,0.45)]">
        {/* Generated Volumetric Backdrop */}
        <img
          src="/src/assets/images/smartstore_reels_backdrop_1797167831768.jpg"
          alt="SmartStore POS 3D foni"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 mix-blend-screen"
        />

        {/* Subtle Dark Contrast Scrim */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0a0e1a]/75 via-[#0a0e1a]/45 to-[#0a0e1a]/85" />

        <div className="relative z-10 flex flex-col items-center px-5 pb-7 pt-8 text-center">
          {/* Top Title */}
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
            SmartStore{' '}
            <span className="bg-gradient-to-r from-cyan-300 via-teal-300 to-emerald-400 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(34,211,238,0.5)]">
              POS
            </span>
          </h1>
          <p className="mt-1.5 text-sm font-medium text-slate-200">
            Professional do&apos;kon boshqaruvi tizimi
          </p>

          {/* Center Hero 3D Shop Icon */}
          <div className="relative mt-5 flex items-center justify-center">
            <div className="pointer-events-none absolute h-36 w-36 rounded-full bg-cyan-400/25 blur-2xl" />
            <div className="relative h-36 w-36 overflow-hidden rounded-3xl border border-cyan-300/40 bg-[#0d1326]/70 shadow-[0_0_40px_rgba(34,211,238,0.35)]">
              <img
                src="/src/assets/images/smartstore_3d_shop_hero_1797167829512.jpg"
                alt="SmartStore POS 3D do'kon belgisi"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Tilted Realistic iPhone Mockup */}
          <div className="relative -mt-3 mb-5 w-[250px] [transform:perspective(900px)_rotateX(8deg)_rotateY(-7deg)_rotateZ(-2deg)] transition-transform duration-300 hover:[transform:perspective(900px)_rotateX(0deg)_rotateY(0deg)_rotateZ(0deg)]">
            <div className="rounded-[28px] border-[3px] border-slate-300/35 bg-[#090d1a] p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
              {/* Dynamic Island */}
              <div className="mx-auto mb-2 h-3.5 w-16 rounded-full bg-black border border-white/10" />

              {/* App Screen Inside Phone */}
              <div className="space-y-2 rounded-2xl bg-[#0e1528] p-2.5 text-left">
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="rounded-lg border border-white/10 bg-white/5 p-1.5">
                    <div className="text-[9px] text-slate-400">Mahsulotlar</div>
                    <div className="font-mono text-[11px] font-bold text-cyan-300 tabular-nums">
                      {products.length} ta
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-white/5 p-1.5">
                    <div className="text-[9px] text-slate-400">Tanlangan</div>
                    <div className="font-mono text-[11px] font-bold text-emerald-400 tabular-nums">
                      {formatUZS(previewTotal)}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  {previewProducts.length === 0 ? (
                    <div className="rounded-lg bg-slate-950/70 px-2 py-2 text-center text-[10px] text-slate-400">
                      Mahsulotlar qo&apos;shilmagan (0)
                    </div>
                  ) : (
                    previewProducts.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-lg bg-slate-950/70 px-2 py-1 text-[10px]"
                      >
                        <span className="truncate text-slate-200">{item.name}</span>
                        <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                          {formatUZS(item.sellPrice)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('kassa')}
                  className="flex w-full items-center justify-between rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 px-3 py-2 text-[11px] font-extrabold text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.5)]"
                >
                  <span>JAMI</span>
                  <span className="font-mono tabular-nums">{formatUZS(previewTotal)}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Middle Info Box (Frosted Glass Card) */}
          <div className="w-full rounded-2xl border border-white/15 bg-[#0b1022]/75 p-4 text-left backdrop-blur-xl shadow-xl">
            <div className="mb-2.5 flex items-center gap-1.5 font-display text-xs font-extrabold tracking-wide text-cyan-300">
              <Zap className="h-4 w-4 text-emerald-400" />
              <span>IMKONIYATLAR:</span>
            </div>
            <div className="space-y-2 text-[12px] leading-snug text-slate-100">
              {FEATURES.map((f) => (
                <div key={f.title} className="flex items-start gap-2">
                  <span className="shrink-0 text-sm" aria-hidden="true">
                    {f.icon}
                  </span>
                  <p>
                    <strong className="font-semibold text-white">{f.title}</strong> —{' '}
                    <span className="text-slate-300">{f.desc}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Glowing Action Buttons */}
          <div className="mt-4 grid w-full grid-cols-4 gap-1.5">
            {(
              [
                { label: 'Mahsulotlar', tab: 'products' },
                { label: 'Kassa', tab: 'kassa' },
                { label: 'Sotuvlar', tab: 'reports' },
                { label: 'Qarzdorlar', tab: 'debtors' },
              ] as Array<{ label: string; tab: AppTab }>
            ).map((btn) => (
              <button
                key={btn.tab}
                type="button"
                onClick={() => onNavigate(btn.tab)}
                className="min-h-[36px] rounded-full border border-cyan-400/50 bg-cyan-500/10 px-1.5 text-[10px] font-semibold text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.2)] transition hover:bg-cyan-400/25 truncate"
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Big Call-to-Action Button */}
          <button
            type="button"
            onClick={() => onNavigate('kassa')}
            className="mt-4 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 via-green-400 to-cyan-400 px-6 font-display text-sm font-extrabold tracking-wide text-slate-950 shadow-[0_0_32px_rgba(16,185,129,0.55)] transition hover:brightness-105 active:scale-[0.98]"
          >
            <Zap className="h-5 w-5 fill-slate-950" />
            <span>HOZIR SINAB KO&apos;RING</span>
          </button>

          {/* Bottom Centered Text */}
          <div className="mt-4 space-y-1 text-center text-xs text-white/90">
            <div className="flex items-center justify-center gap-1.5 font-semibold">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              <span>100% BEPUL · Tez · Xavfsiz</span>
            </div>
            <div className="text-[11px] font-medium text-cyan-200">⚡ Link bio&apos;da</div>
          </div>
        </div>
      </div>
    </div>
  );
};
