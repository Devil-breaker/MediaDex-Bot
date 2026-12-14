# Telegram Movie Info Bot

Telegram bot for movie and series search in private chats, groups, channels, and inline mode.

## Stack

- TypeScript and grammY
- TMDB for title, poster, synopsis, credits, seasons, and trailers
- MDBList for IMDb, Rotten Tomatoes (RT), and other available ratings
- Vercel Node.js Function receiving Telegram webhook updates
- Short-lived in-process cache to reduce repeated API calls

## Current behavior

- Private chat or group: use `/search title`, `/m title` for movies, or `/s title` for series. Choose a matching title and year to view its poster, metadata, overview, and available scores. Ordinary text messages are ignored.
- Channel: publish a search command such as `/search title` as a channel post; the bot must be an administrator with permission to post messages.
- Inline: type `@BOT_USERNAME title` in a private chat, group, or channel; results show the title with release year, a poster with IMDb/RT badges, and buttons for Cast & Crew, More Details, and Trailer.
- Private result posters use a generated JPEG with a small IMDb/RT badge when a public Vercel image endpoint is configured. Inline thumbnails keep the source poster.
- Cast & Crew and More Details expand the existing result message; Back returns to the main result.
- Any Telegram account can use the bot. Search commands work in private chats, groups, and channel posts; inline search works wherever Telegram supports inline mode.

## Environment variables

Copy `.env.example` to `.env` for local development and fill in the values. Never commit `.env`.

- `BOT_TOKEN`: token from @BotFather
- `BOT_USERNAME`: bot username without `@`; required for inline More Details deep links
- `TMDB_API_KEY`: TMDB API key
- `MDBLIST_API_KEY`: optional for development; enables IMDb and RT scores
- `TELEGRAM_WEBHOOK_SECRET`: optional secret checked on Vercel webhook requests
- `POSTER_BASE_URL`: optional public Vercel project URL for local polling; deployed Vercel functions detect their own public URL automatically

## Local development

```powershell
npm install
npm run dev
```

The local entrypoint uses Telegram long polling. Try `/search Dune`, `/m Dune`, or `/s Game of Thrones` in a private chat. Stop polling before setting a production webhook for the same bot.
For rating badges while testing long polling locally, deploy the image endpoint and set `POSTER_BASE_URL` to that public deployment URL. Telegram cannot fetch generated images from a localhost URL.

## Vercel webhook

Deploy the project, set the environment variables in Vercel, then configure Telegram's webhook to:

```text
https://YOUR_PROJECT.vercel.app/api/bot
```

If `TELEGRAM_WEBHOOK_SECRET` is set, pass the same value as `secret_token` when calling Telegram's `setWebhook` method. Set allowed updates to `message`, `channel_post`, `inline_query`, and `callback_query`.

## Caching note

The current cache is best effort and lives in a warm server process. Vercel can create multiple independent function instances and discard them, so this cache is not persistent or shared. If quota or repeat traffic becomes an issue, connect a free Redis-compatible store and keep the existing cache interface.

## Attribution

Run `/credits` in private chat for the TMDB and MDBList attribution notice. TMDB's terms also require its approved logo in the application's credits/about area; add the current official logo asset before deployment. MDBList free-tier public display is not permitted; the intended use is personal/household. The inline result can be shared by the user into another chat, so use only in line with the providers' terms.
