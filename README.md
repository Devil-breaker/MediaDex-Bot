# Telegram Movie Info Bot

Personal Telegram bot for movie and series search in private chat and inline mode.

## Stack

- TypeScript and grammY
- TMDB for title, poster, synopsis, credits, seasons, and trailers
- MDBList for IMDb, Rotten Tomatoes (RT), and other available ratings
- Vercel Node.js Function receiving Telegram webhook updates
- Short-lived in-process cache to reduce repeated API calls

## Current behavior

- Private chat: send a title, choose a matching result, then view its poster, year, type, runtime or seasons, overview, and available scores.
- Inline: type `@BOT_USERNAME title` in a private chat, group, or channel; results show the title with release year, a poster with IMDb/RT badges, and buttons for Cast & Crew, More Details, and Trailer.
- Private result posters use a generated JPEG with a small IMDb/RT badge when a public Vercel image endpoint is configured. Inline thumbnails keep the source poster.
- Cast & Crew and More Details expand the existing result message; Back returns to the main result.
- Private messages and inline queries are handled; regular group messages are ignored.
- `OWNER_TELEGRAM_ID` is required; bot queries and buttons are restricted to that Telegram account.

The owner-only check restricts who can query the bot. Inline results can be inserted into any chat where the owner invokes inline mode; the bot itself ignores regular group messages.

## Environment variables

Copy `.env.example` to `.env` for local development and fill in the values. Never commit `.env`.

- `BOT_TOKEN`: token from @BotFather
- `BOT_USERNAME`: bot username without `@`; required for inline More Details deep links
- `TMDB_API_KEY`: TMDB API key
- `MDBLIST_API_KEY`: optional for development; enables IMDb and RT scores
- `TELEGRAM_WEBHOOK_SECRET`: optional secret checked on Vercel webhook requests
- `OWNER_TELEGRAM_ID`: your Telegram numeric user ID; required for owner-only access
- `POSTER_BASE_URL`: optional public Vercel project URL for local polling; deployed Vercel functions detect their own public URL automatically

## Local development

```powershell
npm install
npm run dev
```

The local entrypoint uses Telegram long polling. Stop it before setting a production webhook for the same bot.
For rating badges while testing long polling locally, deploy the image endpoint and set `POSTER_BASE_URL` to that public deployment URL. Telegram cannot fetch generated images from a localhost URL.

## Vercel webhook

Deploy the project, set the environment variables in Vercel, then configure Telegram's webhook to:

```text
https://YOUR_PROJECT.vercel.app/api/bot
```

If `TELEGRAM_WEBHOOK_SECRET` is set, pass the same value as `secret_token` when calling Telegram's `setWebhook` method. Set allowed updates to `message`, `inline_query`, and `callback_query`.

## Caching note

The current cache is best effort and lives in a warm server process. Vercel can create multiple independent function instances and discard them, so this cache is not persistent or shared. If quota or repeat traffic becomes an issue, connect a free Redis-compatible store and keep the existing cache interface.

## Attribution

Run `/credits` in private chat for the TMDB and MDBList attribution notice. TMDB's terms also require its approved logo in the application's credits/about area; add the current official logo asset before deployment. MDBList free-tier public display is not permitted; the intended use is personal/household. The inline result can be shared by the user into another chat, so use only in line with the providers' terms.
