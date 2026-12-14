import type { Bot, Context } from "grammy";
import { getMangaDetails } from "../../manga-data/mangaupdates-client.js";
import { mangaDetailsKeyboard } from "../../manga-data/keyboards.js";
import {
  formatMangaCaption,
  formatMangaMoreDetails,
  formatMangaRelated,
  getMangaPosterUrl,
} from "../../manga-data/presentation.js";
import { logSafeFailure } from "../../utils/safe-log.js";

const callbackPattern = /^mu:(open|more|related|back):(\d{1,15})$/;

async function editMangaMessage(ctx: Context, text: string, keyboard: ReturnType<typeof mangaDetailsKeyboard>, poster?: string): Promise<void> {
  const linkPreviewOptions = poster
    ? { url: poster, prefer_large_media: true, show_above_text: true }
    : { is_disabled: true };
  if (ctx.callbackQuery?.message?.photo) {
    await ctx.editMessageCaption({ caption: text, parse_mode: "MarkdownV2", reply_markup: keyboard });
  } else if (ctx.callbackQuery?.message || ctx.callbackQuery?.inline_message_id) {
    await ctx.editMessageText(text, { parse_mode: "MarkdownV2", reply_markup: keyboard, link_preview_options: linkPreviewOptions });
  } else {
    await ctx.answerCallbackQuery({ text: "Could not update this result.", show_alert: true });
  }
}

export function registerMangaCallbackHandlers(bot: Bot): void {
  bot.callbackQuery(callbackPattern, async (ctx) => {
    const match = callbackPattern.exec(ctx.callbackQuery.data);
    if (!match) return;
    const action = match[1]!;
    const seriesId = Number(match[2]);
    let stage = "mangaupdates_details";
    try {
      const series = await getMangaDetails(seriesId);
      const poster = getMangaPosterUrl(series);
      if (action === "open") {
        const caption = formatMangaCaption(series);
        const keyboard = mangaDetailsKeyboard(series);
        await ctx.answerCallbackQuery();
        stage = "send_result";
        if (poster) await ctx.replyWithPhoto(poster, { caption, parse_mode: "MarkdownV2", reply_markup: keyboard });
        else await ctx.reply(caption, { parse_mode: "MarkdownV2", reply_markup: keyboard });
        return;
      }

      let caption: string;
      let view: "more" | "related" | "main";
      if (action === "back") {
        caption = formatMangaCaption(series);
        view = "main";
      } else if (action === "related") {
        const main = formatMangaCaption(series, 140, 700);
        caption = `${main}\n\n${formatMangaRelated(series, Math.max(40, 1_020 - main.length - 2))}`;
        view = "related";
      } else {
        caption = `${formatMangaCaption(series, 140, 700)}\n\n${formatMangaMoreDetails(series, Math.max(40, 1_020 - 700))}`;
        view = "more";
      }
      await ctx.answerCallbackQuery();
      stage = "edit_result";
      await editMangaMessage(ctx, caption, mangaDetailsKeyboard(series, view), poster);
    } catch (error) {
      logSafeFailure(`manga_callback.${action}.${stage}`, error);
      await ctx.answerCallbackQuery({ text: "Could not load this title right now.", show_alert: true }).catch(() => undefined);
    }
  });
}
