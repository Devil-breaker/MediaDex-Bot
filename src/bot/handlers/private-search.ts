import type { Bot, Context } from "grammy";
import type { AppConfig } from "../../config/env.js";
import type { MediaKind } from "../../movie-data/types.js";
import { searchTitles } from "../../movie-data/tmdb-client.js";
import { searchKeyboard } from "../../presentation/keyboards.js";
import { logSafeFailure } from "../../utils/safe-log.js";
import { replyToCurrentMessage } from "../../utils/reply-context.js";
import { cacheSearchList, encodeSearchListContext } from "../../utils/search-list-context.js";

export function registerPrivateSearchHandler(bot: Bot, config: AppConfig): void {
  const handleSearch = async (ctx: Context, text: string, kind?: MediaKind): Promise<void> => {
    const query = text.trim();
    if (query.length < 2) {
      const command = kind === "movie" ? "/m" : kind === "tv" ? "/s" : "/search";
      await ctx.reply(`Add a title after the command, like <code>${command} Dune</code>.`, { ...replyToCurrentMessage(ctx), parse_mode: "HTML" });
      return;
    }

    let stage = "tmdb_search";
    try {
      const results = await searchTitles(query, config.tmdbApiKey, kind);
      if (results.length === 0) {
        const category = kind === "movie" ? "movie" : kind === "tv" ? "series" : "movie or series";
        await ctx.reply(`I couldn’t find a matching ${category}. Try adding the release year.`, replyToCurrentMessage(ctx));
        return;
      }
      const replyToMessageId = ctx.message?.message_id ?? ctx.channelPost?.message_id;
      const searchContext = encodeSearchListContext({ source: "tmdb", ...(kind ? { kind } : {}), ...(replyToMessageId ? { replyToMessageId } : {}) }, query);
      cacheSearchList(searchContext, results);
      stage = "telegram_reply";
      await ctx.reply("Choose a title:", {
        ...replyToCurrentMessage(ctx),
        reply_markup: searchKeyboard(results, replyToMessageId, searchContext),
      });
    } catch (error) {
      logSafeFailure(`private_search.${stage}`, error);
      await ctx.reply("Search is temporarily unavailable. Please try again shortly.", replyToCurrentMessage(ctx));
    }
  };

  const handleCommand = (ctx: Context, text: string): Promise<void> | undefined => {
    const match = /^\/(search|m|s)(?:@([A-Za-z0-9_]+))?(?:\s+([\s\S]*))?$/i.exec(text.trim());
    if (!match) return undefined;
    const [, command, target, query = ""] = match;
    if (target && (!config.botUsername || target.toLowerCase() !== config.botUsername.toLowerCase())) return undefined;
    const normalizedCommand = command!.toLowerCase();
    const kind = normalizedCommand === "m" ? "movie" : normalizedCommand === "s" ? "tv" : undefined;
    return handleSearch(ctx, query, kind);
  };

  bot.on("message:text", (ctx) => handleCommand(ctx, ctx.message.text));
  bot.on("channel_post:text", (ctx) => handleCommand(ctx, ctx.channelPost.text));
}
