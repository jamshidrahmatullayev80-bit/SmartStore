export type PaymentMethod = 'naqd' | 'karta' | 'nasiya' | 'aralash';

export interface Product {
  id: string;
  name: string;
  barcode: string;
  category: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  unit: string;
  updatedAt: string;
}

export interface SaleItem {
  productId: string;
  name: string;
  barcode: string;
  qty: number;
  price: number;
  buyPrice: number;
  total: number;
}

export interface Sale {
  id: string;
  receiptNumber: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  profit: number;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  debtAmount: number;
  customerId?: string;
  customerName?: string;
  cashierName: string;
  createdAt: string;
}

export interface DebtorTransaction {
  id: string;
  type: 'debt' | 'payment';
  amount: number;
  note: string;
  receiptNumber?: string;
  createdAt: string;
}

export interface Debtor {
  id: string;
  name: string;
  phone: string;
  note: string;
  totalDebt: number;
  createdAt: string;
  transactions: DebtorTransaction[];
}

export type LedgerType = 'kirim' | 'chiqim';

export interface LedgerEntry {
  id: string;
  type: LedgerType;
  category: string;
  amount: number;
  description: string;
  paymentMethod: 'naqd' | 'karta';
  refReceipt?: string;
  createdAt: string;
}

export interface StorePublicInfo {
  id: string;
  slug: string;
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  isDemo: boolean;
  createdAt: string;
}

export interface StoreSnapshot {
  store: StorePublicInfo;
  products: Product[];
  sales: Sale[];
  debtors: Debtor[];
  ledger: LedgerEntry[];
}

export interface TelegramBotStatus {
  connected: boolean;
  botUsername: string | null;
  botName: string | null;
  tokenHint: string | null;
  webAppUrl: string | null;
  menuButtonSet: boolean;
  startedUsersCount: number;
  lastError: string | null;
  source: 'env' | 'ui' | null;
  suggestedWebAppUrl?: string;
  publicAccessOk?: boolean;
  requiresGoogleLogin?: boolean;
  notPublishedYet?: boolean;
  httpStatus?: number;
}
