import { InlineKeyboard } from "grammy";
import type { KuryanaDetails, KuryanaSearchTitle } from "./types.js";
import { asianResultLabel, getAsianYear } from "./presentation.js";
import { encodeReplyMessageId } from "../utils/reply-context.js";

function identifier(item: Pick<KuryanaSearchTitle, "id" | "slug"> | KuryanaDetails): string {
  return item.slug || String(item.id);
}

export function asianSearchKeyboard(results: KuryanaSearchTitle[], replyToMessageId?: number): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const replyContext = encodeReplyMessageId(replyToMessageId);
  for (const result of results) {
    const slug = identifier(result);
    let callbackData = `a:open:${slug}${replyContext}`;
    if (callbackData.length > 64) callbackData = `a:open:${result.id}${replyContext}`;
    if (callbackData.length > 64) callbackData = `a:open:${slug}`;
    keyboard.text(asianResultLabel(result).slice(0, 60), callbackData).row();
  }
  return keyboard;
}

export function asianDetailsKeyboard(details: KuryanaDetails, view: "main" | "cast" | "more" = "main", hasSearchResults = false): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const resultsContext = hasSearchResults ? ":r" : "";
  if (view === "main") {
    keyboard.text("Cast & Crew", `a:cast:${identifier(details)}${resultsContext}`).text("More Details", `a:more:${identifier(details)}${resultsContext}`);
  } else if (view === "cast") {
    keyboard.text("← Back", `a:back:${identifier(details)}${resultsContext}`).text("More Details", `a:more:${identifier(details)}${resultsContext}`);
  } else {
    keyboard.text("← Back", `a:back:${identifier(details)}${resultsContext}`).text("Cast & Crew", `a:cast:${identifier(details)}${resultsContext}`);
  }
  const title = details.title ?? "Asian title";
  const year = getAsianYear(details) ?? "";
  keyboard.url("Trailer", `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${year} official trailer`)}`);
  if (hasSearchResults) keyboard.row().text("← Search results", "results");
  return keyboard;
}

export function asianInlineKeyboard(result: KuryanaSearchTitle): InlineKeyboard {
  const keyboard = new InlineKeyboard()
    .text("Cast & Crew", `a:cast:${identifier(result)}`)
    .text("More Details", `a:more:${identifier(result)}`);
  const year = getAsianYear(result) ?? "";
  return keyboard.url("Trailer", `https://www.youtube.com/results?search_query=${encodeURIComponent(`${result.title} ${year} official trailer`)}`);
}
