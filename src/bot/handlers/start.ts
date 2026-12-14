import type { Bot } from "grammy";
import type { AppConfig } from "../../config/env.js";
import { getDetails } from "../../movie-data/tmdb-client.js";
import { getRatings } from "../../movie-data/mdblist-client.js";
import { formatDetailCaption, getPoster } from "../../presentation/format.js";
import { detailsKeyboard } from "../../presentation/keyboards.js";
import type { MediaKind } from "../../movie-data/types.js";
import { logSafeFailure } from "../../utils/safe-log.js";

export function registerStartHandler(bot: Bot, config: AppConfig): void {
  bot.command("start", async (ctx) => {
    if (ctx.chat.type !== "private" || ctx.from?.id !== config.ownerTelegramId) return;
    const payload = ctx.match.trim();
    const parsed = /^details_(movie|tv)_(\d+)$/.exec(payload);
    if (parsed) {
      const kind = parsed[1] as MediaKind;
      const id = Number(parsed[2]);
      try {
        const [details, ratings] = await Promise.all([
          getDetails(id, kind, config.tmdbApiKey),
          getRatings(id, kind, config.mdblistApiKey),
        ]);
        const caption = formatDetailCaption(details, kind, ratings);
        const poster = getPoster(details, kind, ratings);
        if (poster) {
          await ctx.replyWithPhoto(poster, { caption, parse_mode: "MarkdownV2", reply_markup: detailsKeyboard(details, kind) });
        } else {
          await ctx.reply(caption, { parse_mode: "MarkdownV2", reply_markup: detailsKeyboard(details, kind) });
        }
      } catch (error) {
        logSafeFailure("start.load_details", error);
        await ctx.reply("I couldn’t load that title right now. Please try again in a moment.");
      }
      return;
    }

    await ctx.reply(
      "Send me a movie or series title to search. You can also use me inline: type @" +
      (config.botUsername ?? "your_bot") +
      " followed by a title in Telegram.",
    );
  });

  bot.command("help", async (ctx) => {
    if (ctx.chat.type !== "private" || ctx.from?.id !== config.ownerTelegramId) return;
    await ctx.reply(
      "Search in private chat by sending a title, or search inline with @" +
      (config.botUsername ?? "your_bot") +
      " and a title. Use the buttons for cast, full details, and trailers.",
    );
  });

  bot.command("credits", async (ctx) => {
    if (ctx.chat.type !== "private" || ctx.from?.id !== config.ownerTelegramId) return;
    await ctx.reply(
      'Movie and TV metadata and images provided by <a href="https://www.themoviedb.org/">TMDB</a>. ' +
      'This product uses the TMDB API but is not endorsed or certified by TMDB.',
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
    );
  });
}
