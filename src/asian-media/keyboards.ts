import { InlineKeyboard } from "grammy";
import type { KuryanaDetails, KuryanaSearchTitle } from "./types.js";
import { asianResultLabel, getAsianYear } from "./presentation.js";

function identifier(item: Pick<KuryanaSearchTitle, "id" | "slug"> | KuryanaDetails): string {
  return item.slug || String(item.id);
}

export function asianSearchKeyboard(results: KuryanaSearchTitle[]): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  for (const result of results) {
    keyboard.text(asianResultLabel(result).slice(0, 60), `a:open:${identifier(result)}`).row();
  }
  return keyboard;
}

export function asianDetailsKeyboard(details: KuryanaDetails, view: "main" | "cast" | "more" = "main"): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  if (view === "main") {
    keyboard.text("Cast & Crew", `a:cast:${identifier(details)}`).text("More Details", `a:more:${identifier(details)}`);
  } else if (view === "cast") {
    keyboard.text("← Back", `a:back:${identifier(details)}`).text("More Details", `a:more:${identifier(details)}`);
  } else {
    keyboard.text("← Back", `a:back:${identifier(details)}`).text("Cast & Crew", `a:cast:${identifier(details)}`);
  }
  const title = details.title ?? "Asian title";
  const year = getAsianYear(details) ?? "";
  return keyboard.url("Trailer", `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${year} official trailer`)}`);
}

export function asianInlineKeyboard(result: KuryanaSearchTitle): InlineKeyboard {
  const keyboard = new InlineKeyboard()
    .text("Cast & Crew", `a:cast:${identifier(result)}`)
    .text("More Details", `a:more:${identifier(result)}`);
  const year = getAsianYear(result) ?? "";
  return keyboard.url("Trailer", `https://www.youtube.com/results?search_query=${encodeURIComponent(`${result.title} ${year} official trailer`)}`);
}
