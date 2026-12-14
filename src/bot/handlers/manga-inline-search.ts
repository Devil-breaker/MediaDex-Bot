import type { Context } from "grammy";
import { mangaInlineKeyboard } from "../../manga-data/keyboards.js";
import { getMangaPosterUrl, mangaResultLabel, mangaTypeLabel } from "../../manga-data/presentation.js";
import { getMangaDetails, searchMangaTitles } from "../../manga-data/mangaupdates-client.js";
import { formatMangaCaption } from "../../manga-data/presentation.js";
import { logSafeFailure } from "../../utils/safe-log.js";

function scoreLabel(rating: number | null | undefined): string | undefined {
  return typeof rating === "number" && Number.isFinite(rating) && rating > 0 && rating <= 10
    ? `MU ${rating.toFixed(2)}/10`
    : undefined;
}

export async function answerMangaInlineQuery(ctx: Context, query: string): Promise<void> {
  if (query.length < 2) {
    await ctx.answerInlineQuery([{
      type: "article",
      id: "manga-search-help",
      title: "Search manga and novels",
      description: "Type .m followed by a title",
      input_message_content: {
        message_text: "Search MangaUpdates inline with <code>.m Title</code>.",
        parse_mode: "HTML",
      },
    }], { cache_time: 0, is_personal: true });
    return;
  }

  let stage = "mangaupdates_search";
  try {
    const searchResults = (await searchMangaTitles(query)).slice(0, 5);
    stage = "mangaupdates_details";
    const results = await Promise.all(searchResults.map(async (series) => {
      if (series.status?.trim()) return series;
      try {
        const details = await getMangaDetails(series.series_id);
        const status = details.status ?? series.status;
        const completed = details.completed ?? series.completed;
        return {
          ...series,
          ...(status !== undefined ? { status } : {}),
          ...(completed !== undefined ? { completed } : {}),
        };
      } catch (error) {
        logSafeFailure("manga_inline.details", error);
        return series;
      }
    }));
    stage = "telegram_answer_inline_query";
    const inlineResults = results.map((series) => {
      const poster = getMangaPosterUrl(series);
      const score = scoreLabel(series.bayesian_rating);
      return {
        type: "article" as const,
        id: `mu-${series.series_id}`,
        title: mangaResultLabel(series),
        description: `${mangaTypeLabel(series)}${score ? ` · ${score}` : ""}`,
        ...(poster ? { thumbnail_url: poster, thumbnail_width: 100, thumbnail_height: 100 } : {}),
        reply_markup: mangaInlineKeyboard(series),
        input_message_content: {
          message_text: formatMangaCaption(series),
          parse_mode: "MarkdownV2" as const,
          link_preview_options: poster
            ? { url: poster, prefer_large_media: true, show_above_text: true }
            : { is_disabled: true },
        },
      };
    });
    await ctx.answerInlineQuery(inlineResults, { cache_time: 0, is_personal: true });
  } catch (error) {
    logSafeFailure(`manga_inline.${stage}`, error);
    await ctx.answerInlineQuery([], { cache_time: 0, is_personal: true });
  }
}
