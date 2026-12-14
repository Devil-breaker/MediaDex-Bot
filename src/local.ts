import { getConfig } from "./config/env.js";
import { createBot } from "./bot/create-bot.js";

const config = getConfig();
const bot = createBot(config);

await bot.start({
  allowed_updates: ["message", "channel_post", "inline_query", "callback_query"],
});
