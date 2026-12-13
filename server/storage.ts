import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  Debtor,
  LedgerEntry,
  PaymentMethod,
  Product,
  Sale,
  SaleItem,
  StorePublicInfo,
  StoreSnapshot,
} from '../src/types.ts';

interface StoredStoreRecord {
  id: string;
  slug: string;
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  isDemo: boolean;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  products: Product[];
  sales: Sale[];
  debtors: Debtor[];
  ledger: LedgerEntry[];
  receiptCounter: number;
}

interface StoresDatabaseFile {
  stores: Record<string, StoredStoreRecord>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'stores.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function loadDb(): StoresDatabaseFile {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const emptyDb: StoresDatabaseFile = { stores: {} };
    fs.writeFileSync(DB_FILE, JSON.stringify(emptyDb, null, 2), 'utf8');
    return emptyDb;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoresDatabaseFile;
    if (!parsed || typeof parsed.stores !== 'object') {
      throw new Error('Invalid DB');
    }
    // Remove any legacy demo store so zero sample data exists
    if (parsed.stores['store-demo']) {
      delete parsed.stores['store-demo'];
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf8');
    }
    return parsed;
  } catch {
    const emptyDb: StoresDatabaseFile = { stores: {} };
    fs.writeFileSync(DB_FILE, JSON.stringify(emptyDb, null, 2), 'utf8');
    return emptyDb;
  }
}

function saveDb(db: StoresDatabaseFile): void {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function toPublicStore(store: StoredStoreRecord): StorePublicInfo {
  return {
    id: store.id,
    slug: store.slug,
    name: store.name,
    ownerName: store.ownerName,
    phone: store.phone,
    address: store.address,
    isDemo: false,
    createdAt: store.createdAt,
  };
}

function toSnapshot(store: StoredStoreRecord): StoreSnapshot {
  return {
    store: toPublicStore(store),
    products: store.products,
    sales: store.sales,
    debtors: store.debtors,
    ledger: store.ledger,
  };
}

export function issueSessionToken(storeId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      storeId,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      storeId?: string;
      exp?: number;
    };
    if (!decoded.storeId || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return decoded.storeId;
  } catch {
    return null;
  }
}

export function registerStore(input: {
  name: string;
  slug: string;
  password: string;
  ownerName?: string;
  phone?: string;
  address?: string;
}): { token: string; snapshot: StoreSnapshot } {
  const cleanName = String(input.name || '').trim();
  const cleanSlug = String(input.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');

  if (cleanName.length < 2) {
    throw new Error("Do'kon nomi kamida 2 ta belgidan iborat bo'lishi kerak");
  }
  if (cleanSlug.length < 3) {
    throw new Error("Login (ID) kamida 3 ta lotin harf yoki raqamdan iborat bo'lishi kerak");
  }
  if (String(input.password || '').length < 4) {
    throw new Error("Parol kamida 4 ta belgidan iborat bo'lishi kerak");
  }

  const db = loadDb();
  const duplicate = Object.values(db.stores).find((s) => s.slug === cleanSlug);
  if (duplicate) {
    throw new Error("Bu login band. Boshqa login tanlang yoki mavjud bazaga kiring.");
  }

  const { salt, hash } = hashPassword(input.password);
  const newId = `store-${crypto.randomUUID().slice(0, 8)}`;
  const record: StoredStoreRecord = {
    id: newId,
    slug: cleanSlug,
    name: cleanName,
    ownerName: (input.ownerName || 'Admin').trim(),
    phone: (input.phone || '').trim(),
    address: (input.address || '').trim(),
    isDemo: false,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
    products: [],
    sales: [],
    debtors: [],
    ledger: [],
    receiptCounter: 0,
  };

  db.stores[newId] = record;
  saveDb(db);
  return {
    token: issueSessionToken(newId),
    snapshot: toSnapshot(record),
  };
}

export function loginStore(slugInput: string, password: string): { token: string; snapshot: StoreSnapshot } {
  const cleanSlug = slugInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!cleanSlug || !password) {
    throw new Error("Login va parolni kiriting");
  }
  const db = loadDb();
  const store = Object.values(db.stores).find((s) => s.slug === cleanSlug);
  if (!store) {
    throw new Error("Login yoki parol noto'g'ri");
  }
  if (!verifyPassword(password, store.passwordSalt, store.passwordHash)) {
    throw new Error("Login yoki parol noto'g'ri");
  }
  return {
    token: issueSessionToken(store.id),
    snapshot: toSnapshot(store),
  };
}

