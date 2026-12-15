import { InlineKeyboard } from "grammy";
import type { KuryanaDetails, KuryanaSearchTitle } from "./types.js";
import { asianResultLabel, getAsianYear } from "./presentation.js";
import { encodeReplyMessageId } from "../utils/reply-context.js";

function identifier(item: Pick<KuryanaSearchTitle, "id" | "slug"> | KuryanaDetails): string {
  return item.slug || String(item.id);
}

export function asianSearchKeyboard(results: KuryanaSearchTitle[], replyToMessageId?: number, searchContext?: string): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const replyContext = searchContext ? `:c${searchContext}` : encodeReplyMessageId(replyToMessageId);
  for (const result of results) {
    // IDs keep callback data compact enough to retain the search context.
    const callbackData = `a:open:${result.id}${replyContext}`;
    const fallback = `a:open:${result.id}${encodeReplyMessageId(replyToMessageId)}`;
    const safeCallbackData = callbackData.length <= 64 ? callbackData : fallback.length <= 64 ? fallback : `a:open:${result.id}`;
    keyboard.text(asianResultLabel(result).slice(0, 60), safeCallbackData).row();
  }
  return keyboard;
}

export function asianDetailsKeyboard(details: KuryanaDetails, view: "main" | "cast" | "more" = "main", searchContext?: string): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const resultsContext = searchContext ? `:c${searchContext}` : "";
  const titleIdentifier = searchContext ? String(details.id) : identifier(details);
  if (view === "main") {
    keyboard.text("Cast & Crew", `a:cast:${titleIdentifier}${resultsContext}`).text("More Details", `a:more:${titleIdentifier}${resultsContext}`);
  } else if (view === "cast") {
    keyboard.text("← Back", `a:back:${titleIdentifier}${resultsContext}`).text("More Details", `a:more:${titleIdentifier}${resultsContext}`);
  } else {
    keyboard.text("← Back", `a:back:${titleIdentifier}${resultsContext}`).text("Cast & Crew", `a:cast:${titleIdentifier}${resultsContext}`);
  }
  const title = details.title ?? "Asian title";
  const year = getAsianYear(details) ?? "";
  keyboard.url("Trailer", `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${year} official trailer`)}`);
  if (searchContext) keyboard.row().text("← Search results", `results:${searchContext}`);
  return keyboard;
}

export function asianInlineKeyboard(result: KuryanaSearchTitle): InlineKeyboard {
  const keyboard = new InlineKeyboard()
    .text("Cast & Crew", `a:cast:${identifier(result)}`)
    .text("More Details", `a:more:${identifier(result)}`);
  const year = getAsianYear(result) ?? "";
  return keyboard.url("Trailer", `https://www.youtube.com/results?search_query=${encodeURIComponent(`${result.title} ${year} official trailer`)}`);
}
