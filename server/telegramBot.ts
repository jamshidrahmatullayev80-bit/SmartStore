import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { TelegramBotStatus } from '../src/types.ts';

interface BotPersistedConfig {
  token: string;
  webAppUrl: string;
  botUsername: string;
  botName: string;
  startedUsers: number[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BOT_CONFIG_FILE = path.join(DATA_DIR, 'telegram-bot.json');
const TOKEN_REGEX = /^\d{5,15}:[A-Za-z0-9_-]{20,64}$/;

const WEBHOOK_SECRET_SEED =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

function getWebhookSecretToken(token: string): string {
  return crypto
    .createHmac('sha256', WEBHOOK_SECRET_SEED)
    .update(token)
    .digest('hex')
    .slice(0, 48);
}

let activeToken: string | null = null;
let activeWebAppUrl: string | null = null;
let botUsername: string | null = null;
let botName: string | null = null;
let menuButtonSet = false;
let lastError: string | null = null;
let tokenSource: 'env' | 'ui' | null = null;
let startedUsers = new Set<number>();
let pollingActive = false;
let pollSessionId = 0;
let updateOffset = 0;

function isRenderEnvironment(): boolean {
  return Boolean(process.env.RENDER || process.env.RENDER_EXTERNAL_URL);
}

function isEphemeralPreviewUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return (
      host.startsWith('ais-dev-') ||
      host.startsWith('ais-pre-') ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function maskToken(token: string | null): string | null {
  if (!token) return null;
  const parts = token.split(':');
  if (parts.length !== 2) return '***';
  return `${parts[0]}:${parts[1].slice(0, 4)}••••${parts[1].slice(-4)}`;
}

export function toPublicSharedUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.startsWith('ais-dev-')) {
      parsed.hostname = 'ais-pre-' + parsed.hostname.slice('ais-dev-'.length);
    }
    return parsed.origin;
  } catch {
    return rawUrl;
  }
}

function normalizeWebAppUrl(candidateUrl?: string): string {
  const raw =
    candidateUrl ||
    process.env.TELEGRAM_WEBAPP_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    process.env.APP_URL ||
    '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Invalid protocol');
    }
    return toPublicSharedUrl(parsed.origin);
  } catch {
    return 'https://t.me';
  }
}

async function tgApi<T>(token: string, method: string, body?: Record<string, unknown>): Promise<T> {
  if (!TOKEN_REGEX.test(token)) {
    throw new Error("Bot token formati noto'g'ri");
  }
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
  if (!json.ok || json.result === undefined) {
    throw new Error(json.description || `Telegram API xatosi (${method})`);
  }
  return json.result;
}

function saveBotConfig(): void {
  if (!activeToken || !botUsername || !botName || !activeWebAppUrl) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const data: BotPersistedConfig = {
    token: activeToken,
    webAppUrl: activeWebAppUrl,
    botUsername,
    botName,
    startedUsers: Array.from(startedUsers),
  };
  fs.writeFileSync(BOT_CONFIG_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function clearBotConfigFile(): void {
  if (fs.existsSync(BOT_CONFIG_FILE)) {
    fs.unlinkSync(BOT_CONFIG_FILE);
  }
}

async function sendOpenAppPrompt(token: string, chatId: number, webAppUrl: string): Promise<void> {
  await tgApi(token, 'sendMessage', {
    chat_id: chatId,
    text: "🏪 SmartStore POS — Professional do'kon boshqaruvi tizimi.\n\nIlovani ochish uchun tugmani bosing:",
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: '⚡ Ilovani ochish',
            web_app: { url: webAppUrl },
          },
        ],
      ],
    },
  });
}

async function processTelegramUpdate(
  token: string,
  webAppUrl: string,
  upd: {
    message?: { chat?: { id: number }; from?: { id: number }; text?: string };
  }
): Promise<void> {
  const chatId = upd.message?.chat?.id;
  if (!chatId) return;

  if (upd.message?.from?.id) {
    startedUsers.add(upd.message.from.id);
    if (tokenSource === 'ui') {
      saveBotConfig();
    }
  }
  await sendOpenAppPrompt(token, chatId, webAppUrl);
}

