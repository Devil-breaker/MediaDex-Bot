import type { Bot } from "grammy";
import { logSafeFailure } from "../../utils/safe-log.js";

export function registerSearchResultsNavigationHandler(bot: Bot): void {
  bot.callbackQuery("results", async (ctx) => {
    if (!ctx.callbackQuery.message) {
      await ctx.answerCallbackQuery({ text: "Search results are available in the chat.", show_alert: true });
      return;
    }

    try {
      await ctx.deleteMessage();
      await ctx.answerCallbackQuery();
    } catch (error) {
      logSafeFailure("search_results_back.delete_result", error);
      await ctx.answerCallbackQuery({ text: "Could not close this result. The search list is still in the chat.", show_alert: true }).catch(() => undefined);
    }
  });
}
