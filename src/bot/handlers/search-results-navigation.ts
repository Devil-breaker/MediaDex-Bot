import type { Bot } from "grammy";
import { asianSearchKeyboard } from "../../asian-media/keyboards.js";
import { mangaSearchKeyboard } from "../../manga-data/keyboards.js";
import { searchKeyboard } from "../../presentation/keyboards.js";
import type { KuryanaSearchTitle } from "../../asian-media/types.js";
import type { MangaSeries } from "../../manga-data/types.js";
import type { TmdbSearchResult } from "../../movie-data/types.js";
import { getCachedSearchList, decodeSearchListContext } from "../../utils/search-list-context.js";
import { logSafeFailure } from "../../utils/safe-log.js";
import { replyToMessage } from "../../utils/reply-context.js";

type RestoredList = { text: string; reply_markup: ReturnType<typeof searchKeyboard> };

export function registerSearchResultsNavigationHandler(bot: Bot): void {
  bot.callbackQuery(/^results(?::([A-Za-z0-9_-]{1,256}))?$/, async (ctx) => {
    const token = ctx.match[1];
    // Compatibility with results buttons sent before cached-list restoration.
    if (!token) {
      if (!ctx.callbackQuery.message) {
        await ctx.answerCallbackQuery({ text: "Search results are available in the chat.", show_alert: true });
        return;
      }
      try {
        await ctx.deleteMessage();
        await ctx.answerCallbackQuery();
      } catch (error) {
        logSafeFailure("search_results_back.delete_result", error);
        await ctx.answerCallbackQuery({ text: "Could not close this result.", show_alert: true }).catch(() => undefined);
      }
      return;
    }

    const context = decodeSearchListContext(token);
    if (!context) {
      await ctx.answerCallbackQuery({ text: "This search has expired. Please search again.", show_alert: true });
      return;
    }

    const results = context.source === "tmdb"
      ? getCachedSearchList<TmdbSearchResult>(token)
      : context.source === "asian"
        ? getCachedSearchList<KuryanaSearchTitle>(token)
        : getCachedSearchList<MangaSeries>(token);
    if (!results) {
      await ctx.answerCallbackQuery({
        text: "These search results have expired. Run the search command again.",
        show_alert: true,
      });
      return;
    }

    try {
      const restored: RestoredList = context.source === "tmdb"
        ? { text: "Choose a title:", reply_markup: searchKeyboard(results as TmdbSearchResult[], context.replyToMessageId, token) }
        : context.source === "asian"
          ? { text: "Choose an Asian movie or drama:", reply_markup: asianSearchKeyboard(results as KuryanaSearchTitle[], context.replyToMessageId, token) }
          : { text: "Choose a manga, manhwa, manhua, novel, or webtoon:", reply_markup: mangaSearchKeyboard(results as MangaSeries[], context.replyToMessageId, token) };
      await ctx.answerCallbackQuery();
      await ctx.reply(restored.text, {
        ...replyToMessage(context.replyToMessageId),
        reply_markup: restored.reply_markup,
      });
      if (ctx.callbackQuery.message) {
        await ctx.deleteMessage().catch((error: unknown) => logSafeFailure("search_results_back.delete_result", error));
      }
    } catch (error) {
      logSafeFailure(`search_results_back.${context.source}`, error);
      await ctx.answerCallbackQuery({ text: "Could not restore these results. Please try again.", show_alert: true }).catch(() => undefined);
    }
  });
}
