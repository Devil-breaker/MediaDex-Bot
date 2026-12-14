import type { Bot } from "grammy";
import type { AppConfig } from "../../config/env.js";
import { getPosterRatingScores, getRatings } from "../../movie-data/mdblist-client.js";
import { getDetails, searchTitles } from "../../movie-data/tmdb-client.js";
import { formatSearchCaption, getPoster, resultLabel } from "../../presentation/format.js";
import { inlineResultKeyboard } from "../../presentation/keyboards.js";
import { logSafeFailure } from "../../utils/safe-log.js";

export function registerInlineSearchHandler(bot: Bot, config: AppConfig): void {
  bot.on("inline_query", async (ctx) => {
    const query = ctx.inlineQuery.query.trim();
    if (query.length < 2) {
      await ctx.answerInlineQuery([], { cache_time: 0, is_personal: true });
      return;
    }

    let stage = "tmdb_search";
    try {
      const results = (await searchTitles(query, config.tmdbApiKey)).slice(0, 5);
      stage = "rating_and_result_build";
      const inlineResults = await Promise.all(results.map(async (result) => {
        const [ratings, details] = await Promise.all([
          getRatings(result.item.id, result.kind, config.mdblistApiKey),
          getDetails(result.item.id, result.kind, config.tmdbApiKey).catch((error: unknown) => {
            logSafeFailure("inline_search.tmdb_details", error);
            return undefined;
          }),
        ]);
        const caption = formatSearchCaption(result, details);
        const keyboard = inlineResultKeyboard(result);
        const poster = getPoster(result.item, result.kind, ratings);
        const title = resultLabel(result);
        const imdb = getPosterRatingScores(ratings).imdb;
        const description = `Type: ${result.kind === "movie" ? "Movie" : "Series"}${imdb ? ` · IMDb ${imdb}/10` : ""}`;
        if (poster) {
          // Use a photo result so Telegram sends the poster as media instead of rendering
          // it as a tappable link preview. Clients then display the portrait image uncropped.
          return {
            type: "photo" as const,
            id: `${result.kind}-${result.item.id}`,
            photo_url: poster,
            thumbnail_url: poster,
            title,
            description,
            caption,
            parse_mode: "MarkdownV2" as const,
            reply_markup: keyboard,
          };
        }
        return {
          type: "article" as const,
          id: `${result.kind}-${result.item.id}`,
          title,
          description,
          reply_markup: keyboard,
          input_message_content: {
            message_text: caption,
            parse_mode: "MarkdownV2" as const,
            link_preview_options: { is_disabled: true },
          },
        };
      }));
      stage = "telegram_answer_inline_query";
      await ctx.answerInlineQuery(inlineResults, { cache_time: 0, is_personal: true });
    } catch (error) {
      logSafeFailure(`inline_search.${stage}`, error);
      await ctx.answerInlineQuery([], { cache_time: 0, is_personal: true });
    }
  });
}
