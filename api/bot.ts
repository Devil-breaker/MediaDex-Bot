import { webhookCallback } from "grammy";
import type { IncomingMessage, ServerResponse } from "node:http";
import { getConfig } from "../src/config/env.js";
import { createBot } from "../src/bot/create-bot.js";

const config = getConfig();
const bot = createBot(config);
const handleUpdate = webhookCallback(bot, "https");

export default async function handler(request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (request.method !== "POST") {
    response.statusCode = 405;
    response.end("Method Not Allowed");
    return;
  }
  if (config.webhookSecret && request.headers["x-telegram-bot-api-secret-token"] !== config.webhookSecret) {
    response.statusCode = 401;
    response.end("Unauthorized");
    return;
  }
  await handleUpdate(request, response);
}
