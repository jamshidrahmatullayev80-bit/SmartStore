import React, { useMemo, useState } from 'react';
import { AlertTriangle, Barcode, Camera, Edit3, Package, Plus, Search, Trash2, X } from 'lucide-react';
import type { Product } from '../types';
import { formatUZS, generateEan13 } from '../utils/format';
import { playBarcodeBeep, unlockScannerAudio } from '../utils/sound';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface ProductsViewProps {
  products: Product[];
  onSaveProduct: (payload: Omit<Product, 'id' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
}

const DEFAULT_CATEGORIES = [
  'Ichimliklar',
  'Oziq-ovqat',
  'Choy & Qahva',
  'Sut mahsulotlari',
  'Non mahsulotlari',
  'Shirinliklar',
  'Xo\'jalik mollari',
  'Umumiy',
];

export const ProductsView: React.FC<ProductsViewProps> = ({
  products,
  onSaveProduct,
  onDeleteProduct,
}) => {
  const [search, setSearch] = useState('');
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<'toolbar' | 'modal'>('modal');

  // Form state
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('Oziq-ovqat');
  const [buyPrice, setBuyPrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stock, setStock] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [unit, setUnit] = useState('dona');

  const stats = useMemo(() => {
    const totalCount = products.length;
    const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;
    const totalStockValue = products.reduce((sum, p) => sum + p.buyPrice * p.stock, 0);
    return { totalCount, lowStockCount, totalStockValue };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filterLowStock && p.stock > p.minStock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, filterLowStock]);

  const openCreate = (presetBarcode?: string) => {
    setEditing(null);
    setName('');
    setBarcode(presetBarcode || generateEan13());
    setCategory('Oziq-ovqat');
    setBuyPrice('');
    setSellPrice('');
    setStock('');
    setMinStock('5');
    setUnit('dona');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setBarcode(p.barcode);
    setCategory(p.category);
    setBuyPrice(String(p.buyPrice));
    setSellPrice(String(p.sellPrice));
    setStock(String(p.stock));
    setMinStock(String(p.minStock));
    setUnit(p.unit);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSaveProduct({
        id: editing?.id,
        name,
        barcode,
        category,
        buyPrice: Number(buyPrice) || 0,
        sellPrice: Number(sellPrice) || 0,
        stock: Number(stock) || 0,
        minStock: Number(minStock) || 0,
        unit,
      });
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  const marginPreview = useMemo(() => {
    const buy = Number(buyPrice) || 0;
    const sell = Number(sellPrice) || 0;
    if (sell <= 0) return null;
    const diff = sell - buy;
    const pct = buy > 0 ? Math.round((diff / buy) * 100) : 100;
    return { diff, pct };
  }, [buyPrice, sellPrice]);

  const duplicateBarcodeMatch = useMemo(() => {
    const code = barcode.trim();
    if (!code) return null;
    return products.find((p) => p.barcode === code && p.id !== editing?.id) || null;
  }, [barcode, products, editing?.id]);

  const handleBarcodeScanned = (rawCode: string): boolean => {
    const code = rawCode.trim();
    if (!code) return false;
    playBarcodeBeep();
    setScannerOpen(false);
    if (scannerMode === 'toolbar') {
      const existing = products.find((p) => p.barcode === code);
      if (existing) {
        openEdit(existing);
      } else {
        openCreate(code);
      }
      return true;
    }
    setBarcode(code);
    return true;
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
          <div className="text-xs font-medium text-slate-400">Jami mahsulotlar</div>
          <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
            {stats.totalCount} ta
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
          <div className="text-xs font-medium text-slate-400">Ombor tannarx qiymati</div>
          <div className="mt-1 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {formatUZS(stats.totalStockValue)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#11172a]/90 p-4">
          <div className="text-xs font-medium text-slate-400">Kam qolgan tovarlar</div>
          <div className="mt-1 flex items-center gap-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            <span>{stats.lowStockCount} ta</span>
            {stats.lowStockCount > 0 && <AlertTriangle className="h-5 w-5" />}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#11172a]/90 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nomi, shtrix-kod yoki kategoriya bo'yicha qidirish..."
              className="h-11 w-full rounded-xl border border-white/10 bg-slate-950/80 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setFilterLowStock(!filterLowStock)}
            className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold transition whitespace-nowrap ${
              filterLowStock
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            Kam qolganlar ({stats.lowStockCount})
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              unlockScannerAudio();
              setScannerMode('toolbar');
              setScannerOpen(true);
            }}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 whitespace-nowrap"
          >
            <Camera className="h-4 w-4" />
            <span>Skaner bilan qo&apos;shish</span>
          </button>
          <button
            type="button"
            onClick={() => openCreate()}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Yangi mahsulot</span>
          </button>
        </div>
      </div>

      {/* Products List (Mobile Cards + Desktop Table) */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#11172a]/90">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="mx-auto h-10 w-10 text-slate-500" />
            <p className="mt-3 text-sm text-slate-400">Mahsulotlar topilmadi.</p>
          </div>
        ) : (
          <>
            {/* Mobile Card Layout */}
            <div className="divide-y divide-white/10 md:hidden">
              {filtered.map((p) => {
                const low = p.stock <= p.minStock;
                return (
                  <div key={p.id} className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white">{p.name}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                          <span>{p.category}</span>
                          <span>·</span>
                          <span className="font-mono">{p.barcode}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-200 hover:bg-white/10"
                          aria-label="Tahrirlash"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteProduct(p.id)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                          aria-label="O'chirish"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <div>
                        <span className="text-slate-400">Sotuv: </span>
                        <span className="font-mono font-bold text-cyan-300 tabular-nums">
                          {formatUZS(p.sellPrice)}
                        </span>
                      </div>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          low ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {p.stock} {p.unit}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-slate-950/50 text-[11px] font-semibold text-slate-400">
                    <th className="px-4 py-3">Mahsulot va Shtrix-kod</th>
                    <th className="px-4 py-3">Kategoriya</th>
                    <th className="px-4 py-3 text-right">Tannarx</th>
                    <th className="px-4 py-3 text-right">Sotuv narxi</th>
                    <th className="px-4 py-3 text-right">Qoldiq</th>
                    <th className="px-4 py-3 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filtered.map((p) => {
                    const low = p.stock <= p.minStock;
                    return (
                      <tr key={p.id} className="transition hover:bg-white/[0.03]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-white text-sm">{p.name}</div>
                          <div className="font-mono text-[11px] text-slate-400">{p.barcode}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-300">{p.category}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-400 tabular-nums">
                          {formatUZS(p.buyPrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-cyan-300 tabular-nums">
                          {formatUZS(p.sellPrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <span className={low ? 'font-bold text-amber-400' : 'text-emerald-400'}>
                            {p.stock} {p.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                              aria-label="Tahrirlash"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteProduct(p.id)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/10"
                              aria-label="O'chirish"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#0f1629] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-white">
                {editing ? 'Mahsulotni tahrirlash' : "Yangi mahsulot qo'shish"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 p-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Mahsulot nomi *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masalan: Coca-Cola 1.5L"
                  className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Shtrix-kod</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      placeholder="478000..."
                      className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        unlockScannerAudio();
                        setScannerMode('modal');
                        setScannerOpen(true);
                      }}
                      title="Kamera bilan skanerlash"
                      className="flex h-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 text-cyan-200 hover:bg-cyan-500/25"
                      aria-label="Kamera bilan skanerlash"
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setBarcode(generateEan13())}
                      title="Yangi shtrix-kod yaratish"
                      className="flex h-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 text-cyan-300 hover:bg-white/10"
                      aria-label="Yangi shtrix-kod yaratish"
                    >
                      <Barcode className="h-4 w-4" />
                    </button>
                  </div>
                  {duplicateBarcodeMatch && (
                    <p className="mt-1 text-[11px] text-amber-300">
                      Bazada bor: {duplicateBarcodeMatch.name}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Kategoriya</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  >
                    {DEFAULT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Tannarx (kelish)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={buyPrice}
                    onChange={(e) => setBuyPrice(e.target.value)}
                    placeholder="10000"
                    className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Sotuv narxi *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    placeholder="14000"
                    className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              {marginPreview && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2 text-xs">
                  <span className="text-slate-300">Bir dona foyda:</span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                    +{formatUZS(marginPreview.diff)} ({marginPreview.pct}%)
                  </span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Qoldiq *</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="25"
                    className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Min qoldiq</label>
                  <input
                    type="number"
                    min={0}
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Birlik</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="dona">dona</option>
                    <option value="kg">kg</option>
                    <option value="litr">litr</option>
                    <option value="quti">quti</option>
                    <option value="metr">metr</option>
                  </select>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-white/10 px-4 text-xs font-semibold text-slate-300 hover:bg-white/5"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] rounded-xl bg-emerald-500 px-5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {saving ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Barcode Scanner Modal for Products */}
      <BarcodeScannerModal
        open={scannerOpen}
        title="Mahsulot shtrix-kodini skanerlash"
        subtitle="Mahsulot qadog'idagi shtrix-kodni kamera qarshisiga tuting"
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeScanned}
        onTestScan={() => {
          unlockScannerAudio();
          handleBarcodeScanned(generateEan13());
        }}
        testButtonLabel="Kod yaratish"
      />
    </div>
  );
};
