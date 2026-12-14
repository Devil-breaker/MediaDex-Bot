# Telegram Movie Info Bot

Telegram bot for movie, series, Asian movie/drama, manga, manhwa, manhua, webtoon, and novel search in private chats, groups, channels, and inline mode.

## Stack

- TypeScript and grammY
- TMDB for title, poster, synopsis, credits, seasons, and trailers
- MDBList for IMDb, Rotten Tomatoes (RT), and other available ratings
- Kuryana for MyDramaList (MDL) Asian movie and drama data
- MangaUpdates for manga and novel series metadata and community ratings
- Vercel Node.js Function receiving Telegram webhook updates
- Short-lived in-process cache to reduce repeated API calls

## Current behavior

- Private chat or group: use `/search title`, `/m title` for movies, or `/s title` for series. Choose a matching title and year to view its poster, metadata, overview, and available scores. Ordinary text messages are ignored.
- Asian titles: use `/a title` in a chat or `@BOT_USERNAME .a title` inline. These routes use Kuryana/MyDramaList only and never fall back to TMDB. Results show the MDL rating.
- Manga and novels: use `/manga title` in a chat or `@BOT_USERNAME .m title` inline. These routes use MangaUpdates only and never fall back to TMDB. Results show the MangaUpdates community score when available.
- Channel: publish a search command such as `/search title` as a channel post; the bot must be an administrator with permission to post messages.
- Inline: type `@BOT_USERNAME title` for TMDB results, `@BOT_USERNAME .a title` for Asian results, or `@BOT_USERNAME .m title` for manga/novels. Result lists stay compact and show title/year; selected results use the same poster and metadata layout as chat searches.
- Private result posters use a generated JPEG with a small IMDb/RT badge when a public Vercel image endpoint is configured. Inline thumbnails keep the source poster.
- Cast & Crew and More Details expand the existing result message; Back returns to the main result.
- Any Telegram account can use the bot. Search commands work in private chats, groups, and channel posts; inline search works wherever Telegram supports inline mode.

## Environment variables

Copy `.env.example` to `.env` for local development and fill in the values. Never commit `.env`.

- `BOT_TOKEN`: token from @BotFather
- `BOT_USERNAME`: bot username without `@`; required for inline More Details deep links
- `TMDB_API_KEY`: TMDB API key
- `KURYANA_API_BASE_URL`: optional Kuryana deployment URL; defaults to `https://kuryana-bay.vercel.app`
- `MDBLIST_API_KEY`: optional for development; enables IMDb and RT scores
- `TELEGRAM_WEBHOOK_SECRET`: optional secret checked on Vercel webhook requests
- `POSTER_BASE_URL`: optional public Vercel project URL for local polling; deployed Vercel functions detect their own public URL automatically

## Local development

```powershell
npm install
npm run dev
```

The local entrypoint uses Telegram long polling. Try `/search Dune`, `/m Dune`, `/s Game of Thrones`, `/a Parasite`, or `/manga One Piece` in a private chat. For inline search, try `@BOT_USERNAME .a Parasite` or `@BOT_USERNAME .m One Piece`. Stop polling before setting a production webhook for the same bot.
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

Run `/credits` in private chat for provider attribution. TMDB's terms also require its approved logo in the application's credits/about area; add the current official logo asset before deployment. MDBList free-tier public display is not permitted; the intended use is personal/household. Asian data is scraped from MyDramaList through Kuryana; manga and novel metadata is supplied by MangaUpdates, with separate routes and caches.