export function getStoreSnapshot(storeId: string): StoreSnapshot | null {
  const db = loadDb();
  const store = db.stores[storeId];
  return store ? toSnapshot(store) : null;
}

export function updateStoreProfile(
  storeId: string,
  updates: { name?: string; ownerName?: string; phone?: string; address?: string }
): StorePublicInfo {
  const db = loadDb();
  const store = db.stores[storeId];
  if (!store) throw new Error('Baza topilmadi');
  if (updates.name && updates.name.trim().length >= 2) store.name = updates.name.trim();
  if (updates.ownerName !== undefined) store.ownerName = updates.ownerName.trim();
  if (updates.phone !== undefined) store.phone = updates.phone.trim();
  if (updates.address !== undefined) store.address = updates.address.trim();
  saveDb(db);
  return toPublicStore(store);
}

export function upsertProduct(
  storeId: string,
  payload: Omit<Product, 'id' | 'updatedAt'> & { id?: string }
): StoreSnapshot {
  const db = loadDb();
  const store = db.stores[storeId];
  if (!store) throw new Error('Baza topilmadi');

  const name = String(payload.name || '').trim();
  if (!name) throw new Error('Mahsulot nomini kiriting');

  const barcode = String(payload.barcode || '').trim() || `478${Date.now().toString().slice(-10)}`;
  const buyPrice = Math.max(0, Number(payload.buyPrice) || 0);
  const sellPrice = Math.max(0, Number(payload.sellPrice) || 0);
  const stock = Math.max(0, Number(payload.stock) || 0);
  const minStock = Math.max(0, Number(payload.minStock) || 0);
  const category = String(payload.category || 'Umumiy').trim() || 'Umumiy';
  const unit = String(payload.unit || 'dona').trim() || 'dona';
  const now = new Date().toISOString();

  if (payload.id) {
    const idx = store.products.findIndex((p) => p.id === payload.id);
    if (idx === -1) throw new Error('Mahsulot topilmadi');
    store.products[idx] = {
      ...store.products[idx],
      name,
      barcode,
      category,
      buyPrice,
      sellPrice,
      stock,
      minStock,
      unit,
      updatedAt: now,
    };
  } else {
    store.products.unshift({
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      name,
      barcode,
      category,
      buyPrice,
      sellPrice,
      stock,
      minStock,
      unit,
      updatedAt: now,
    });
  }

  saveDb(db);
  return toSnapshot(store);
}

export function deleteProduct(storeId: string, productId: string): StoreSnapshot {
  const db = loadDb();
  const store = db.stores[storeId];
  if (!store) throw new Error('Baza topilmadi');
  store.products = store.products.filter((p) => p.id !== productId);
  saveDb(db);
  return toSnapshot(store);
}

