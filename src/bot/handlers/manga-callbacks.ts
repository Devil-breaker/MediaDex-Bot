import { GrammyError, type Bot, type Context } from "grammy";
import { getMangaDetails } from "../../manga-data/mangaupdates-client.js";
import { mangaDetailsKeyboard } from "../../manga-data/keyboards.js";
import {
  formatMangaCaption,
  formatMangaMoreDetails,
  formatMangaRelated,
  getMangaPosterUrl,
} from "../../manga-data/presentation.js";
import { logSafeFailure } from "../../utils/safe-log.js";
import { decodeReplyMessageId, replyToMessage } from "../../utils/reply-context.js";
import { decodeSearchListContext } from "../../utils/search-list-context.js";

const callbackPattern = /^mu:(open|more|related|back):(\d{1,15})(?::c([A-Za-z0-9_-]{1,256}))?(:r)?(?::q([0-9a-z]+))?$/i;

async function editMangaMessage(ctx: Context, text: string, keyboard: ReturnType<typeof mangaDetailsKeyboard>, poster?: string): Promise<void> {
  const linkPreviewOptions = poster
    ? { url: poster, prefer_large_media: true, show_above_text: true }
    : { is_disabled: true };
  const isPhoto = Boolean(ctx.callbackQuery?.message?.photo);
  if (!ctx.callbackQuery?.message && !ctx.callbackQuery?.inline_message_id) {
    await ctx.answerCallbackQuery({ text: "Could not update this result.", show_alert: true });
    return;
  }

  try {
    if (isPhoto) {
      await ctx.editMessageCaption({ caption: text, parse_mode: "MarkdownV2", reply_markup: keyboard });
    } else {
      await ctx.editMessageText(text, { parse_mode: "MarkdownV2", reply_markup: keyboard, link_preview_options: linkPreviewOptions });
    }
  } catch (error) {
    if (!(error instanceof GrammyError) || error.error_code !== 400) throw error;

    // Keep the navigation usable if a provider title trips Telegram's Markdown
    // entity parser or its caption limit. This fallback intentionally uses plain text.
    const plainText = text
      .replace(/\\([_*\[\]()~`>#+\-=|{}.!\\])/g, "$1")
      .replace(/\*+/g, "")
      .replace(/\|\|/g, "")
      .replace(/^>+/gm, "");
    if (isPhoto) {
      await ctx.editMessageCaption({ caption: plainText.slice(0, 1_024), reply_markup: keyboard });
    } else {
      await ctx.editMessageText(plainText.slice(0, 4_096), { reply_markup: keyboard, link_preview_options: { is_disabled: true } });
    }
  }
}

export function registerMangaCallbackHandlers(bot: Bot): void {
  bot.callbackQuery(callbackPattern, async (ctx) => {
    const match = callbackPattern.exec(ctx.callbackQuery.data);
    if (!match) return;
    const action = match[1]!;
    const seriesId = Number(match[2]);
    const searchContext = match[3];
    const originalReply = replyToMessage(
      decodeSearchListContext(searchContext ?? "")?.replyToMessageId
        ?? decodeReplyMessageId(match[5])
        ?? ctx.callbackQuery.message?.reply_to_message?.message_id,
    );
    let stage = "mangaupdates_details";
    try {
      const series = await getMangaDetails(seriesId);
      const poster = getMangaPosterUrl(series);
      if (action === "open") {
        const caption = formatMangaCaption(series);
        const keyboard = mangaDetailsKeyboard(series, "main", searchContext);
        await ctx.answerCallbackQuery();
        stage = "send_result";
        if (poster) await ctx.replyWithPhoto(poster, { ...originalReply, caption, parse_mode: "MarkdownV2", reply_markup: keyboard });
        else await ctx.reply(caption, { ...originalReply, parse_mode: "MarkdownV2", reply_markup: keyboard });
        if (searchContext && ctx.callbackQuery.message) {
          await ctx.deleteMessage().catch((error: unknown) => logSafeFailure("manga_callback.delete_search_list", error));
        }
        return;
      }

      let caption: string;
      let view: "more" | "related" | "main";
      if (action === "back") {
        caption = formatMangaCaption(series);
        view = "main";
      } else if (action === "related") {
        const main = formatMangaCaption(series, 90, 520);
        caption = `${main}\n\n${formatMangaRelated(series, Math.max(40, 900 - main.length - 2))}`;
        view = "related";
      } else {
        caption = `${formatMangaCaption(series, 140, 700)}\n\n${formatMangaMoreDetails(series, Math.max(40, 1_020 - 700))}`;
        view = "more";
      }
      await ctx.answerCallbackQuery();
      stage = "edit_result";
      await editMangaMessage(ctx, caption, mangaDetailsKeyboard(series, view, searchContext), poster);
    } catch (error) {
      logSafeFailure(`manga_callback.${action}.${stage}`, error);
      await ctx.answerCallbackQuery({ text: "Could not load this title right now.", show_alert: true }).catch(() => undefined);
    }
  });
}
