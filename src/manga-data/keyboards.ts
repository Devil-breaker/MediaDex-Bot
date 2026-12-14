import { InlineKeyboard } from "grammy";
import { mangaResultLabel } from "./presentation.js";
import type { MangaSeries } from "./types.js";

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

export function mangaSearchKeyboard(results: MangaSeries[]): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  for (const result of results) keyboard.text(mangaResultLabel(result).slice(0, 60), `mu:open:${result.series_id}`).row();
  return keyboard;
}

export function mangaDetailsKeyboard(series: MangaSeries, view: MangaView = "main"): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  if (view === "main") {
    keyboard.text("More Details", `mu:more:${series.series_id}`).text("Related Titles", `mu:related:${series.series_id}`);
  } else if (view === "more") {
    keyboard.text("← Back", `mu:back:${series.series_id}`).text("Related Titles", `mu:related:${series.series_id}`);
  } else {
    keyboard.text("← Back", `mu:back:${series.series_id}`).text("More Details", `mu:more:${series.series_id}`);
  }
  return keyboard.url("MangaUpdates ↗", mangaUpdatesUrl(series));
}

export function mangaInlineKeyboard(series: MangaSeries): InlineKeyboard {
  return new InlineKeyboard()
    .text("More Details", `mu:more:${series.series_id}`)
    .text("Related Titles", `mu:related:${series.series_id}`)
    .row()
    .url("MangaUpdates ↗", mangaUpdatesUrl(series));
}
