import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  PowerOff,
  Send,
  Server,
  X,
} from 'lucide-react';
import type { TelegramBotStatus } from '../types';

interface BotTokenModalProps {
  open: boolean;
  status: TelegramBotStatus;
  onClose: () => void;
  onConnect: (token: string, webAppUrl?: string) => Promise<void>;
  onUpdateUrl: (webAppUrl: string) => Promise<void>;
  onDisconnect: () => Promise<void>;
}

export const BotTokenModal: React.FC<BotTokenModalProps> = ({
  open,
  status,
  onClose,
  onConnect,
  onUpdateUrl,
  onDisconnect,
}) => {
  const [tokenInput, setTokenInput] = useState('');
  const [webAppUrlInput, setWebAppUrlInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [renderGuideOpen, setRenderGuideOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setWebAppUrlInput(status.webAppUrl || status.suggestedWebAppUrl || window.location.origin);
      setError(null);
    }
  }, [open, status.webAppUrl, status.suggestedWebAppUrl]);

  if (!open) return null;

  const activeUrl = webAppUrlInput.trim() || status.webAppUrl || status.suggestedWebAppUrl || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!tokenInput.trim()) {
      setError('Iltimos, @BotFather dan olingan Bot Tokenni kiriting');
      return;
    }
    setLoading(true);
    try {
      await onConnect(tokenInput.trim(), activeUrl);
      setTokenInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Botni ulashda xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateUrl = async () => {
    setError(null);
    setLoading(true);
    try {
      await onUpdateUrl(activeUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Havolani yangilashda xatolik');
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setLoading(true);
    setError(null);
    try {
      await onDisconnect();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Uzishda xatolik');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(activeUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-cyan-400/25 bg-[#0f1629] shadow-[0_24px_80px_rgba(6,182,212,0.22)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Telegram Bot Token Ulash
              </h3>
              <p className="text-xs text-slate-400">
                Bot ichida &ldquo;Ilovani ochish&rdquo; tugmasi saytni birdaniga ochadi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Why Telegram WebApp shows blank / Google Login & Own Server explanation */}
          {status.notPublishedYet ? (
            <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3.5 text-xs text-amber-100">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="space-y-1.5 leading-relaxed">
                  <div className="font-bold text-amber-200">
                    Nega botda bo&apos;sh oyna chiqyapti? (404 — Hali joylanmagan)
                  </div>
                  <p className="text-amber-100/90">
                    Hozirgi <span className="font-mono">ais-pre-...</span> manzili hali AI
                    Studio&apos;dan <strong>Deploy / Share</strong> qilinmagani uchun 404
                    qaytarmoqda.
                  </p>
                  <p className="text-amber-100/90">
                    <strong>O&apos;z serveringizga qo&apos;ysangiz:</strong> VPS, Cloud Run,
                    Render yoki Railway serverga joylab, pastdagi{' '}
                    <strong>Ilova manzili</strong>ga o&apos;z domeningizni yozing —{' '}
                    <strong>Google akkaunt UMUMAN SO&apos;RAMAYDI</strong> va Telegramda
                    birdaniga ishlaydi!
                  </p>
                </div>
              </div>
            </div>
          ) : status.requiresGoogleLogin ? (
            <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3.5 text-xs text-amber-100">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="space-y-1.5 leading-relaxed">
                  <div className="font-bold text-amber-200">
                    Google Login oynasi chiqmasligi uchun:
                  </div>
                  <p className="text-amber-100/90">
                    AI Studio&apos;da <strong>Share → Anyone with the link (Public)</strong>{' '}
                    qiling yoki ilovani o&apos;z serveringizga qo&apos;ying. O&apos;z serveringizda
                    Google akkaunt so&apos;ramaydi!
                  </p>
                </div>
              </div>
            </div>
          ) : status.publicAccessOk ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Ilova havolasi ochiq — Telegramda Google loginsiz ishlaydi!</span>
            </div>
          ) : null}

          {/* Current Connection Status */}
          {status.connected && status.botUsername ? (
            <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-emerald-300">
                    Bot faol va ulangan
                  </div>
                  <div className="mt-1 font-display text-lg font-bold text-white">
                    {status.botName} (@{status.botUsername})
                  </div>
                  {status.tokenHint && (
                    <div className="mt-0.5 font-mono text-[11px] text-slate-300">
                      Token: {status.tokenHint}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleDisconnect}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  <PowerOff className="h-3.5 w-3.5" />
                  <span>Uzish</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={`https://t.me/${status.botUsername}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  <Send className="h-4 w-4" />
                  <span>Telegramda botni ochish</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3.5 text-xs text-slate-300 leading-relaxed">
              <div className="mb-1 font-semibold text-white">Qanday ulanadi:</div>
              <ol className="list-inside list-decimal space-y-1 text-slate-400">
                <li>
                  Telegramda <span className="font-mono text-cyan-300">@BotFather</span> ga
                  kiring va <span className="font-mono text-slate-200">/newbot</span> yarating.
                </li>
                <li>Olingan HTTP API Tokenni quyidagi oynaga joylashtiring.</li>
                <li>
                  Tizim avtomatik ravishda bot menyusiga{' '}
                  <strong className="text-white">&ldquo;Ilovani ochish&rdquo;</strong> tugmasini
                  o&apos;rnatadi.
                </li>
              </ol>
            </div>
          )}

          {/* Editable WebApp URL */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Globe className="h-3.5 w-3.5 text-cyan-400" />
              <span>Ilova manzili (ochiq HTTPS havola)</span>
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={webAppUrlInput}
                onChange={(e) => setWebAppUrlInput(e.target.value)}
                placeholder="https://smartstore-baic.onrender.com"
                className="h-10 flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 font-mono text-[11px] text-cyan-200 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyUrl}
                className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 text-xs text-slate-200 hover:bg-white/10"
              >
                {copiedUrl ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              {status.connected && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleUpdateUrl}
                  className="h-10 shrink-0 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  Yangilash
                </button>
              )}
            </div>
          </div>

          {/* Token Input Form */}
          <form onSubmit={handleSubmit} className="space-y-3 border-t border-white/10 pt-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">
                Telegram Bot Token (@BotFather)
              </label>
              <div className="relative flex items-center">
                <input
                  type={showToken ? 'text' : 'password'}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="7123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="h-12 w-full rounded-xl border border-white/15 bg-slate-950 pl-4 pr-12 font-mono text-xs text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowToken(!showToken)}
                  className="absolute right-2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Tokenni ko'rsatish"
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {(error || status.lastError) && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error || status.lastError}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-xs font-extrabold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-105 disabled:opacity-50"
            >
              <Bot className="h-4 w-4" />
              <span>
                {loading
                  ? 'Tekshirilmoqda...'
                  : status.connected
                  ? 'Yangi token bilan yangilash'
                  : 'Botni ulash va ishga tushirish'}
              </span>
            </button>
          </form>

          {/* Render.com Deployment Guide */}
          <div className="border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => setRenderGuideOpen(!renderGuideOpen)}
              className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              <span className="flex items-center gap-2">
                <Server className="h-4 w-4 text-cyan-300" />
                <span>Render.com (GitHub + Free) ga joylash yo&apos;riqnomasi</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${renderGuideOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {renderGuideOpen && (
              <div className="mt-2.5 space-y-2.5 rounded-2xl border border-white/10 bg-slate-950/80 p-3.5 text-[11px] leading-relaxed text-slate-300">
                <ol className="list-inside list-decimal space-y-1">
                  <li>Kodni GitHub repozitoriyangizga yuklang (`render.yaml` fayli tayyor).</li>
                  <li>
                    Render Dashboard&apos;da <strong>+ New → Web Service</strong> bosing va
                    GitHub repozitoriyani ulang (<strong>Free</strong> tarif).
                  </li>
                  <li>Quyidagi buyruqlarni kiriting:</li>
                </ol>

                {[
                  {
                    id: 'build',
                    label: 'Build Command',
                    value: 'npm install --include=dev --legacy-peer-deps && npm run build',
                  },
                  {
                    id: 'start',
                    label: 'Start Command',
                    value: 'npm start',
                  },
                  {
                    id: 'health',
                    label: 'Health Check Path',
                    value: '/api/health',
                  },
                ].map((cmd) => (
                  <div
                    key={cmd.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d1426] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-400">{cmd.label}</div>
                      <div
                        translate="no"
                        className="notranslate truncate font-mono text-cyan-200"
                      >
                        {cmd.value}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(cmd.value);
                        setCopiedField(cmd.id);
                        setTimeout(() => setCopiedField(null), 1600);
                      }}
                      className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-white/20"
                    >
                      {copiedField === cmd.id ? 'Nusxalandi' : 'Nusxa'}
                    </button>
                  </div>
                ))}

                <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-2.5 text-slate-300">
                  <strong>Environment Variables:</strong> Render&apos;da{' '}
                  <span className="font-mono text-cyan-300">TELEGRAM_BOT_TOKEN</span> (tokeningiz)
                  va <span className="font-mono text-cyan-300">SESSION_SECRET</span> (istalgan
                  uzun matn) qo&apos;shing. Deploy tugagach bot{' '}
                  <span className="font-mono text-emerald-300">https://...onrender.com</span>{' '}
                  manziliga avtomatik ulanadi va Google login so&apos;ramaydi.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