export function createSale(
  storeId: string,
  payload: {
    items: Array<{ productId: string; qty: number }>;
    discount?: number;
    paymentMethod: PaymentMethod;
    paidAmount?: number;
    customerId?: string;
    newCustomerName?: string;
    newCustomerPhone?: string;
    cashierName?: string;
  }
): { sale: Sale; snapshot: StoreSnapshot } {
  const db = loadDb();
  const store = db.stores[storeId];
  if (!store) throw new Error('Baza topilmadi');
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new Error("Savat bo'sh");
  }

  const verifiedItems: SaleItem[] = [];
  let subtotal = 0;
  let totalCost = 0;

  for (const reqItem of payload.items) {
    const qty = Number(reqItem.qty);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error("Noto'g'ri miqdor");
    }
    const prod = store.products.find((p) => p.id === reqItem.productId);
    if (!prod) {
      throw new Error('Mahsulot bazada topilmadi');
    }
    if (prod.stock < qty) {
      throw new Error(`"${prod.name}" qoldig'i yetarli emas (Mavjud: ${prod.stock})`);
    }
    const lineTotal = Math.round(prod.sellPrice * qty);
    const lineCost = Math.round(prod.buyPrice * qty);
    subtotal += lineTotal;
    totalCost += lineCost;
    verifiedItems.push({
      productId: prod.id,
      name: prod.name,
      barcode: prod.barcode,
      qty,
      price: prod.sellPrice,
      buyPrice: prod.buyPrice,
      total: lineTotal,
    });
  }

  const discount = Math.min(subtotal, Math.max(0, Math.round(Number(payload.discount) || 0)));
  const total = Math.max(0, subtotal - discount);
  const profit = total - totalCost;
  const now = new Date().toISOString();

  let paidAmount = total;
  let debtAmount = 0;

  if (payload.paymentMethod === 'nasiya' || payload.paymentMethod === 'aralash') {
    paidAmount = Math.min(total, Math.max(0, Math.round(Number(payload.paidAmount) || 0)));
    debtAmount = total - paidAmount;
  }

  let customerId = payload.customerId;
  let customerName: string | undefined;

  if (debtAmount > 0) {
    let debtor = customerId ? store.debtors.find((d) => d.id === customerId) : undefined;
    if (!debtor && payload.newCustomerName && payload.newCustomerName.trim()) {
      debtor = {
        id: `debt-${crypto.randomUUID().slice(0, 8)}`,
        name: payload.newCustomerName.trim(),
        phone: (payload.newCustomerPhone || '').trim(),
        note: "Kassadan qo'shilgan",
        totalDebt: 0,
        createdAt: now,
        transactions: [],
      };
      store.debtors.unshift(debtor);
    }
    if (!debtor) {
      throw new Error('Nasiya savdo uchun qarzdor mijozni tanlang yoki kiriting');
    }
    customerId = debtor.id;
    customerName = debtor.name;
  } else if (customerId) {
    customerName = store.debtors.find((d) => d.id === customerId)?.name;
  }

  for (const item of verifiedItems) {
    const prod = store.products.find((p) => p.id === item.productId);
    if (prod) {
      prod.stock = Math.max(0, Number((prod.stock - item.qty).toFixed(3)));
      prod.updatedAt = now;
    }
  }

  store.receiptCounter += 1;
  const receiptNumber = `CHK-${String(store.receiptCounter).padStart(6, '0')}`;

  const sale: Sale = {
    id: `sale-${crypto.randomUUID().slice(0, 8)}`,
    receiptNumber,
    items: verifiedItems,
    subtotal,
    discount,
    total,
    profit,
    paymentMethod: payload.paymentMethod,
    paidAmount,
    debtAmount,
    customerId,
    customerName,
    cashierName: (payload.cashierName || store.ownerName || 'Kassir').trim(),
    createdAt: now,
  };

  store.sales.unshift(sale);

  if (debtAmount > 0 && customerId) {
    const debtor = store.debtors.find((d) => d.id === customerId);
    if (debtor) {
      debtor.totalDebt += debtAmount;
      debtor.transactions.unshift({
        id: `dt-${crypto.randomUUID().slice(0, 8)}`,
        type: 'debt',
        amount: debtAmount,
        note: `Nasiya savdo (#${receiptNumber})`,
        receiptNumber,
        createdAt: now,
      });
    }
  }

  if (paidAmount > 0) {
    store.ledger.unshift({
      id: `led-${crypto.randomUUID().slice(0, 8)}`,
      type: 'kirim',
      category: 'Savdo tushumi',
      amount: paidAmount,
      description: `Kassa savdosi #${receiptNumber}${customerName ? ` (${customerName})` : ''}`,
      paymentMethod: payload.paymentMethod === 'karta' ? 'karta' : 'naqd',
      refReceipt: receiptNumber,
      createdAt: now,
    });
  }

  saveDb(db);
  return { sale, snapshot: toSnapshot(store) };
}

