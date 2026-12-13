import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Bot,
  CreditCard,
  Database,
  LogOut,
  Package,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { BotTokenModal } from './components/BotTokenModal';
import { DebtorsView } from './components/DebtorsView';
import { KassaView } from './components/KassaView';
import { LedgerView } from './components/LedgerView';
import { ProductsView } from './components/ProductsView';
import { PromoReelsView, type AppTab } from './components/PromoReelsView';
import { ReceiptModal } from './components/ReceiptModal';
import { ReportsView } from './components/ReportsView';
import { StoreAuthModal } from './components/StoreAuthModal';
import type {
  LedgerType,
  PaymentMethod,
  Product,
  Sale,
  StoreSnapshot,
  TelegramBotStatus,
} from './types';

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
        initData?: string;
      };
    };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('kassa');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<StoreSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const [activeReceipt, setActiveReceipt] = useState<Sale | null>(null);
  const [botModalOpen, setBotModalOpen] = useState(false);
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [botBannerDismissed, setBotBannerDismissed] = useState(false);
  const [isTelegramMiniApp, setIsTelegramMiniApp] = useState(false);

  const [botStatus, setBotStatus] = useState<
    TelegramBotStatus & { suggestedWebAppUrl?: string }
  >({
    connected: false,
    botUsername: null,
    botName: null,
    tokenHint: null,
    webAppUrl: null,
    menuButtonSet: false,
    startedUsersCount: 0,
    lastError: null,
    source: null,
  });

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}, tokenOverride?: string): Promise<T> => {
      const tokenToUse = tokenOverride ?? authToken;
      const headers = new Headers(options.headers);
      headers.set('Content-Type', 'application/json');
      if (tokenToUse) {
        headers.set('Authorization', `Bearer ${tokenToUse}`);
      }
      const res = await fetch(url, { ...options, headers });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Server xatosi');
      }
      return data as T;
    },
    [authToken]
  );

  const refreshBotStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/telegram/status');
      if (res.ok) {
        const data = (await res.json()) as TelegramBotStatus & { suggestedWebAppUrl?: string };
        setBotStatus(data);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
      tg.setHeaderColor?.('#0a0e1a');
      tg.setBackgroundColor?.('#0a0e1a');
      if (tg.initData && tg.initData.length > 0) {
        setIsTelegramMiniApp(true);
      }
    }

    async function bootstrap() {
      try {
        setBootError(null);
        await refreshBotStatus();
      } catch (err) {
        setBootError(err instanceof Error ? err.message : 'Ilovani yuklashda xatolik');
      } finally {
        setLoading(false);
      }
    }
    void bootstrap();
  }, [refreshBotStatus]);

  // Store Auth Handlers
  const handleRegisterStore = async (payload: {
    name: string;
    slug: string;
    password: string;
    ownerName: string;
    phone: string;
    address: string;
  }) => {
    const data = await apiFetch<{ token: string; snapshot: StoreSnapshot }>(
      '/api/stores/register',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    setAuthToken(data.token);
    setSnapshot(data.snapshot);
    setActiveTab('kassa');
  };

  const handleLoginStore = async (slug: string, password: string) => {
    const data = await apiFetch<{ token: string; snapshot: StoreSnapshot }>(
      '/api/stores/login',
      { method: 'POST', body: JSON.stringify({ slug, password }) }
    );
    setAuthToken(data.token);
    setSnapshot(data.snapshot);
    setActiveTab('kassa');
  };

  const handleLogoutStore = () => {
    setAuthToken(null);
    setSnapshot(null);
    setActiveReceipt(null);
    setStoreModalOpen(false);
  };

  // POS & Store Data Handlers
  const handleCheckout = async (payload: {
    items: Array<{ productId: string; qty: number }>;
    discount: number;
    paymentMethod: PaymentMethod;
    paidAmount: number;
    customerId?: string;
    newCustomerName?: string;
    newCustomerPhone?: string;
  }): Promise<Sale> => {
    const res = await apiFetch<{ sale: Sale; snapshot: StoreSnapshot }>('/api/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot(res.snapshot);
    return res.sale;
  };

  const handleSaveProduct = async (
    payload: Omit<Product, 'id' | 'updatedAt'> & { id?: string }
  ) => {
    const nextSnapshot = await apiFetch<StoreSnapshot>('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot(nextSnapshot);
  };

  const handleDeleteProduct = async (id: string) => {
    const nextSnapshot = await apiFetch<StoreSnapshot>(`/api/products/${id}`, {
      method: 'DELETE',
    });
    setSnapshot(nextSnapshot);
  };

  const handleAddLedger = async (payload: {
    type: LedgerType;
    category: string;
    amount: number;
    description: string;
    paymentMethod: 'naqd' | 'karta';
  }) => {
    const nextSnapshot = await apiFetch<StoreSnapshot>('/api/ledger', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot(nextSnapshot);
  };

  const handleDeleteLedger = async (id: string) => {
    const nextSnapshot = await apiFetch<StoreSnapshot>(`/api/ledger/${id}`, {
      method: 'DELETE',
    });
    setSnapshot(nextSnapshot);
  };

  const handleCreateDebtor = async (payload: {
    name: string;
    phone: string;
    note?: string;
    initialDebt?: number;
  }) => {
    const nextSnapshot = await apiFetch<StoreSnapshot>('/api/debtors', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot(nextSnapshot);
  };

  const handleRecordPayment = async (
    debtorId: string,
    payload: { amount: number; paymentMethod: 'naqd' | 'karta'; note?: string }
  ) => {
    const nextSnapshot = await apiFetch<StoreSnapshot>(`/api/debtors/${debtorId}/pay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setSnapshot(nextSnapshot);
  };

  // Telegram Bot Handlers
  const handleConnectBot = async (token: string, webAppUrl?: string) => {
    const nextStatus = await apiFetch<TelegramBotStatus>(
      '/api/telegram/connect',
      { method: 'POST', body: JSON.stringify({ token, webAppUrl }) }
    );
    setBotStatus(nextStatus);
  };

  const handleUpdateBotUrl = async (webAppUrl: string) => {
    const nextStatus = await apiFetch<TelegramBotStatus>(
      '/api/telegram/update-url',
      { method: 'POST', body: JSON.stringify({ webAppUrl }) }
    );
    setBotStatus(nextStatus);
  };

  const handleDisconnectBot = async () => {
    const nextStatus = await apiFetch<TelegramBotStatus>(
      '/api/telegram/disconnect',
      { method: 'POST' }
    );
    setBotStatus(nextStatus);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0a0e1a] text-slate-300">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
          <p className="mt-3 text-sm font-medium">SmartStore POS yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0a0e1a] p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-rose-500/30 bg-[#11172a] p-6">
          <h2 className="font-display text-lg font-bold text-white">Ulanish xatosi</h2>
          <p className="mt-2 text-xs text-rose-300">{bootError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 min-h-[44px] rounded-xl bg-cyan-500 px-5 text-xs font-bold text-slate-950"
          >
            Qayta urinish
          </button>
        </div>
      </div>
    );
  }

  if (!authToken || !snapshot) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center overflow-y-auto overscroll-contain bg-[#0a0e1a] p-4 text-slate-100">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-40 left-1/4 h-[420px] w-[420px] rounded-full bg-[#764ba2]/20 blur-[140px]" />
          <div className="absolute bottom-0 right-1/4 h-[360px] w-[360px] rounded-full bg-cyan-500/10 blur-[130px]" />
        </div>

        <div className="relative z-10 my-auto flex w-full max-w-md flex-col items-center py-2">
          <div className="mb-5 text-center">
            <div className="font-display text-3xl font-extrabold tracking-tight text-white">
              SmartStore{' '}
              <span className="bg-gradient-to-r from-cyan-300 to-emerald-400 bg-clip-text text-transparent">
                POS
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Professional do&apos;kon boshqaruvi tizimi
              {botStatus.connected && botStatus.botUsername
                ? ` · Bot: @${botStatus.botUsername}`
                : ''}
            </p>
          </div>

          <div className="w-full">
            <StoreAuthModal
              open={true}
              embedded={true}
              onRegisterStore={handleRegisterStore}
              onLoginStore={handleLoginStore}
            />
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'kassa', label: 'Kassa', icon: ShoppingCart },
    { id: 'products', label: 'Mahsulotlar', icon: Package },
    { id: 'ledger', label: 'Kirim-Chiqim', icon: ArrowLeftRight },
    { id: 'debtors', label: 'Qarzdorlar', icon: CreditCard },
    { id: 'reports', label: 'Hisobotlar', icon: BarChart3 },
  ];

  return (
    <div className="relative min-h-dvh bg-[#0a0e1a] text-slate-100 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-8">
      {/* Ambient Royal Purple + Cyan Volumetric Backdrop Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-[420px] w-[420px] rounded-full bg-[#764ba2]/20 blur-[140px]" />
        <div className="absolute top-1/3 right-0 h-[360px] w-[360px] rounded-full bg-cyan-500/10 blur-[130px]" />
      </div>

      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0a0e1a]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-3.5 sm:px-6">
          {/* Zone 1: Brand Wordmark (single-line) */}
          <button
            type="button"
            onClick={() => setActiveTab('kassa')}
            className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SmartStore{' '}
            <span className="bg-gradient-to-r from-cyan-300 to-emerald-400 bg-clip-text text-transparent">
              POS
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.id
                    ? 'text-white underline decoration-cyan-400 decoration-2 underline-offset-8'
                    : 'hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveTab('promo')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'promo'
                  ? 'text-cyan-300 underline decoration-cyan-400 decoration-2 underline-offset-8'
                  : 'hover:text-cyan-200'
              }`}
            >
              Reels 9:16
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setBotModalOpen(true)}
              className="flex min-h-[38px] sm:min-h-[40px] max-w-[155px] sm:max-w-none items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 sm:px-4 text-xs font-extrabold text-slate-950 shadow-md shadow-cyan-500/20 transition hover:brightness-105 whitespace-nowrap shrink-0"
            >
              <Bot className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {botStatus.connected ? `@${botStatus.botUsername}` : 'Bot Token'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative mx-auto max-w-7xl px-4 pt-4 sm:px-6">
        {/* Workspace Utility Strip (Store Database Switcher + Logout) */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#11172a]/75 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-300">
            <span className="font-semibold text-white">{snapshot.store.name}</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono text-slate-400">ID: {snapshot.store.slug}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'promo' ? 'kassa' : 'promo')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-200 hover:bg-white/10 md:hidden"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              <span>{activeTab === 'promo' ? 'Kassaga' : '9:16 Promo'}</span>
            </button>

            <button
              type="button"
              onClick={() => setStoreModalOpen(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-semibold text-cyan-200 transition hover:bg-white/10"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Baza almashtirish</span>
            </button>

            <button
              type="button"
              onClick={handleLogoutStore}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Chiqish</span>
            </button>
          </div>
        </div>

        {/* Inline Non-Blocking Bot Token Quick Connect Bar (hidden inside Telegram Mini App or once connected/dismissed) */}
        {!botStatus.connected && !isTelegramMiniApp && !botBannerDismissed && (
          <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-cyan-400/30 bg-gradient-to-r from-cyan-500/10 via-[#131c36] to-[#764ba2]/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  Telegram Botni ulashga tayyor
                </div>
                <div className="text-[11px] text-slate-300">
                  Bot Tokenni kiriting — bot ichida &ldquo;Ilovani ochish&rdquo; tugmasi saytni
                  birdaniga ochadi.
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setBotModalOpen(true)}
                className="min-h-[40px] rounded-xl bg-cyan-400 px-4 text-xs font-extrabold text-slate-950 hover:bg-cyan-300 whitespace-nowrap"
              >
                Bot Token kiritish
              </button>
              <button
                type="button"
                onClick={() => setBotBannerDismissed(true)}
                className="min-h-[40px] rounded-xl px-3 text-xs font-medium text-slate-400 hover:bg-white/5 hover:text-white"
              >
                Yopish
              </button>
            </div>
          </div>
        )}

        {/* Active Module Content */}
        {activeTab === 'kassa' && (
          <KassaView
            products={snapshot.products}
            debtors={snapshot.debtors}
            onCheckout={handleCheckout}
            onSaleSuccess={(sale) => setActiveReceipt(sale)}
            onGoToProducts={() => setActiveTab('products')}
          />
        )}

        {activeTab === 'products' && (
          <ProductsView
            products={snapshot.products}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
          />
        )}

        {activeTab === 'ledger' && (
          <LedgerView
            ledger={snapshot.ledger}
            onAddEntry={handleAddLedger}
            onDeleteEntry={handleDeleteLedger}
          />
        )}

        {activeTab === 'debtors' && (
          <DebtorsView
            debtors={snapshot.debtors}
            onCreateDebtor={handleCreateDebtor}
            onRecordPayment={handleRecordPayment}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            sales={snapshot.sales}
            ledger={snapshot.ledger}
            onOpenReceipt={(sale) => setActiveReceipt(sale)}
          />
        )}

        {activeTab === 'promo' && (
          <PromoReelsView
            products={snapshot.products}
            onNavigate={(tab) => setActiveTab(tab)}
            onOpenBotModal={() => setBotModalOpen(true)}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb Navigation (<= 15% viewport height) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#0a0e1a]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        <div className="grid h-16 grid-cols-5 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const shortLabel =
              item.id === 'products'
                ? 'Tovarlar'
                : item.id === 'ledger'
                ? 'Kirim'
                : item.id === 'debtors'
                ? 'Qarz'
                : item.id === 'reports'
                ? 'Hisobot'
                : item.label;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition ${
                  active ? 'text-cyan-300' : 'text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium tracking-tight leading-tight">
                  {shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <ReceiptModal
        sale={activeReceipt}
        store={snapshot.store}
        onClose={() => setActiveReceipt(null)}
      />

      <BotTokenModal
        open={botModalOpen}
        status={botStatus}
        onClose={() => setBotModalOpen(false)}
        onConnect={handleConnectBot}
        onUpdateUrl={handleUpdateBotUrl}
        onDisconnect={handleDisconnectBot}
      />

      <StoreAuthModal
        open={storeModalOpen}
        currentStore={snapshot.store}
        onClose={() => setStoreModalOpen(false)}
        onRegisterStore={handleRegisterStore}
        onLoginStore={handleLoginStore}
      />
    </div>
  );
}
