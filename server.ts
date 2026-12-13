import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  addLedgerEntry,
  createDebtor,
  createSale,
  deleteLedgerEntry,
  deleteProduct,
  getStoreSnapshot,
  loginStore,
  recordDebtorPayment,
  registerStore,
  updateStoreProfile,
  upsertProduct,
  verifySessionToken,
} from './server/storage.ts';
import {
  connectTelegramBot,
  disconnectTelegramBot,
  getTelegramBotStatus,
  handleTelegramWebhookUpdate,
  restoreTelegramBotFromStorageOrEnv,
  toPublicSharedUrl,
  updateTelegramWebAppUrl,
} from './server/telegramBot.ts';

interface AuthedRequest extends Request {
  storeId?: string;
}

const PORT = Number(process.env.PORT) || 3000;

function resolveAppUrl(req: Request): string {
  if (process.env.TELEGRAM_WEBAPP_URL) {
    return toPublicSharedUrl(process.env.TELEGRAM_WEBAPP_URL);
  }
  if (process.env.RENDER_EXTERNAL_URL) {
    return toPublicSharedUrl(process.env.RENDER_EXTERNAL_URL);
  }
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return toPublicSharedUrl(process.env.APP_URL);
  }
  const forwardedHost = req.headers['x-forwarded-host'];
  const host = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) || req.headers.host;
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader) || 'https';
  if (host) {
    return toPublicSharedUrl(`${proto}://${host}`);
  }
  return `http://localhost:${PORT}`;
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const h = parsed.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h.startsWith('10.') ||
      h.startsWith('192.168.') ||
      h.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function checkPublicAccess(
  targetUrl: string
): Promise<{
  publicAccessOk: boolean;
  requiresGoogleLogin: boolean;
  notPublishedYet: boolean;
  httpStatus?: number;
}> {
  if (!isSafeExternalHttpsUrl(targetUrl)) {
    return { publicAccessOk: false, requiresGoogleLogin: false, notPublishedYet: false };
  }
  try {
    const res = await fetch(targetUrl, { method: 'GET', redirect: 'manual' });
    const location = res.headers.get('location') || '';
    if (res.status >= 300 && res.status < 400 && location.includes('accounts.google.com')) {
      return {
        publicAccessOk: false,
        requiresGoogleLogin: true,
        notPublishedYet: false,
        httpStatus: res.status,
      };
    }
    if (res.status === 401 || res.status === 403) {
      return {
        publicAccessOk: false,
        requiresGoogleLogin: true,
        notPublishedYet: false,
        httpStatus: res.status,
      };
    }
    if (res.status === 404) {
      return {
        publicAccessOk: false,
        requiresGoogleLogin: false,
        notPublishedYet: true,
        httpStatus: 404,
      };
    }
    return {
      publicAccessOk: res.ok,
      requiresGoogleLogin: false,
      notPublishedYet: false,
      httpStatus: res.status,
    };
  } catch {
    return { publicAccessOk: false, requiresGoogleLogin: false, notPublishedYet: false };
  }
}

function requireStoreAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const storeId = verifySessionToken(token);
  if (!storeId) {
    res.status(401).json({ error: 'Sessiya muddati tugagan yoki yaroqsiz' });
    return;
  }
  req.storeId = storeId;
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // Store Auth routes (no demo, no directory exposure)
  app.post('/api/stores/register', (req, res) => {
    try {
      const { name, slug, password, ownerName, phone, address } = req.body || {};
      const data = registerStore({ name, slug, password, ownerName, phone, address });
      res.status(201).json(data);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Xatolik yuz berdi' });
    }
  });

  app.post('/api/stores/login', (req, res) => {
    try {
      const { slug, password } = req.body || {};
      const data = loginStore(String(slug || ''), String(password || ''));
      res.json(data);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Kirishda xatolik' });
    }
  });

  // Protected Store Data Routes
  app.get('/api/store/snapshot', requireStoreAuth, (req: AuthedRequest, res) => {
    const snapshot = getStoreSnapshot(req.storeId!);
    if (!snapshot) {
      res.status(404).json({ error: 'Baza topilmadi' });
      return;
    }
    res.json(snapshot);
  });

  app.patch('/api/store/profile', requireStoreAuth, (req: AuthedRequest, res) => {
    try {
      const store = updateStoreProfile(req.storeId!, req.body || {});
      res.json({ store });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Xatolik' });
    }
  });

  app.post('/api/products', requireStoreAuth, (req: AuthedRequest, res) => {
    try {
      const snapshot = upsertProduct(req.storeId!, req.body || {});
      res.json(snapshot);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Xatolik' });
    }
  });

  app.delete('/api/products/:id', requireStoreAuth, (req: AuthedRequest, res) => {
    try {
      const snapshot = deleteProduct(req.storeId!, String(req.params.id));
      res.json(snapshot);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Xatolik' });
    }
  });

  app.post('/api/sales', requireStoreAuth, (req: AuthedRequest, res) => {
    try {
      const result = createSale(req.storeId!, req.body || {});
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Sotuvda xatolik' });
    }
  });

  app.post('/api/debtors', requireStoreAuth, (req: AuthedRequest, res) => {
    try {
      const snapshot = createDebtor(req.storeId!, req.body || {});
      res.status(201).json(snapshot);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Xatolik' });
    }
  });

  app.post('/api/debtors/:id/pay', requireStoreAuth, (req: AuthedRequest, res) => {
    try {
      const snapshot = recordDebtorPayment(req.storeId!, String(req.params.id), req.body || {});
      res.json(snapshot);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Xatolik' });
    }
  });

  app.post('/api/ledger', requireStoreAuth, (req: AuthedRequest, res) => {
    try {
      const snapshot = addLedgerEntry(req.storeId!, req.body || {});
      res.status(201).json(snapshot);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Xatolik' });
    }
  });

  app.delete('/api/ledger/:id', requireStoreAuth, (req: AuthedRequest, res) => {
    try {
      const snapshot = deleteLedgerEntry(req.storeId!, String(req.params.id));
      res.json(snapshot);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Xatolik' });
    }
  });

  // Telegram Bot API Management Routes (verified store session)
  app.get('/api/telegram/status', async (req, res) => {
    const status = getTelegramBotStatus();
    const suggestedWebAppUrl = resolveAppUrl(req);
    const checkTarget = status.webAppUrl || suggestedWebAppUrl;
    const access = await checkPublicAccess(checkTarget);
    res.json({
      ...status,
      suggestedWebAppUrl,
      ...access,
    });
  });

  app.post('/api/telegram/connect', requireStoreAuth, async (req, res) => {
    try {
      const { token, webAppUrl } = req.body || {};
      const suggestedWebAppUrl = resolveAppUrl(req);
      const targetUrl =
        typeof webAppUrl === 'string' && webAppUrl.trim() ? webAppUrl.trim() : suggestedWebAppUrl;
      const status = await connectTelegramBot(String(token || ''), targetUrl, 'ui');
      const access = await checkPublicAccess(status.webAppUrl || suggestedWebAppUrl);
      res.json({
        ...status,
        suggestedWebAppUrl,
        ...access,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Botni ulashda xatolik' });
    }
  });

  app.post('/api/telegram/update-url', requireStoreAuth, async (req, res) => {
    try {
      const { webAppUrl } = req.body || {};
      const suggestedWebAppUrl = resolveAppUrl(req);
      const targetUrl =
        typeof webAppUrl === 'string' && webAppUrl.trim() ? webAppUrl.trim() : suggestedWebAppUrl;
      const status = await updateTelegramWebAppUrl(targetUrl);
      const access = await checkPublicAccess(status.webAppUrl || suggestedWebAppUrl);
      res.json({
        ...status,
        suggestedWebAppUrl,
        ...access,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Havolani yangilashda xatolik' });
    }
  });

  app.post('/api/telegram/disconnect', requireStoreAuth, (_req, res) => {
    const status = disconnectTelegramBot();
    res.json(status);
  });

  app.post('/api/telegram/webhook', async (req, res) => {
    const secretHeader = req.headers['x-telegram-bot-api-secret-token'];
    const result = await handleTelegramWebhookUpdate(
      req.body || {},
      Array.isArray(secretHeader) ? secretHeader[0] : secretHeader
    );
    if (!result.authorized) {
      res.status(401).json({ ok: false });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Mount Vite middleware in development or static dist in production
  const distPath = path.resolve(process.cwd(), 'dist');
  const isProd =
    (process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER)) &&
    fs.existsSync(distPath);
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartStore POS server listening on http://0.0.0.0:${PORT}`);
    void restoreTelegramBotFromStorageOrEnv();
  });
}

void startServer();
