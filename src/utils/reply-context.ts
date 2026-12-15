import type { Context } from "grammy";

export function replyToMessage(messageId: number | undefined): { reply_parameters?: { message_id: number; allow_sending_without_reply: true } } {
  return typeof messageId === "number" && Number.isSafeInteger(messageId) && messageId > 0
    ? { reply_parameters: { message_id: messageId, allow_sending_without_reply: true } }
    : {};
}

export function replyToCurrentMessage(ctx: Context): { reply_parameters?: { message_id: number; allow_sending_without_reply: true } } {
  return replyToMessage(ctx.message?.message_id ?? ctx.channelPost?.message_id);
}

export function encodeReplyMessageId(messageId: number | undefined): string {
  return typeof messageId === "number" && Number.isSafeInteger(messageId) && messageId > 0
    ? `:q${messageId.toString(36)}`
    : "";
}

export function decodeReplyMessageId(encoded: string | undefined): number | undefined {
  if (!encoded || !/^[0-9a-z]+$/i.test(encoded)) return undefined;
  const messageId = Number.parseInt(encoded, 36);
  return Number.isSafeInteger(messageId) && messageId > 0 ? messageId : undefined;
}