export function createDebtor(
  storeId: string,
  payload: { name: string; phone: string; note?: string; initialDebt?: number }
): StoreSnapshot {
  const db = loadDb();
  const store = db.stores[storeId];
  if (!store) throw new Error('Baza topilmadi');
  const name = String(payload.name || '').trim();
  if (!name) throw new Error('Mijoz ismini kiriting');

  const initialDebt = Math.max(0, Math.round(Number(payload.initialDebt) || 0));
  const now = new Date().toISOString();
  const debtor: Debtor = {
    id: `debt-${crypto.randomUUID().slice(0, 8)}`,
    name,
    phone: String(payload.phone || '').trim(),
    note: String(payload.note || '').trim(),
    totalDebt: initialDebt,
    createdAt: now,
    transactions:
      initialDebt > 0
        ? [
            {
              id: `dt-${crypto.randomUUID().slice(0, 8)}`,
              type: 'debt',
              amount: initialDebt,
              note: "Boshlang'ich qarz yozuvi",
              createdAt: now,
            },
          ]
        : [],
  };
  store.debtors.unshift(debtor);
  saveDb(db);
  return toSnapshot(store);
}

export function recordDebtorPayment(
  storeId: string,
  debtorId: string,
  payload: { amount: number; paymentMethod: 'naqd' | 'karta'; note?: string }
): StoreSnapshot {
  const db = loadDb();
  const store = db.stores[storeId];
  if (!store) throw new Error('Baza topilmadi');
  const debtor = store.debtors.find((d) => d.id === debtorId);
  if (!debtor) throw new Error('Qarzdor topilmadi');

  const amount = Math.round(Number(payload.amount) || 0);
  if (amount <= 0) throw new Error("To'lov summasi 0 dan katta bo'lishi kerak");

  const actualPayment = Math.min(debtor.totalDebt, amount);
  const now = new Date().toISOString();
  debtor.totalDebt = Math.max(0, debtor.totalDebt - actualPayment);
  debtor.transactions.unshift({
    id: `dt-${crypto.randomUUID().slice(0, 8)}`,
    type: 'payment',
    amount: actualPayment,
    note: (payload.note || `Qarz to'lovi (${payload.paymentMethod === 'karta' ? 'Karta' : 'Naqd'})`).trim(),
    createdAt: now,
  });

  store.ledger.unshift({
    id: `led-${crypto.randomUUID().slice(0, 8)}`,
    type: 'kirim',
    category: "Qarz to'lovi",
    amount: actualPayment,
    description: `${debtor.name} — qarz to'lovi`,
    paymentMethod: payload.paymentMethod === 'karta' ? 'karta' : 'naqd',
    createdAt: now,
  });

  saveDb(db);
  return toSnapshot(store);
}

export function addLedgerEntry(
  storeId: string,
  payload: {
    type: 'kirim' | 'chiqim';
    category: string;
    amount: number;
    description: string;
    paymentMethod: 'naqd' | 'karta';
  }
): StoreSnapshot {
  const db = loadDb();
  const store = db.stores[storeId];
  if (!store) throw new Error('Baza topilmadi');

  const amount = Math.round(Number(payload.amount) || 0);
  if (amount <= 0) throw new Error("Summa 0 dan katta bo'lishi kerak");

  store.ledger.unshift({
    id: `led-${crypto.randomUUID().slice(0, 8)}`,
    type: payload.type === 'chiqim' ? 'chiqim' : 'kirim',
    category: String(payload.category || 'Boshqa').trim() || 'Boshqa',
    amount,
    description: String(payload.description || '').trim() || (payload.type === 'kirim' ? "Qo'shimcha kirim" : 'Xarajat'),
    paymentMethod: payload.paymentMethod === 'karta' ? 'karta' : 'naqd',
    createdAt: new Date().toISOString(),
  });

  saveDb(db);
  return toSnapshot(store);
}

export function deleteLedgerEntry(storeId: string, entryId: string): StoreSnapshot {
  const db = loadDb();
  const store = db.stores[storeId];
  if (!store) throw new Error('Baza topilmadi');
  store.ledger = store.ledger.filter((e) => e.id !== entryId);
  saveDb(db);
  return toSnapshot(store);
}
