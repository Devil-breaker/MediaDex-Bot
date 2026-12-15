import type { Bot } from "grammy";
import type { AppConfig } from "../../config/env.js";
import { getDetails } from "../../movie-data/tmdb-client.js";
import { getRatings } from "../../movie-data/mdblist-client.js";
import { escapeHtml, formatDetailCaption, getPoster } from "../../presentation/format.js";
import { detailsKeyboard } from "../../presentation/keyboards.js";
import type { MediaKind } from "../../movie-data/types.js";
import { logSafeFailure } from "../../utils/safe-log.js";

export function registerStartHandler(bot: Bot, config: AppConfig): void {
  bot.command("ping", async (ctx) => {
    await ctx.reply("🟢 <b>MediaDex is online</b>\nThe bot is responding and ready.", { parse_mode: "HTML" });
  });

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
        const caption = formatDetailCaption(details, kind);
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
      `<b>MediaDex</b>\n\nFind movies, series, Asian titles, manga, and novels with a command or inline search.\n\n` +
      `<b>Quick start</b>\n<code>/search Dune</code>\n\n` +
      `Use <code>/m</code> for movies, <code>/s</code> for series, <code>/a</code> for Asian titles, or <code>/manga</code> for manga and novels.\n\n` +
      `Inline: <code>${username} Dune</code>\nAsian: <code>${username} .a Parasite</code>\nManga: <code>${username} .m One Piece</code>\n\n` +
      `Use /help to see all options.`,
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
    );
  });

  bot.command("help", async (ctx) => {
    const username = escapeHtml(config.botUsername ? `@${config.botUsername}` : "@your_bot");
    await ctx.reply(
      `<blockquote><b>MediaDex Help</b>\n\n` +
      `<b>Movies &amp; series</b>\n` +
      `• <code>/search &lt;title&gt;</code> — Search movies and series\n` +
      `• <code>/m &lt;title&gt;</code> — Search movies only\n` +
      `• <code>/s &lt;title&gt;</code> — Search series only\n\n` +
      `<b>Asian movies &amp; dramas</b>\n` +
      `• <code>/a &lt;title&gt;</code> — Search Asian titles\n\n` +
      `<b>Manga &amp; novels</b>\n` +
      `• <code>/manga &lt;title&gt;</code> — Search manga, manhwa, manhua, webtoons, and novels\n\n` +
      `<b>Inline search</b>\n` +
      `Movies &amp; series: <code>${username} Dune</code>\n` +
      `Asian titles: <code>${username} .a Parasite</code>\n` +
      `Manga &amp; novels: <code>${username} .m One Piece</code>\n` +
      `Type the example in any chat, then choose a result to send.\n\n` +
      `<b>Result buttons</b>\n` +
      `Use the buttons below a result to browse its cast, more details, related titles, or trailer when available.\n\n` +
      `Send a command followed by a title to search. Plain text messages are ignored.</blockquote>`,
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
    );
  });

  bot.command("credits", async (ctx) => {
    await ctx.reply(
      'Movie and TV metadata and images provided by <a href="https://www.themoviedb.org/">TMDB</a>. ' +
      'Asian movie and drama data provided by <a href="https://mydramalist.com/">MyDramaList</a> via Kuryana. ' +
      'Manga and novel metadata provided by <a href="https://www.mangaupdates.com/">MangaUpdates</a>. ' +
      'This product uses the TMDB API but is not endorsed or certified by TMDB.',
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
    );
  });
}