async function pollLoop(sessionId: number, token: string, webAppUrl: string): Promise<void> {
  pollingActive = true;
  while (pollingActive && sessionId === pollSessionId && activeToken === token) {
    try {
      const updates = await tgApi<
        Array<{
          update_id: number;
          message?: { chat?: { id: number }; from?: { id: number }; text?: string };
        }>
      >(token, 'getUpdates', {
        offset: updateOffset,
        timeout: 20,
        allowed_updates: ['message'],
      });

      lastError = null;
      for (const upd of updates) {
        updateOffset = Math.max(updateOffset, upd.update_id + 1);
        await processTelegramUpdate(token, webAppUrl, upd);
      }
    } catch (err) {
      if (sessionId !== pollSessionId || activeToken !== token) break;
      lastError = err instanceof Error ? err.message : 'Polling xatosi';
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
}

function shouldRunWebhookOnThisServer(resolvedUrl: string): boolean {
  return (
    isRenderEnvironment() &&
    resolvedUrl.startsWith('https://') &&
    resolvedUrl !== 'https://t.me' &&
    !isEphemeralPreviewUrl(resolvedUrl)
  );
}

function shouldSkipLocalPollingForExternalHost(resolvedUrl: string): boolean {
  // When running outside Render (e.g. AI Studio preview) and user configures a live external HTTPS site
  // such as https://smartstore-baic.onrender.com, update Telegram menu button without stealing polling.
  return !isRenderEnvironment() && resolvedUrl.startsWith('https://') && !isEphemeralPreviewUrl(resolvedUrl);
}

export async function connectTelegramBot(
  rawToken: string,
  appUrlCandidate?: string,
  source: 'env' | 'ui' = 'ui'
): Promise<TelegramBotStatus> {
  const token = rawToken.trim();
  if (!TOKEN_REGEX.test(token)) {
    throw new Error("Telegram Bot Token formati noto'g'ri (masalan: 123456789:ABCdef...)");
  }

  const me = await tgApi<{ id: number; is_bot: boolean; first_name: string; username: string }>(token, 'getMe');
  const resolvedUrl = normalizeWebAppUrl(appUrlCandidate);

  // Configure the persistent Menu Button inside Telegram bot so users open the app in 1 tap
  let menuOk = false;
  if (resolvedUrl.startsWith('https://')) {
    try {
      await tgApi(token, 'setChatMenuButton', {
        menu_button: {
          type: 'web_app',
          text: 'Ilovani ochish',
          web_app: { url: resolvedUrl },
        },
      });
      menuOk = true;
    } catch {
      menuOk = false;
    }
  }

  activeToken = token;
  activeWebAppUrl = resolvedUrl;
  botUsername = me.username;
  botName = me.first_name;
  menuButtonSet = menuOk;
  tokenSource = source;
  lastError = null;
  updateOffset = 0;

  if (source === 'ui' && !shouldSkipLocalPollingForExternalHost(resolvedUrl)) {
    saveBotConfig();
  }

  // Stop any previous poll loop cleanly
  pollSessionId += 1;
  pollingActive = false;

  if (shouldRunWebhookOnThisServer(resolvedUrl)) {
    const webhookUrl = `${resolvedUrl}/api/telegram/webhook`;
    const secretToken = getWebhookSecretToken(token);
    try {
      await tgApi(token, 'setWebhook', {
        url: webhookUrl,
        secret_token: secretToken,
        allowed_updates: ['message'],
        drop_pending_updates: false,
      });
    } catch (err) {
      // Fallback to polling if webhook setup fails for any reason
      lastError = err instanceof Error ? err.message : 'Webhook xatosi';
      await tgApi(token, 'deleteWebhook', { drop_pending_updates: false }).catch(() => undefined);
      void pollLoop(pollSessionId, token, resolvedUrl);
    }
  } else if (shouldSkipLocalPollingForExternalHost(resolvedUrl)) {
    // External production server already handles updates; do not deleteWebhook or steal getUpdates.
    lastError = null;
  } else {
    await tgApi(token, 'deleteWebhook', { drop_pending_updates: false });
    void pollLoop(pollSessionId, token, resolvedUrl);
  }

  return getTelegramBotStatus();
}

export function disconnectTelegramBot(): TelegramBotStatus {
  pollSessionId += 1;
  pollingActive = false;
  activeToken = null;
  activeWebAppUrl = null;
  botUsername = null;
  botName = null;
  menuButtonSet = false;
  lastError = null;
  tokenSource = null;
  clearBotConfigFile();
  return getTelegramBotStatus();
}

export function getTelegramBotStatus(): TelegramBotStatus {
  return {
    connected: Boolean(activeToken && botUsername),
    botUsername,
    botName,
    tokenHint: maskToken(activeToken),
    webAppUrl: activeWebAppUrl,
    menuButtonSet,
    startedUsersCount: startedUsers.size,
    lastError,
    source: tokenSource,
  };
}

export async function updateTelegramWebAppUrl(nextUrl: string): Promise<TelegramBotStatus> {
  const tokenToUse = activeToken || process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
  if (!tokenToUse || !TOKEN_REGEX.test(tokenToUse)) {
    throw new Error('Avval Telegram Bot Tokenni ulang');
  }
  const resolvedUrl = normalizeWebAppUrl(nextUrl);
  if (!resolvedUrl.startsWith('https://')) {
    throw new Error("Telegram WebApp uchun faqat HTTPS manzil bo'lishi kerak");
  }

  if (!activeToken || !botUsername) {
    return connectTelegramBot(tokenToUse, resolvedUrl, 'ui');
  }

  let menuOk = false;
  try {
    await tgApi(activeToken, 'setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'Ilovani ochish',
        web_app: { url: resolvedUrl },
      },
    });
    menuOk = true;
  } catch {
    menuOk = false;
  }

  activeWebAppUrl = resolvedUrl;
  menuButtonSet = menuOk;
  if (tokenSource === 'ui' && !shouldSkipLocalPollingForExternalHost(resolvedUrl)) {
    saveBotConfig();
  }

  pollSessionId += 1;
  pollingActive = false;

  if (shouldRunWebhookOnThisServer(resolvedUrl)) {
    const webhookUrl = `${resolvedUrl}/api/telegram/webhook`;
    await tgApi(activeToken, 'setWebhook', {
      url: webhookUrl,
      secret_token: getWebhookSecretToken(activeToken),
      allowed_updates: ['message'],
      drop_pending_updates: false,
    }).catch(() => undefined);
  } else if (!shouldSkipLocalPollingForExternalHost(resolvedUrl)) {
    void pollLoop(pollSessionId, activeToken, resolvedUrl);
  }

  return getTelegramBotStatus();
}

