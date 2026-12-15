import { Bot } from "grammy";
import type { AppConfig } from "../config/env.js";
import { registerCallbackHandlers } from "./handlers/callbacks.js";
import { registerAsianCallbackHandlers } from "./handlers/asian-callbacks.js";
import { registerAsianSearchHandler } from "./handlers/asian-search.js";
import { registerMangaCallbackHandlers } from "./handlers/manga-callbacks.js";
import { registerMangaSearchHandler } from "./handlers/manga-search.js";
import { registerSearchResultsNavigationHandler } from "./handlers/search-results-navigation.js";
import { registerInlineSearchHandler } from "./handlers/inline-search.js";
import { registerPrivateSearchHandler } from "./handlers/private-search.js";
import { registerStartHandler } from "./handlers/start.js";

export function createBot(config: AppConfig): Bot {
  const bot = new Bot(config.botToken);

  registerStartHandler(bot, config);
  registerSearchResultsNavigationHandler(bot);
  registerAsianSearchHandler(bot, config);
  registerMangaSearchHandler(bot);
  registerPrivateSearchHandler(bot, config);
  registerInlineSearchHandler(bot, config);
  registerAsianCallbackHandlers(bot, config);
  registerMangaCallbackHandlers(bot);
  registerCallbackHandlers(bot, config);

  bot.catch((error) => {
    const cause = error.error instanceof Error ? error.error.name : "UnknownError";
    console.error("Telegram update failed", { cause });
  });

  return bot;
}
