import type { Bot, Context } from "grammy";
import { searchMangaTitles } from "../../manga-data/mangaupdates-client.js";
import { mangaSearchKeyboard } from "../../manga-data/keyboards.js";
import { logSafeFailure } from "../../utils/safe-log.js";

export function parseMangaInlineQuery(raw: string): string | undefined {
  const match = /^\.m(?:\s+([\s\S]*))?$/i.exec(raw.trim());
  return match ? (match[1] ?? "").trim() : undefined;
}

export async function replyWithMangaSearch(ctx: Context, query: string): Promise<void> {
  const normalized = query.trim();
  if (normalized.length < 2) {
    await ctx.reply("Add a title after the command, like <code>/manga One Piece</code>.", { parse_mode: "HTML" });
    return;
  }

  let stage = "mangaupdates_search";
  try {
    const results = await searchMangaTitles(normalized);
    if (results.length === 0) {
      await ctx.reply("No matching manga or novel was found. Try another title or add its publication year.");
      return;
    }
    stage = "telegram_reply";
    await ctx.reply("Choose a manga, manhwa, manhua, novel, or webtoon:", { reply_markup: mangaSearchKeyboard(results) });
  } catch (error) {
    logSafeFailure(`manga_search.${stage}`, error);
    await ctx.reply("Manga search is temporarily unavailable. Please try again shortly.");
  }
}

export function registerMangaSearchHandler(bot: Bot): void {
  bot.command("manga", (ctx) => replyWithMangaSearch(ctx, ctx.match));

  bot.on("channel_post:text", async (ctx, next) => {
    const match = /^\/manga(?:@([A-Za-z0-9_]+))?(?:\s+([\s\S]*))?$/i.exec(ctx.channelPost.text.trim());
    if (!match) return next();
    const [, target, query = ""] = match;
    const botUsername = ctx.me.username;
    if (target && target.toLowerCase() !== (botUsername ?? "").toLowerCase()) return next();
    return replyWithMangaSearch(ctx, query);
  });
}
