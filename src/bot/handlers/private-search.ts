import type { Bot } from "grammy";
import type { AppConfig } from "../../config/env.js";
import { searchTitles } from "../../movie-data/tmdb-client.js";
import { searchKeyboard } from "../../presentation/keyboards.js";
import { logSafeFailure } from "../../utils/safe-log.js";

export function registerPrivateSearchHandler(bot: Bot, config: AppConfig): void {
  bot.on("message:text", async (ctx) => {
    if (ctx.chat.type !== "private") return;
    if (ctx.from.id !== config.ownerTelegramId) return;
    const query = ctx.message.text.trim();
    if (query.startsWith("/")) return;
    if (query.length < 2) {
      await ctx.reply("Send at least two characters to search for a movie or series.");
      return;
    }

    let stage = "tmdb_search";
    try {
      const results = await searchTitles(query, config.tmdbApiKey);
      if (results.length === 0) {
        await ctx.reply("I couldn’t find a matching movie or series. Try adding the release year.");
        return;
      }
      stage = "telegram_reply";
      await ctx.reply("Choose a title:", { reply_markup: searchKeyboard(results) });
    } catch (error) {
      logSafeFailure(`private_search.${stage}`, error);
      await ctx.reply("Search is temporarily unavailable. Please try again shortly.");
    }
  });
}
