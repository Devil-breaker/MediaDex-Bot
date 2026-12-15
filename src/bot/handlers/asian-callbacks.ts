import type { Bot, Context } from "grammy";
import type { AppConfig } from "../../config/env.js";
import { getAsianCredits, getAsianDetails } from "../../asian-media/kuryana-client.js";
import { asianDetailsKeyboard } from "../../asian-media/keyboards.js";
import {
  formatAsianCaption,
  formatAsianCastCaption,
  formatAsianMoreDetails,
  getAsianMediaType,
  getAsianPosterUrl,
} from "../../asian-media/presentation.js";
import { logSafeFailure } from "../../utils/safe-log.js";
import { decodeReplyMessageId, replyToMessage } from "../../utils/reply-context.js";
import { decodeSearchListContext } from "../../utils/search-list-context.js";

const asianCallbackPattern = /^a:(open|cast|more|back):([A-Za-z0-9_-]{1,100})(?::c([A-Za-z0-9_-]{1,256}))?(:r)?(?::q([0-9a-z]+))?$/i;

async function editAsianMessage(
  ctx: Context,
  caption: string,
  keyboard: ReturnType<typeof asianDetailsKeyboard>,
  poster?: string,
): Promise<void> {
  const linkPreviewOptions = poster
    ? { url: poster, prefer_large_media: true, show_above_text: true }
    : { is_disabled: true };
  if (ctx.callbackQuery?.message?.photo) {
    await ctx.editMessageCaption({ caption, parse_mode: "MarkdownV2", reply_markup: keyboard });
  } else if (ctx.callbackQuery?.message || ctx.callbackQuery?.inline_message_id) {
    await ctx.editMessageText(caption, { parse_mode: "MarkdownV2", reply_markup: keyboard, link_preview_options: linkPreviewOptions });
  } else {
    await ctx.answerCallbackQuery({ text: "Could not update this result.", show_alert: true });
  }
}

export function registerAsianCallbackHandlers(bot: Bot, config: AppConfig): void {
  bot.callbackQuery(asianCallbackPattern, async (ctx) => {
    const match = asianCallbackPattern.exec(ctx.callbackQuery.data);
    if (!match) return;
    const action = match[1]!;
    const slug = match[2]!;
    const searchContext = match[3];
    const originalReply = replyToMessage(
      decodeSearchListContext(searchContext ?? "")?.replyToMessageId
        ?? decodeReplyMessageId(match[5])
        ?? ctx.callbackQuery.message?.reply_to_message?.message_id,
    );
    let stage = "details";
    try {
      const fetchedDetails = await getAsianDetails(slug, config.kuryanaBaseUrl);
      const details = fetchedDetails.slug ? fetchedDetails : { ...fetchedDetails, slug };
      stage = "poster_and_keyboard";
      const type = getAsianMediaType(details.type) ?? "drama";
      const poster = getAsianPosterUrl(details.id, type, details.poster, details.rating);

      if (action === "open") {
        stage = "format_result";
        await ctx.answerCallbackQuery();
        const caption = formatAsianCaption(details);
        const keyboard = asianDetailsKeyboard(details, "main", searchContext);
        stage = "send_result";
        if (poster) {
          await ctx.replyWithPhoto(poster, { ...originalReply, caption, parse_mode: "MarkdownV2", reply_markup: keyboard });
        } else {
          await ctx.reply(caption, { ...originalReply, parse_mode: "MarkdownV2", reply_markup: keyboard });
        }
        if (searchContext && ctx.callbackQuery.message) {
          await ctx.deleteMessage().catch((error: unknown) => logSafeFailure("asian_callback.delete_search_list", error));
        }
        return;
      }

      if (action === "cast") {
        stage = "cast";
        const credits = await getAsianCredits(slug, config.kuryanaBaseUrl);
        const main = formatAsianCaption(details, 100, 700);
        const cast = formatAsianCastCaption(credits?.cast ?? {}, Math.max(40, 1_020 - main.length - 2));
        await ctx.answerCallbackQuery();
        await editAsianMessage(ctx, `${main}\n\n${cast}`, asianDetailsKeyboard(details, "cast", searchContext), poster);
        return;
      }

      if (action === "back") {
        stage = "format_result";
        await ctx.answerCallbackQuery();
        await editAsianMessage(ctx, formatAsianCaption(details), asianDetailsKeyboard(details, "main", searchContext), poster);
        return;
      }

      const main = formatAsianCaption(details, 100, 700);
      const more = formatAsianMoreDetails(details, Math.max(40, 1_020 - main.length - 2));
      await ctx.answerCallbackQuery();
      await editAsianMessage(ctx, `${main}\n\n${more}`, asianDetailsKeyboard(details, "more", searchContext), poster);
    } catch (error) {
      logSafeFailure(`asian_callback.${action}.${stage}`, error);
      await ctx.answerCallbackQuery({ text: "Could not load this Asian title right now.", show_alert: true }).catch(() => undefined);
    }
  });
}
