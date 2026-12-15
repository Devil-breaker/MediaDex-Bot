import { InlineKeyboard } from "grammy";
import type { MediaKind, TmdbDetails, TmdbSearchResult } from "../movie-data/types.js";
import { getReleaseLabel, getTitle, getYear } from "../movie-data/tmdb-client.js";
import { resultLabel } from "./format.js";
import { encodeReplyMessageId } from "../utils/reply-context.js";

export function detailsKeyboard(details: TmdbDetails, kind: MediaKind, view: "main" | "cast" | "more" = "main", searchContext?: string): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const resultsContext = searchContext ? `:c${searchContext}` : "";
  if (view === "main") {
    keyboard.text("Cast & Crew", `cast:${kind}:${details.id}${resultsContext}`).text("More Details", `more:${kind}:${details.id}${resultsContext}`);
  } else if (view === "cast") {
    keyboard.text("← Back", `back:${kind}:${details.id}${resultsContext}`).text("More Details", `more:${kind}:${details.id}${resultsContext}`);
  } else {
    keyboard.text("← Back", `back:${kind}:${details.id}${resultsContext}`).text("Cast & Crew", `cast:${kind}:${details.id}${resultsContext}`);
  }
  const trailer = details.videos?.results?.find((video) => video.site === "YouTube" && video.type === "Trailer");
  const title = details.title ?? details.name ?? "movie";
  const year = getReleaseLabel(details, kind) ?? "";
  const trailerUrl = trailer
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${year} official trailer`)}`;
  keyboard.url("Trailer", trailerUrl);
  if (searchContext) keyboard.row().text("← Search results", `results:${searchContext}`);
  return keyboard;
}

export function searchKeyboard(results: TmdbSearchResult[], replyToMessageId?: number, searchContext?: string): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const replyContext = searchContext ? `:c${searchContext}` : encodeReplyMessageId(replyToMessageId);
  for (const result of results) {
    const label = resultLabel(result);
    const callbackData = `open:${result.kind}:${result.item.id}${replyContext}`;
    const safeCallbackData = callbackData.length <= 64 ? callbackData : `open:${result.kind}:${result.item.id}${encodeReplyMessageId(replyToMessageId)}`;
    keyboard.text(label.slice(0, 60), safeCallbackData).row();
  }
  return keyboard;
}

export function inlineResultKeyboard(result: TmdbSearchResult): InlineKeyboard {
  const keyboard = new InlineKeyboard()
    .text("Cast & Crew", `cast:${result.kind}:${result.item.id}`)
    .text("More Details", `more:${result.kind}:${result.item.id}`);
  const title = getTitle(result.item);
  const year = getYear(result.item) ?? "";
  const trailerSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${year} official trailer`)}`;
  return keyboard.url("Trailer", trailerSearch);
}
