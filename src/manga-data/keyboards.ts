import { InlineKeyboard } from "grammy";
import { mangaResultLabel } from "./presentation.js";
import type { MangaSeries } from "./types.js";
import { encodeReplyMessageId } from "../utils/reply-context.js";

export type MangaView = "main" | "more" | "related";

function mangaUpdatesUrl(series: MangaSeries): string {
  if (series.url) {
    try {
      const url = new URL(series.url);
      if (url.protocol === "https:" && (url.hostname === "mangaupdates.com" || url.hostname.endsWith(".mangaupdates.com"))) return url.href;
    } catch {
      // Use the canonical URL below when a provider URL is malformed.
    }
  }
  return `https://www.mangaupdates.com/series/${series.series_id}`;
}

export function mangaSearchKeyboard(results: MangaSeries[], replyToMessageId?: number, searchContext?: string): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const replyContext = searchContext ? `:c${searchContext}` : encodeReplyMessageId(replyToMessageId);
  for (const result of results) keyboard.text(mangaResultLabel(result).slice(0, 60), `mu:open:${result.series_id}${replyContext}`).row();
  return keyboard;
}

export function mangaDetailsKeyboard(series: MangaSeries, view: MangaView = "main", searchContext?: string): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const resultsContext = searchContext ? `:c${searchContext}` : "";
  if (view === "main") {
    keyboard.text("More Details", `mu:more:${series.series_id}${resultsContext}`).text("Related Titles", `mu:related:${series.series_id}${resultsContext}`);
  } else if (view === "more") {
    keyboard.text("← Back", `mu:back:${series.series_id}${resultsContext}`).text("Related Titles", `mu:related:${series.series_id}${resultsContext}`);
  } else {
    keyboard.text("← Back", `mu:back:${series.series_id}${resultsContext}`).text("More Details", `mu:more:${series.series_id}${resultsContext}`);
  }
  keyboard.url("MangaUpdates ↗", mangaUpdatesUrl(series));
  if (searchContext) keyboard.row().text("← Search results", `results:${searchContext}`);
  return keyboard;
}

export function mangaInlineKeyboard(series: MangaSeries): InlineKeyboard {
  return new InlineKeyboard()
    .text("More Details", `mu:more:${series.series_id}`)
    .text("Related Titles", `mu:related:${series.series_id}`)
    .row()
    .url("MangaUpdates ↗", mangaUpdatesUrl(series));
}
