import type { Bot } from "grammy";
import type { AppConfig } from "../../config/env.js";
import { getAggregateCredits, getDetails } from "../../movie-data/tmdb-client.js";
import { getRatings } from "../../movie-data/mdblist-client.js";
import { castCaption, formatDetailCaption, formatMoreDetails, getPoster } from "../../presentation/format.js";
import { detailsKeyboard } from "../../presentation/keyboards.js";
import type { MediaKind } from "../../movie-data/types.js";
import { logSafeFailure } from "../../utils/safe-log.js";
import { decodeReplyMessageId, replyToMessage } from "../../utils/reply-context.js";
import { decodeSearchListContext } from "../../utils/search-list-context.js";

const callbackPattern = /^(open|cast|more|back):(movie|tv):(\d+)(?::c([A-Za-z0-9_-]{1,256}))?(:r)?(?::q([0-9a-z]+))?$/i;

export function registerCallbackHandlers(bot: Bot, config: AppConfig): void {
  bot.callbackQuery(callbackPattern, async (ctx) => {
    const match = callbackPattern.exec(ctx.callbackQuery.data);
    if (!match) return;
    const action = match[1]!;
    const kind = match[2] as MediaKind;
    const id = Number(match[3]);
    const searchContext = match[4];
    try {
      // Existing photo captions already contain the generated rating badge. Only fetch ratings
      // when opening a fresh result or when building a link preview for a text message.
      const needsRatings = action === "open" || !ctx.callbackQuery.message?.photo;
      const [details, ratings] = await Promise.all([
        getDetails(id, kind, config.tmdbApiKey),
        needsRatings ? getRatings(id, kind, config.mdblistApiKey) : Promise.resolve([]),
      ]);
      const poster = getPoster(details, kind, ratings);
      const originalReply = replyToMessage(
        decodeSearchListContext(searchContext ?? "")?.replyToMessageId
          ?? decodeReplyMessageId(match[6])
          ?? ctx.callbackQuery.message?.reply_to_message?.message_id,
      );
      const linkPreviewOptions = poster
        ? { url: poster, prefer_large_media: true, show_above_text: true }
        : { is_disabled: true };

      if (action === "open") {
        await ctx.answerCallbackQuery();
        const caption = formatDetailCaption(details, kind);
        if (poster) {
          await ctx.replyWithPhoto(poster, { ...originalReply, caption, parse_mode: "MarkdownV2", reply_markup: detailsKeyboard(details, kind, "main", searchContext) });
        } else {
          await ctx.reply(caption, { ...originalReply, parse_mode: "MarkdownV2", reply_markup: detailsKeyboard(details, kind, "main", searchContext) });
        }
        if (searchContext && ctx.callbackQuery.message) {
          await ctx.deleteMessage().catch((error: unknown) => logSafeFailure("callback.delete_search_list", error));
        }
        return;
      }

      if (action === "cast") {
        const main = formatDetailCaption(details, kind, 100, 700);
        const cast = castCaption(details, Math.max(20, 1_020 - main.length - 2));
        const caption = `${main}\n\n${cast}`;
        const keyboard = detailsKeyboard(details, kind, "cast", searchContext);
        await ctx.answerCallbackQuery();
        if (ctx.callbackQuery.message?.photo) {
          await ctx.editMessageCaption({ caption, parse_mode: "MarkdownV2", reply_markup: keyboard });
        } else if (ctx.callbackQuery.message) {
          await ctx.editMessageText(caption, { parse_mode: "MarkdownV2", reply_markup: keyboard, link_preview_options: linkPreviewOptions });
        } else if (ctx.callbackQuery.inline_message_id) {
          await ctx.editMessageText(caption, { parse_mode: "MarkdownV2", reply_markup: keyboard, link_preview_options: linkPreviewOptions });
        }
        return;
      }

      if (action === "back") {
        const caption = formatDetailCaption(details, kind);
        const keyboard = detailsKeyboard(details, kind, "main", searchContext);
        await ctx.answerCallbackQuery();
        if (ctx.callbackQuery.message?.photo) {
          await ctx.editMessageCaption({ caption, parse_mode: "MarkdownV2", reply_markup: keyboard });
        } else if (ctx.callbackQuery.message) {
          await ctx.editMessageText(caption, { parse_mode: "MarkdownV2", reply_markup: keyboard, link_preview_options: linkPreviewOptions });
        } else if (ctx.callbackQuery.inline_message_id) {
          await ctx.editMessageText(caption, { parse_mode: "MarkdownV2", reply_markup: keyboard, link_preview_options: linkPreviewOptions });
        }
        return;
      }

      const main = formatDetailCaption(details, kind, 100, 700);
      const aggregateCredits = kind === "tv"
        ? await getAggregateCredits(id, config.tmdbApiKey).catch((error: unknown) => {
          logSafeFailure("callback.aggregate_credits", error);
          return undefined;
        })
        : undefined;
      const moreDetails = formatMoreDetails(details, kind, Math.max(20, 1_020 - main.length - 2), aggregateCredits?.crew);
      const keyboard = detailsKeyboard(details, kind, "more", searchContext);
      const content = `${main}\n\n${moreDetails}`;
      await ctx.answerCallbackQuery();
      if (ctx.callbackQuery.message?.photo) {
        await ctx.editMessageCaption({ caption: content, parse_mode: "MarkdownV2", reply_markup: keyboard });
      } else if (ctx.callbackQuery.message) {
        await ctx.editMessageText(content, { parse_mode: "MarkdownV2", reply_markup: keyboard, link_preview_options: linkPreviewOptions });
      } else if (ctx.callbackQuery.inline_message_id) {
        await ctx.editMessageText(content, { parse_mode: "MarkdownV2", reply_markup: keyboard, link_preview_options: linkPreviewOptions });
      } else {
        await ctx.answerCallbackQuery({ text: "Could not update this message.", show_alert: true });
      }
    } catch (error) {
      logSafeFailure(`callback.${action}`, error);
      await ctx.answerCallbackQuery({ text: "Could not load this title right now.", show_alert: true }).catch(() => undefined);
    }
  });
}
