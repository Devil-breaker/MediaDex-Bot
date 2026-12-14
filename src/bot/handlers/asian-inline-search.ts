import type { Context } from "grammy";
import type { AppConfig } from "../../config/env.js";
import { getAsianDetails, searchAsianTitles } from "../../asian-media/kuryana-client.js";
import { asianInlineKeyboard } from "../../asian-media/keyboards.js";
import {
  asianResultLabel,
  formatAsianCaption,
  formatAsianSearchCaption,
  getAsianMediaType,
  getAsianPosterUrl,
} from "../../asian-media/presentation.js";
import { logSafeFailure } from "../../utils/safe-log.js";

function ratingLabel(rating: number | null | undefined): string | undefined {
  return typeof rating === "number" && Number.isFinite(rating) && rating > 0 && rating <= 10
    ? `MDL rating: ${rating.toFixed(1)}/10`
    : undefined;
}

export async function answerAsianInlineQuery(ctx: Context, config: AppConfig, query: string): Promise<void> {
  if (query.length < 2) {
    await ctx.answerInlineQuery([{
      type: "article",
      id: "asian-search-help",
      title: "Search Asian movies and dramas",
      description: "Type .a followed by a title",
      input_message_content: {
        message_text: "For Asian movies and dramas, search inline with <code>.a Title</code>.",
        parse_mode: "HTML",
      },
    }], { cache_time: 0, is_personal: true });
    return;
  }

  let stage = "kuryana_search";
  try {
    const results = (await searchAsianTitles(query, config.kuryanaBaseUrl))
      .filter((result) => getAsianMediaType(result.type))
      .slice(0, 5);
    stage = "kuryana_details_and_result_build";
    const inlineResults = await Promise.all(results.map(async (result) => {
      const details = await getAsianDetails(result.slug ?? result.id, config.kuryanaBaseUrl).catch((error: unknown) => {
        logSafeFailure("asian_inline.kuryana_details", error);
        return undefined;
      });
      const type = getAsianMediaType(details?.type ?? result.type) ?? "drama";
      const rating = details?.rating ?? result.rating;
      const poster = getAsianPosterUrl(result.id, type, details?.poster ?? result.image, rating);
      const title = asianResultLabel(result);
      const ratingText = ratingLabel(rating);
      const description = `${type === "movie" ? "Asian Movie" : "Asian Drama"}${ratingText ? ` · ${ratingText}` : ""}`;
      return {
        type: "article" as const,
        id: `asian-${result.id}`,
        title,
        description,
        ...(poster ? { thumbnail_url: poster, thumbnail_width: 100, thumbnail_height: 100 } : {}),
        reply_markup: asianInlineKeyboard(result),
        input_message_content: {
          message_text: details ? formatAsianCaption(details) : formatAsianSearchCaption(result),
          parse_mode: "MarkdownV2" as const,
          link_preview_options: poster
            ? { url: poster, prefer_large_media: true, show_above_text: true }
            : { is_disabled: true },
        },
      };
    }));
    stage = "telegram_answer_inline_query";
    await ctx.answerInlineQuery(inlineResults, { cache_time: 0, is_personal: true });
  } catch (error) {
    logSafeFailure(`asian_inline.${stage}`, error);
    await ctx.answerInlineQuery([], { cache_time: 0, is_personal: true });
  }
}
