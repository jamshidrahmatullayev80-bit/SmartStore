import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Flashlight,
  Minus,
  Plus,
  ScanBarcode,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import type { Debtor, PaymentMethod, Product, Sale } from '../types';
import { formatUZS } from '../utils/format';

interface CartLine {
  product: Product;
  qty: number;
}

interface KassaViewProps {
  products: Product[];
  debtors: Debtor[];
  onCheckout: (payload: {
    items: Array<{ productId: string; qty: number }>;
    discount: number;
    paymentMethod: PaymentMethod;
    paidAmount: number;
    customerId?: string;
    newCustomerName?: string;
    newCustomerPhone?: string;
  }) => Promise<Sale>;
  onSaleSuccess: (sale: Sale) => void;
  onGoToProducts: () => void;
}

export const KassaView: React.FC<KassaViewProps> = ({
  products,
  debtors,
  onCheckout,
  onSaleSuccess,
  onGoToProducts,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Barchasi');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('naqd');
  const [paidInput, setPaidInput] = useState<string>('');
  const [selectedDebtorId, setSelectedDebtorId] = useState<string>('');
  const [newCustomerMode, setNewCustomerMode] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanToast, setScanToast] = useState<string | null>(null);

  // Camera scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(['Barchasi']);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catMatch = selectedCategory === 'Barchasi' || p.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q);
    });
  }, [products, search, selectedCategory]);

  const subtotal = useMemo(
    () => cart.reduce((acc, line) => acc + line.product.sellPrice * line.qty, 0),
    [cart]
  );
  const discountVal = Math.min(subtotal, Math.max(0, Math.round(Number(discount) || 0)));
  const total = Math.max(0, subtotal - discountVal);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      setError(`"${product.name}" omborda tugagan!`);
      return;
    }
    setError(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.qty + 1 > product.stock) {
          setError(`"${product.name}" dan faqat ${product.stock} ${product.unit} mavjud`);
          return prev;
        }
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setError(null);
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.product.id !== productId) return line;
          const next = line.qty + delta;
          if (next <= 0) return null;
          if (next > line.product.stock) {
            setError(`Maksimal qoldiq: ${line.product.stock} ${line.product.unit}`);
            return line;
          }
          return { ...line, qty: next };
        })
        .filter((x): x is CartLine => Boolean(x))
    );
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = search.trim();
    if (!code) return;
    const found = products.find((p) => p.barcode === code);
    if (found) {
      addToCart(found);
      setScanToast(`Qo'shildi: ${found.name}`);
      setSearch('');
      setTimeout(() => setScanToast(null), 1800);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setTorchOn(false);
  };

  useEffect(() => {
    if (!scannerOpen) {
      stopCamera();
      return;
    }
    let cancelled = false;
    let rafId = 0;

    async function startCamera() {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Brauzer kamera skanerini qo'llab-quvvatlamaydi. Shtrix-kodni qo'lda kiriting.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', frameRate: { ideal: 60 } },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts?: { formats: string[] }) => {
              detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
            };
          }
        ).BarcodeDetector;

        if (DetectorCtor && videoRef.current) {
          const detector = new DetectorCtor({
            formats: ['ean_13', 'ean_8', 'code_128', 'qr_code', 'upc_a'],
          });
          const tick = async () => {
            if (cancelled || !videoRef.current) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                const raw = codes[0].rawValue;
                const found = products.find((p) => p.barcode === raw);
                if (found) {
                  addToCart(found);
                  setScanToast(`Skanerlandi: ${found.name}`);
                  setScannerOpen(false);
                  setTimeout(() => setScanToast(null), 2000);
                  return;
                }
              }
            } catch {
              // ignore frame errors
            }
            rafId = requestAnimationFrame(tick);
          };
          rafId = requestAnimationFrame(tick);
        }
      } catch {
        setCameraError("Kamera ruxsati berilmadi yoki kamera topilmadi.");
      }
    }

    void startCamera();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [scannerOpen, products]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as unknown as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setCameraError("Ushbu qurilmada fonar (torch) qo'llab-quvvatlanmaydi.");
    }
  };

  const handleSimulateScan = () => {
    const available = products.filter((p) => p.stock > 0);
    if (available.length === 0) return;
    const pick = available[Math.floor(Math.random() * available.length)];
    addToCart(pick);
    setScanToast(`Skaner: ${pick.name} (${pick.barcode})`);
    setScannerOpen(false);
    setTimeout(() => setScanToast(null), 2000);
  };

  const handleFinalizeSale = async () => {
    if (cart.length === 0) return;
    setError(null);
    setSubmitting(true);
    try {
      const paid =
        paymentMethod === 'nasiya'
          ? Math.max(0, Math.round(Number(paidInput) || 0))
          : paymentMethod === 'aralash'
          ? Math.max(0, Math.round(Number(paidInput) || 0))
          : total;

      const sale = await onCheckout({
        items: cart.map((l) => ({ productId: l.product.id, qty: l.qty })),
        discount: discountVal,
        paymentMethod,
        paidAmount: paid,
        customerId: selectedDebtorId || undefined,
        newCustomerName: newCustomerMode ? newCustomerName : undefined,
        newCustomerPhone: newCustomerMode ? newCustomerPhone : undefined,
      });

      setCart([]);
      setDiscount('');
      setPaidInput('');
      setNewCustomerMode(false);
      setNewCustomerName('');
      setNewCustomerPhone('');
      onSaleSuccess(sale);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sotuvni yakunlashda xatolik');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Catalog + Barcode Scanner */}
      <div className="space-y-4 lg:col-span-7 xl:col-span-8">
        {/* Scanner & Search Bar */}
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-3.5 backdrop-blur-md">
          <form onSubmit={handleBarcodeSubmit} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Mahsulot nomi yoki shtrix-kodni skanerlang..."
                className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/80 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/15 px-4 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 sm:flex-none whitespace-nowrap"
              >
                <Camera className="h-4 w-4" />
                <span>60 FPS Skaner</span>
              </button>
              <button
                type="button"
                onClick={handleSimulateScan}
                title="Tezkor skaner sinovi"
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 whitespace-nowrap"
              >
                <ScanBarcode className="h-4 w-4 text-emerald-400" />
                <span className="hidden sm:inline">Tez skan</span>
              </button>
            </div>
          </form>

          {scanToast && (
            <div className="mt-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
              {scanToast}
            </div>
          )}

          {/* Category Filter Tabs */}
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-semibold'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {products.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#11172a]/70 p-10 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-slate-500" />
            <h3 className="mt-3 font-display text-lg font-semibold text-white">
              Mahsulotlar bazasi bo&apos;sh
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Savdoni boshlash uchun avval Mahsulotlar bo&apos;limidan tovar qo&apos;shing.
            </p>
            <button
              onClick={onGoToProducts}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Mahsulot qo&apos;shish
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#11172a]/70 p-8 text-center text-sm text-slate-400">
            &ldquo;{search}&rdquo; bo&apos;yicha mahsulot topilmadi.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => {
              const inCart = cart.find((c) => c.product.id === product.id);
              const outOfStock = product.stock <= 0;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                    outOfStock
                      ? 'cursor-not-allowed border-white/5 bg-slate-900/40 opacity-50'
                      : inCart
                      ? 'border-emerald-400/50 bg-emerald-500/10 hover:bg-emerald-500/15'
                      : 'border-white/10 bg-[#11172a]/85 hover:border-cyan-400/40 hover:bg-[#161f38]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-400 truncate">
                        {product.category}
                      </span>
                      {inCart && (
                        <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                          ×{inCart.qty}
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1.5 line-clamp-2 text-sm font-semibold text-white leading-snug">
                      {product.name}
                    </h4>
                  </div>

                  <div className="mt-3 pt-2 border-t border-white/5">
                    <div className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
                      {formatUZS(product.sellPrice)}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                      <span>
                        Qoldiq: {product.stock} {product.unit}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Mobile Floating Cart Summary Bar (jumps straight to checkout on phone) */}
      {cart.length > 0 && (
        <div className="fixed bottom-[calc(4.4rem+env(safe-area-inset-bottom))] left-3 right-3 z-30 lg:hidden">
          <button
            type="button"
            onClick={() => {
              document.getElementById('kassa-cart-panel')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="flex min-h-[46px] w-full items-center justify-between rounded-2xl border border-emerald-300/40 bg-gradient-to-r from-emerald-400 to-teal-400 px-4 text-xs font-extrabold text-slate-950 shadow-[0_10px_30px_rgba(16,185,129,0.35)]"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              <span>Savat ({cart.reduce((s, l) => s + l.qty, 0)} ta)</span>
            </span>
            <span className="font-mono text-sm tabular-nums">{formatUZS(total)} →</span>
          </button>
        </div>
      )}

      {/* Right: Cart & Checkout Panel */}
      <div id="kassa-cart-panel" className="lg:col-span-5 xl:col-span-4">
        <div className="sticky top-20 rounded-2xl border border-white/10 bg-[#11172a]/95 p-4 backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-white">Kassa Savati</h3>
              <p className="text-xs text-slate-400 tabular-nums">
                {cart.reduce((s, l) => s + l.qty, 0)} ta mahsulot tanlangan
              </p>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-rose-400 transition hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Tozalash</span>
              </button>
            )}
          </div>

          {/* Cart Items */}
          <div className="mt-3 max-h-[260px] space-y-2 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Mahsulot ustiga bosing yoki shtrix-kodni skanerlang
              </div>
            ) : (
              cart.map((line) => (
                <div
                  key={line.product.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-white">
                      {line.product.name}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {formatUZS(line.product.sellPrice)} × {line.qty} ={' '}
                      <span className="text-cyan-300 font-semibold">
                        {formatUZS(line.product.sellPrice * line.qty)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQty(line.product.id, -1)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-200 hover:bg-white/15"
                      aria-label="Kamaytirish"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center font-mono text-xs font-bold text-white tabular-nums">
                      {line.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(line.product.id, 1)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-slate-200 hover:bg-white/15"
                      aria-label="Ko'paytirish"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Discount & Payment Controls */}
          <div className="mt-4 space-y-3 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-medium text-slate-400">Chegirma (so&apos;m)</label>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="0"
                className="h-9 w-36 rounded-lg border border-white/10 bg-slate-950/80 px-3 text-right font-mono text-xs text-white focus:border-cyan-400 focus:outline-none tabular-nums"
              />
            </div>

            {/* Payment Method */}
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-400">To&apos;lov usuli</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['naqd', 'karta', 'nasiya'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold capitalize transition ${
                      paymentMethod === method
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                        : 'border border-white/10 bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {method === 'naqd' ? 'Naqd' : method === 'karta' ? 'Karta' : 'Nasiya'}
                  </button>
                ))}
              </div>
            </div>

            {/* Nasiya details */}
            {paymentMethod === 'nasiya' && (
              <div className="space-y-2.5 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-amber-200">Qarzdor mijoz</span>
                  <button
                    type="button"
                    onClick={() => setNewCustomerMode(!newCustomerMode)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{newCustomerMode ? "Ro'yxatdan tanlash" : 'Yangi mijoz'}</span>
                  </button>
                </div>

                {newCustomerMode ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={newCustomerName}
                      onChange={(e) => setNewCustomerName(e.target.value)}
                      placeholder="Mijoz ismi *"
                      className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newCustomerPhone}
                      onChange={(e) => setNewCustomerPhone(e.target.value)}
                      placeholder="Telefon (+998 ...)"
                      className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                ) : (
                  <select
                    value={selectedDebtorId}
                    onChange={(e) => setSelectedDebtorId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-white/10 bg-slate-950 px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="">Mijozni tanlang...</option>
                    {debtors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({formatUZS(d.totalDebt)})
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs text-slate-300">Oldindan to&apos;lov:</label>
                  <input
                    type="number"
                    min={0}
                    max={total}
                    value={paidInput}
                    onChange={(e) => setPaidInput(e.target.value)}
                    placeholder="0"
                    className="h-9 w-32 rounded-lg border border-white/10 bg-slate-950 px-2.5 text-right font-mono text-xs text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            {/* Total Summary + Iconic Green JAMI CTA */}
            <div className="space-y-1.5 pt-1 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Oraliq summa:</span>
                <span className="font-mono tabular-nums">{formatUZS(subtotal)}</span>
              </div>
              {discountVal > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Chegirma:</span>
                  <span className="font-mono tabular-nums">-{formatUZS(discountVal)}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={cart.length === 0 || submitting}
              onClick={handleFinalizeSale}
              className="flex min-h-[52px] w-full items-center justify-between rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 px-5 text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-wide">
                <Zap className="h-4 w-4 fill-slate-950" />
                <span>{submitting ? 'Saqlanmoqda...' : 'JAMI'}</span>
              </span>
              <span className="font-mono text-base font-extrabold tabular-nums">
                {formatUZS(total)}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 60 FPS Camera Scanner Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#0f1629] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2">
                <ScanBarcode className="h-5 w-5 text-cyan-400" />
                <h3 className="font-display text-sm font-bold text-white">
                  60 FPS Shtrix-kod Skaner
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative aspect-[4/3] bg-black">
              <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-36 w-64 rounded-2xl border-2 border-cyan-400/80 shadow-[0_0_25px_rgba(34,211,238,0.4)]">
                  <div className="h-0.5 w-full animate-pulse bg-emerald-400 mt-16" />
                </div>
              </div>
              {cameraError && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-6 text-center text-xs text-slate-300">
                  {cameraError}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 p-3.5">
              <button
                type="button"
                onClick={toggleTorch}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition ${
                  torchOn
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Flashlight className="h-4 w-4" />
                <span>{torchOn ? "Fonar: YOQILGAN" : 'Fonar'}</span>
              </button>
              <button
                type="button"
                onClick={handleSimulateScan}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <ScanBarcode className="h-4 w-4" />
                <span>Test Skan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
