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
  const raw = candidateUrl || process.env.RENDER_EXTERNAL_URL || process.env.APP_URL || '';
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
    text: '🏪 SmartStore POS — Professional do\'kon boshqaruvi tizimi.\n\nIlovani ochish uchun tugmani bosing:',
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
        const chatId = upd.message?.chat?.id;
        if (chatId) {
          if (upd.message?.from?.id) {
            startedUsers.add(upd.message.from.id);
            saveBotConfig();
          }
          await sendOpenAppPrompt(token, chatId, webAppUrl);
        }
      }
    } catch (err) {
      if (sessionId !== pollSessionId || activeToken !== token) break;
      lastError = err instanceof Error ? err.message : 'Polling xatosi';
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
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

  // Remove any stale webhook so long-polling works cleanly
  await tgApi(token, 'deleteWebhook', { drop_pending_updates: false });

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

  if (source === 'ui') {
    saveBotConfig();
  }

  pollSessionId += 1;
  void pollLoop(pollSessionId, token, resolvedUrl);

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
  if (!activeToken || !botUsername) {
    throw new Error('Avval Telegram Bot Tokenni ulang');
  }
  const resolvedUrl = normalizeWebAppUrl(nextUrl);
  if (!resolvedUrl.startsWith('https://')) {
    throw new Error("Telegram WebApp uchun faqat HTTPS manzil bo'lishi kerak");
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
  if (tokenSource === 'ui') {
    saveBotConfig();
  }
  pollSessionId += 1;
  void pollLoop(pollSessionId, activeToken, resolvedUrl);
  return getTelegramBotStatus();
}

export async function restoreTelegramBotFromStorageOrEnv(): Promise<void> {
  const defaultExternalUrl = process.env.RENDER_EXTERNAL_URL || process.env.APP_URL;
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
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