export async function handleTelegramWebhookUpdate(
  update: { message?: { chat?: { id: number }; from?: { id: number }; text?: string } },
  secretHeader?: string
): Promise<{ authorized: boolean }> {
  if (!activeToken || !activeWebAppUrl) {
    return { authorized: false };
  }
  const expected = getWebhookSecretToken(activeToken);
  const provided = typeof secretHeader === 'string' ? secretHeader.trim() : '';
  if (
    !provided ||
    provided.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'))
  ) {
    return { authorized: false };
  }

  try {
    await processTelegramUpdate(activeToken, activeWebAppUrl, update || {});
    lastError = null;
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Webhook qayta ishlash xatosi';
  }
  return { authorized: true };
}

export async function restoreTelegramBotFromStorageOrEnv(): Promise<void> {
  const defaultExternalUrl =
    process.env.TELEGRAM_WEBAPP_URL || process.env.RENDER_EXTERNAL_URL || process.env.APP_URL;
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim();

  // Never hijack a live production bot from an unpublished/ephemeral AI Studio dev preview!
  if (!isRenderEnvironment()) {
    const candidate = defaultExternalUrl ? normalizeWebAppUrl(defaultExternalUrl) : '';
    if (!candidate || isEphemeralPreviewUrl(candidate)) {
      if (fs.existsSync(BOT_CONFIG_FILE)) {
        try {
          const raw = JSON.parse(fs.readFileSync(BOT_CONFIG_FILE, 'utf8')) as BotPersistedConfig;
          if (raw.webAppUrl && !isEphemeralPreviewUrl(raw.webAppUrl) && raw.token && TOKEN_REGEX.test(raw.token)) {
            startedUsers = new Set(Array.isArray(raw.startedUsers) ? raw.startedUsers : []);
            await connectTelegramBot(raw.token, raw.webAppUrl, 'ui');
          }
        } catch {
          // Ignore invalid persisted config
        }
      }
      return;
    }
  }

  if (envToken && TOKEN_REGEX.test(envToken)) {
    try {
      await connectTelegramBot(envToken, defaultExternalUrl, 'env');
      return;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Env bot ulanish xatosi';
    }
  }

  if (fs.existsSync(BOT_CONFIG_FILE)) {
    try {
      const raw = JSON.parse(fs.readFileSync(BOT_CONFIG_FILE, 'utf8')) as BotPersistedConfig;
      if (raw.token && TOKEN_REGEX.test(raw.token)) {
        startedUsers = new Set(Array.isArray(raw.startedUsers) ? raw.startedUsers : []);
        const upgradedUrl = toPublicSharedUrl(defaultExternalUrl || raw.webAppUrl || '');
        await connectTelegramBot(raw.token, upgradedUrl, 'ui');
      }
    } catch {
      // Ignore invalid persisted config
    }
  }
}
