import type { Rating, TmdbAggregateCrewCredit, TmdbDetails, TmdbSearchItem, TmdbSearchResult, MediaKind } from "../movie-data/types.js";
import { formatRatingLines, getPosterRatingScores } from "../movie-data/mdblist-client.js";
import { getPosterUrl, getReleaseLabel, getTitle, getYear } from "../movie-data/tmdb-client.js";

export function escapeMarkdownV2(text: string): string {
  return text.replace(/([_\*\[\]()~`>#+\-=|{}.!\\])/g, "\\$1");
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function statusLabel(details: TmdbDetails, kind: MediaKind): string {
  const status = details.status?.trim();
  if (kind === "movie") {
    const release = details.release_date ? Date.parse(`${details.release_date}T00:00:00Z`) : Number.NaN;
    if (Number.isFinite(release) && release > Date.now()) return "Upcoming";
    if (status === "Released") return "Released";
    if (status && ["Planned", "In Production", "Post Production", "Rumored"].includes(status)) return "Upcoming";
  }
  return status || "Unknown";
}

function leadCredits(details: TmdbDetails, kind: MediaKind): { label: string; names: string } {
  if (kind === "tv") {
    const creators = details.created_by?.map((creator) => creator.name).filter(Boolean).slice(0, 3) ?? [];
    if (creators.length) return { label: "Created by", names: creators.join(", ") };
  }
  const directors = details.credits?.crew?.filter((credit) => credit.job === "Director").map((credit) => credit.name).slice(0, 3) ?? [];
  return { label: "Director", names: directors.join(", ") || "Not listed" };
}

export function formatMovieRuntime(minutes: number | null | undefined): string {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0) return "Not listed";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return `${remainder}m`;
  return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}

function formatEpisodeRuntime(values: number[] | undefined, latestEpisodeMinutes?: number | null): string {
  const durations = (values ?? []).filter((minutes) => Number.isFinite(minutes) && minutes > 0);
  if (durations.length === 0) {
    return typeof latestEpisodeMinutes === "number" && Number.isFinite(latestEpisodeMinutes) && latestEpisodeMinutes > 0
      ? `${formatMovieRuntime(latestEpisodeMinutes)} (latest episode)`
      : "Not listed";
  }
  const shortest = Math.min(...durations);
  const longest = Math.max(...durations);
  const range = shortest === longest
    ? formatMovieRuntime(shortest)
    : `${formatMovieRuntime(shortest)}–${formatMovieRuntime(longest)}`;
  return `${range} per episode`;
}

function overviewBlock(text: string): string {
  const quote = escapeMarkdownV2(text).split("\n").map((line, index) => index === 0 ? line : `>${line}`).join("\n");
  return `\n\n*Plot / Summary*\n**>${quote}||`;
}

function summaryText(text: string | undefined, maxLength: number): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "No overview is available.";
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

export function resultLabel(result: TmdbSearchResult): string {
  const item = result.item;
  const year = getYear(item);
  const title = getTitle(item);
  return year ? `${title} (${year})` : title;
}

export function formatDetailCaption(
  details: TmdbDetails,
  kind: MediaKind,
  _ratings: Rating[],
  overviewLimit = 600,
  maxLength = 1_020,
): string {
  const title = details.title ?? details.name ?? "Untitled";
  const year = getReleaseLabel(details, kind);
  const genres = details.genres?.map((genre) => genre.name).join(", ") || "Not listed";
  const countries = details.production_countries?.map((country) => country.name).join(", ") || details.origin_country?.join(", ") || "Not listed";
  const languages = details.spoken_languages?.map((language) => language.english_name || language.name).filter(Boolean).join(", ") || "Not listed";
  const lead = leadCredits(details, kind);
  const runtime = kind === "movie"
    ? formatMovieRuntime(details.runtime)
    : formatEpisodeRuntime(details.episode_run_time, details.last_episode_to_air?.runtime);
  const header = [
    `*${escapeMarkdownV2(title)}${year ? ` \\(${escapeMarkdownV2(year)}\\)` : ""}*`,
    `*Type:* ${kind === "movie" ? "Movie" : "Series"}`,
    `*Status:* ${escapeMarkdownV2(statusLabel(details, kind))}`,
    ...(kind === "movie"
      ? [`*Runtime:* ${escapeMarkdownV2(runtime)}`]
      : [
        `*Runtime per Episode:* ${escapeMarkdownV2(runtime)}`,
        `*Seasons:* ${details.number_of_seasons ?? "Not listed"}`,
        `*Episodes:* ${details.number_of_episodes ?? "Not listed"}`,
      ]),
    `*Genres:* ${escapeMarkdownV2(genres)}`,
    `*Country:* ${escapeMarkdownV2(countries)}`,
    `*Language:* ${escapeMarkdownV2(languages)}`,
    `*${lead.label}:* ${escapeMarkdownV2(lead.names)}`,
  ].join("\n");
  // Ratings are rendered on the generated poster; keep the caption focused on metadata.
  const prefix = header;
  let overview = summaryText(details.overview, overviewLimit);
  while (overview.length > 0 && prefix.length + overviewBlock(overview).length > maxLength) {
    overview = overview.slice(0, -1);
  }
  return prefix + overviewBlock(overview);
}

export function formatSearchCaption(
  result: TmdbSearchResult,
  _ratings: Rating[],
  details?: TmdbDetails,
): string {
  if (details) return formatDetailCaption(details, result.kind, _ratings);
  const year = getYear(result.item);
  const title = `${getTitle(result.item)}${year ? ` (${year})` : ""}`;
  const type = result.kind === "movie" ? "Movie" : "Series";
  const overview = summaryText(result.item.overview, 170);
  return `*${escapeMarkdownV2(title)}*\nType: ${escapeMarkdownV2(type)}\n\n${escapeMarkdownV2(overview)}`.slice(0, 1_020);
}

export function formatMoreDetails(details: TmdbDetails, kind: MediaKind, maxLength = 360, aggregateCrew: TmdbAggregateCrewCredit[] = []): string {
  const crew = details.credits?.crew ?? [];
  const writerJobs = new Set(["Writer", "Screenplay", "Story", "Teleplay"]);
  const writers = [...new Set([
    ...crew.filter((entry) => writerJobs.has(entry.job ?? "")).map((entry) => entry.name),
    ...aggregateCrew.filter((entry) => entry.jobs?.some((job) => writerJobs.has(job.job))).map((entry) => entry.name),
  ])].slice(0, 6).join(", ") || "Not listed";
  const studio = (kind === "tv" ? details.networks : details.production_companies)?.slice(0, 4).map((entry) => entry.name).join(", ") || "Not listed";
  const release = kind === "movie" ? details.release_date : details.first_air_date;
  const lines = [
    "*More Details*",
    `*Release:* ${escapeMarkdownV2(release || "Not listed")}`,
    `*${kind === "tv" ? "Network" : "Studio"}:* ${escapeMarkdownV2(studio)}`,
    `*Writers:* ${escapeMarkdownV2(writers)}`,
  ];
  let output = lines[0]!;
  for (const line of lines.slice(1)) {
    if (output.length + line.length + 1 > maxLength) break;
    output += `\n${line}`;
  }
  return output;
}
export function getPoster(item: TmdbSearchItem | TmdbDetails, kind: MediaKind, ratings: Rating[] = []): string | undefined {
  if (!item.poster_path) return undefined;
  const configuredBase = process.env.POSTER_BASE_URL?.trim()
    || process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    || process.env.VERCEL_URL?.trim();
  if (!configuredBase) return getPosterUrl(item.poster_path);
  try {
    const base = new URL(configuredBase.includes("://") ? configuredBase : `https://${configuredBase}`);
    if (base.protocol !== "https:" && base.protocol !== "http:") return getPosterUrl(item.poster_path);
    const { imdb, rt } = getPosterRatingScores(ratings);
    const params = new URLSearchParams({ kind, id: String(item.id), path: item.poster_path });
    params.set("v", "6");
    if (imdb) params.set("imdb", imdb);
    if (rt) params.set("rt", rt);
    return `${base.origin}/api/poster?${params.toString()}`;
  } catch {
    return getPosterUrl(item.poster_path);
  }
}

export function detailsHtml(details: TmdbDetails, kind: MediaKind, ratings: Rating[]): string {
  const title = details.title ?? details.name ?? "Untitled";
  const year = getReleaseLabel(details, kind);
  const genres = details.genres?.map((genre) => genre.name).join(" · ") || "Not listed";
  const runtime = kind === "movie"
    ? formatMovieRuntime(details.runtime)
    : `${details.number_of_seasons ?? "?"} seasons · ${details.number_of_episodes ?? "?"} episodes`;
  const release = kind === "movie" ? details.release_date : details.first_air_date;
  const lastRelease = kind === "tv" && details.last_air_date && details.status !== "Returning Series"
    ? ` · Last aired ${details.last_air_date}`
    : "";
  const countries = details.production_countries?.map((country) => country.name).join(", ")
    || details.origin_country?.join(", ")
    || "Not listed";
  const studios = (kind === "tv" ? details.networks : details.production_companies)
    ?.slice(0, 4).map((entry) => entry.name).join(", ") || "Not listed";
  const crew = details.credits?.crew ?? [];
  const lead = leadCredits(details, kind);
  const writers = crew.filter((credit) => ["Writer", "Screenplay", "Story"].includes(credit.job ?? "")).slice(0, 4).map((credit) => credit.name);
  const cast = details.credits?.cast?.slice(0, 10) ?? [];
  const ratingLines = formatRatingLines(ratings);
  const trailer = details.videos?.results?.find((video) => video.site === "YouTube" && video.type === "Trailer");

  const ratingMarkup = ratingLines.length
    ? `<pre>${escapeHtml(ratingLines.join("\n"))}</pre>`
    : `<p>No IMDb or RT scores are available for this title.</p>`;
  const castMarkup = cast.length
    ? `<ul>${cast.map((person) => `<li>${escapeHtml(person.name)}${person.character ? ` as ${escapeHtml(person.character)}` : ""}</li>`).join("")}</ul>`
    : "<p>Cast details are not available.</p>";
  const trailerMarkup = trailer
    ? `<p><a href="https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}">Watch trailer: ${escapeHtml(trailer.name)}</a></p>`
    : `<p><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${year ?? ""} official trailer`)}">Search YouTube for a trailer</a></p>`;

  return [
    `<h2>${escapeHtml(title)}${year ? ` (${escapeHtml(year)})` : ""}</h2>`,
    `<p>${escapeHtml(kind === "movie" ? "Movie" : "Series")} · ${escapeHtml(runtime)} · ${escapeHtml(genres)}</p>`,
    `<p><b>Release:</b> ${escapeHtml(release || "Not listed")}${escapeHtml(lastRelease)} · <b>Status:</b> ${escapeHtml(details.status || "Not listed")}</p>`,
    `<p><b>Country:</b> ${escapeHtml(countries)} · <b>${kind === "tv" ? "Network" : "Studio"}:</b> ${escapeHtml(studios)}</p>`,
    ratingMarkup,
    "<h3>Overview</h3>",
    `<blockquote>${escapeHtml(details.overview || "No overview is available.")}</blockquote>`,
    `<details><summary>Cast &amp; Crew</summary><p><b>${escapeHtml(lead.label)}:</b> ${escapeHtml(lead.names)}</p><p><b>Writers:</b> ${escapeHtml(writers.join(", ") || "Not listed")}</p>${castMarkup}</details>`,
    trailerMarkup,
    `<p><a href="https://www.themoviedb.org/${kind === "movie" ? "movie" : "tv"}/${details.id}">View on TMDB</a>${details.external_ids?.imdb_id ? ` · <a href="https://www.imdb.com/title/${encodeURIComponent(details.external_ids.imdb_id)}/">IMDb</a>` : ""}</p>`,
  ].join("\n");
}

export function castCaption(details: TmdbDetails, maxLength = 400): string {
  const cast = details.credits?.cast?.slice(0, 8) ?? [];
  const crew = details.credits?.crew ?? [];
  const writers = crew.filter((credit) => ["Writer", "Screenplay", "Story"].includes(credit.job ?? "")).slice(0, 4).map((credit) => credit.name);
  const rows = cast.map((person) => `• ${person.name}${person.character ? ` as ${person.character}` : ""}`);
  const crewRows = [
    `Writers: ${writers.join(", ") || "Not listed"}`,
    ...rows,
  ];
  const lines = ["*Cast & Crew*", ...crewRows.map(escapeMarkdownV2)];
  let output = lines[0]!;
  for (const line of lines.slice(1)) {
    if (output.length + line.length + 1 > maxLength) break;
    output += `\n${line}`;
  }
  return output;
}
