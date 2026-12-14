import { InlineKeyboard } from "grammy";
import type { MediaKind, TmdbDetails, TmdbSearchResult } from "../movie-data/types.js";
import { getReleaseLabel, getTitle, getYear } from "../movie-data/tmdb-client.js";
import { resultLabel } from "./format.js";

export function detailsKeyboard(details: TmdbDetails, kind: MediaKind, view: "main" | "cast" | "more" = "main"): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  if (view === "main") {
    keyboard.text("Cast & Crew", `cast:${kind}:${details.id}`).text("More Details", `more:${kind}:${details.id}`);
  } else if (view === "cast") {
    keyboard.text("← Back", `back:${kind}:${details.id}`).text("More Details", `more:${kind}:${details.id}`);
  } else {
    keyboard.text("← Back", `back:${kind}:${details.id}`).text("Cast & Crew", `cast:${kind}:${details.id}`);
  }
  const trailer = details.videos?.results?.find((video) => video.site === "YouTube" && video.type === "Trailer");
  const title = details.title ?? details.name ?? "movie";
  const year = getReleaseLabel(details, kind) ?? "";
  const trailerUrl = trailer
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${year} official trailer`)}`;
  return keyboard.url("Trailer", trailerUrl);
}

export function searchKeyboard(results: TmdbSearchResult[]): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  for (const result of results) {
    const label = `${resultLabel(result)} · Type: ${result.kind === "movie" ? "Movie" : "Series"}`;
    keyboard.text(label.slice(0, 60), `open:${result.kind}:${result.item.id}`).row();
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
