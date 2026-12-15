import type { Bot, Context } from "grammy";
import type { AppConfig } from "../../config/env.js";
import { searchAsianTitles } from "../../asian-media/kuryana-client.js";
import { asianSearchKeyboard } from "../../asian-media/keyboards.js";
import { getAsianMediaType } from "../../asian-media/presentation.js";
import { logSafeFailure } from "../../utils/safe-log.js";
import { replyToCurrentMessage } from "../../utils/reply-context.js";
import { cacheSearchList, encodeSearchListContext } from "../../utils/search-list-context.js";

export function parseAsianInlineQuery(raw: string): string | undefined {
  const match = /^\.a(?:\s+([\s\S]*))?$/i.exec(raw.trim());
  return match ? (match[1] ?? "").trim() : undefined;
}

export async function replyWithAsianSearch(ctx: Context, config: AppConfig, query: string): Promise<void> {
  const normalized = query.trim();
  if (normalized.length < 2) {
    await ctx.reply("Add a title after the command, like <code>/a Parasite</code>.", { ...replyToCurrentMessage(ctx), parse_mode: "HTML" });
    return;
  }

  let stage = "kuryana_search";
  try {
    const results = (await searchAsianTitles(normalized, config.kuryanaBaseUrl))
      .filter((result) => getAsianMediaType(result.type))
      .slice(0, 8);
    if (results.length === 0) {
      await ctx.reply("No matching Asian movie or drama was found. Try the original title or add the release year.", replyToCurrentMessage(ctx));
      return;
    }
    const replyToMessageId = ctx.message?.message_id ?? ctx.channelPost?.message_id;
    const searchContext = encodeSearchListContext({ source: "asian", ...(replyToMessageId ? { replyToMessageId } : {}) }, normalized);
    cacheSearchList(searchContext, results);
    stage = "telegram_reply";
    await ctx.reply("Choose an Asian movie or drama:", {
      ...replyToCurrentMessage(ctx),
      reply_markup: asianSearchKeyboard(results, replyToMessageId, searchContext),
    });
  } catch (error) {
    logSafeFailure(`asian_search.${stage}`, error);
    await ctx.reply("Asian search is temporarily unavailable. Please try again shortly.", replyToCurrentMessage(ctx));
  }
}

export function registerAsianSearchHandler(bot: Bot, config: AppConfig): void {
  bot.command("a", (ctx) => replyWithAsianSearch(ctx, config, ctx.match));

  bot.on("channel_post:text", async (ctx, next) => {
    const match = /^\/a(?:@([A-Za-z0-9_]+))?(?:\s+([\s\S]*))?$/i.exec(ctx.channelPost.text.trim());
    if (!match) return next();
    const [, target, query = ""] = match;
    if (target && (!config.botUsername || target.toLowerCase() !== config.botUsername.toLowerCase())) return next();
    return replyWithAsianSearch(ctx, config, query);
  });
}
