export interface AppConfig {
  botToken: string;
  botUsername?: string;
  tmdbApiKey: string;
  kuryanaBaseUrl: string;
  mdblistApiKey?: string;
  webhookSecret?: string;
}

function optional(value: string | undefined): string | undefined {
  const cleaned = value?.trim();
  return cleaned ? cleaned : undefined;
}

export function getConfig(): AppConfig {
  const botToken = optional(process.env.BOT_TOKEN);
  const tmdbApiKey = optional(process.env.TMDB_API_KEY);
  const kuryanaBaseUrl = optional(process.env.KURYANA_API_BASE_URL)?.replace(/\/+$/, "")
    ?? "https://kuryana-bay.vercel.app";
  const botUsername = optional(process.env.BOT_USERNAME)?.replace(/^@/, "");
  const mdblistApiKey = optional(process.env.MDBLIST_API_KEY);
  const webhookSecret = optional(process.env.TELEGRAM_WEBHOOK_SECRET);
  if (!botToken) throw new Error("BOT_TOKEN is required");
  if (!tmdbApiKey) throw new Error("TMDB_API_KEY is required");

  return {
    botToken,
    tmdbApiKey,
    kuryanaBaseUrl,
    ...(botUsername ? { botUsername } : {}),
    ...(mdblistApiKey ? { mdblistApiKey } : {}),
    ...(webhookSecret ? { webhookSecret } : {}),
  };
}
