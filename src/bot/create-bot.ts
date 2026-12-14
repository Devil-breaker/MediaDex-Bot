import { Bot } from "grammy";
import type { AppConfig } from "../config/env.js";
import { registerCallbackHandlers } from "./handlers/callbacks.js";
import { registerInlineSearchHandler } from "./handlers/inline-search.js";
import { registerPrivateSearchHandler } from "./handlers/private-search.js";
import { registerStartHandler } from "./handlers/start.js";

export function createBot(config: AppConfig): Bot {
  const bot = new Bot(config.botToken);

  registerStartHandler(bot, config);
  registerPrivateSearchHandler(bot, config);
  registerInlineSearchHandler(bot, config);
  registerCallbackHandlers(bot, config);

  bot.catch((error) => {
    const cause = error.error instanceof Error ? error.error.name : "UnknownError";
    console.error("Telegram update failed", { cause });
  });

  return bot;
}
