import type { Bot } from "grammy";
import type { AppConfig } from "../../config/env.js";
import { getDetails } from "../../movie-data/tmdb-client.js";
import { getRatings } from "../../movie-data/mdblist-client.js";
import { escapeHtml, formatDetailCaption, getPoster } from "../../presentation/format.js";
import { detailsKeyboard } from "../../presentation/keyboards.js";
import type { MediaKind } from "../../movie-data/types.js";
import { logSafeFailure } from "../../utils/safe-log.js";

export function registerStartHandler(bot: Bot, config: AppConfig): void {
  bot.command("start", async (ctx) => {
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

    const username = escapeHtml(config.botUsername ? `@${config.botUsername}` : "@your_bot");
    await ctx.reply(
      `<b>MediaDex</b>\n\nFind a movie or series with a command, or search inline in any chat.\n\n` +
      `<b>Quick start</b>\n<code>/search Dune</code>\n\n` +
      `Use <code>/m</code> for movies or <code>/s</code> for series.\n\n` +
      `Type <code>${username} Dune</code> in any chat to search inline.\n\n` +
      `Use /help to see all options.`,
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
    );
  });

  bot.command("help", async (ctx) => {
    const username = escapeHtml(config.botUsername ? `@${config.botUsername}` : "@your_bot");
    await ctx.reply(
      `<b>Search commands</b>\n\n` +
      `<code>/search Dune</code>  Search movies and series\n` +
      `<code>/m Dune</code>       Search movies only\n` +
      `<code>/s Dune</code>       Search series only\n\n` +
      `<b>Inline search</b>\n` +
      `In any chat, type <code>${username} Dune</code>, then choose a result to send.\n\n` +
      `<b>Explore a result</b>\n` +
      `Use Cast &amp; Crew or More Details to expand the result. Trailer opens a YouTube search.\n\n` +
      `Send a command with a title to search. Plain text messages are ignored.`,
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
    );
  });

  bot.command("credits", async (ctx) => {
    await ctx.reply(
      'Movie and TV metadata and images provided by <a href="https://www.themoviedb.org/">TMDB</a>. ' +
      'This product uses the TMDB API but is not endorsed or certified by TMDB.',
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
    );
  });
}
