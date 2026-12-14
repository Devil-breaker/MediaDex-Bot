export interface AppConfig {
  botToken: string;
  botUsername?: string;
  tmdbApiKey: string;
  mdblistApiKey?: string;
  webhookSecret?: string;
  ownerTelegramId: number;
}

function optional(value: string | undefined): string | undefined {
  const cleaned = value?.trim();
  return cleaned ? cleaned : undefined;
}

export function getConfig(): AppConfig {
  const botToken = optional(process.env.BOT_TOKEN);
  const tmdbApiKey = optional(process.env.TMDB_API_KEY);
  const botUsername = optional(process.env.BOT_USERNAME)?.replace(/^@/, "");
  const mdblistApiKey = optional(process.env.MDBLIST_API_KEY);
  const webhookSecret = optional(process.env.TELEGRAM_WEBHOOK_SECRET);
  const ownerIdText = optional(process.env.OWNER_TELEGRAM_ID);
  const ownerTelegramId = ownerIdText ? Number(ownerIdText) : undefined;

  if (!botToken) throw new Error("BOT_TOKEN is required");
  if (!tmdbApiKey) throw new Error("TMDB_API_KEY is required");
  if (!ownerIdText || !Number.isSafeInteger(ownerTelegramId) || ownerTelegramId! <= 0) {
    throw new Error("OWNER_TELEGRAM_ID is required and must be a positive integer");
  }

  return {
    botToken,
    tmdbApiKey,
    ...(botUsername ? { botUsername } : {}),
    ...(mdblistApiKey ? { mdblistApiKey } : {}),
    ...(webhookSecret ? { webhookSecret } : {}),
    ownerTelegramId: ownerTelegramId!,
  };
}
