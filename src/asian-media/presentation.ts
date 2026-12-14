import { escapeMarkdownV2 } from "../presentation/format.js";
import type { AsianMediaType, KuryanaCredit, KuryanaDetails, KuryanaSearchTitle } from "./types.js";

const DATE_PATTERN = /\b(?:19|20)\d{2}\b/;

const COUNTRY_LANGUAGES: Array<[RegExp, string]> = [
  [/\b(south korea|korea, republic of|republic of korea)\b/i, "Korean"],
  [/\b(north korea|korea, democratic people's republic of)\b/i, "Korean"],
  [/\bhong kong\b/i, "Cantonese"],
  [/\b(taiwan|china|mainland china)\b/i, "Mandarin Chinese"],
  [/\bjapan\b/i, "Japanese"],
  [/\bthailand\b/i, "Thai"],
  [/\bphilippines\b/i, "Filipino / English"],
  [/\bindonesia\b/i, "Indonesian"],
  [/\bvietnam\b/i, "Vietnamese"],
  [/\bindia\b/i, "Hindi / regional languages"],
  [/\bsingapore\b/i, "English / Mandarin Chinese"],
  [/\bmalaysia\b/i, "Malay / English"],
  [/\bturkey\b/i, "Turkish"],
  [/\bfrance\b/i, "French"],
  [/\bgermany\b/i, "German"],
  [/\bitaly\b/i, "Italian"],
  [/\bspain\b/i, "Spanish"],
  [/\b(brazil|portugal)\b/i, "Portuguese"],
  [/\b(united states|united kingdom|england|canada|australia|new zealand|ireland)\b/i, "English"],
];

export function getAsianMediaType(type: string | null | undefined): AsianMediaType | undefined {
  const normalized = type?.toLowerCase() ?? "";
  if (/\bmovie\b/.test(normalized)) return "movie";
  if (/\bdrama\b/.test(normalized) && !/\btv show\b/.test(normalized)) return "drama";
  return undefined;
}

export function getAsianYear(title: Pick<KuryanaSearchTitle, "year" | "type"> | KuryanaDetails): number | undefined {
  if (typeof title.year === "number" && title.year >= 1800 && title.year <= 2200) return title.year;
  const match = DATE_PATTERN.exec(title.type ?? "");
  return match ? Number(match[0]) : undefined;
}

export function asianResultLabel(result: KuryanaSearchTitle): string {
  const year = getAsianYear(result);
  return `${result.title}${year ? ` (${year})` : ""}`;
}

export function formatAsianSearchCaption(result: KuryanaSearchTitle): string {
  const type = getAsianMediaType(result.type);
  const year = getAsianYear(result);
  const title = `${clean(result.title)}${year ? ` (${year})` : ""}`;
  return `*${escapeMarkdownV2(title)}*\n*Type:* ${type === "movie" ? "Movie" : "Drama"}\n\nFull details are temporarily unavailable.`;
}

function formatDuration(value: string | null | undefined): string {
  if (!value) return "Not listed";
  const hours = /([0-9]+)\s*hr\b/i.exec(value)?.[1];
  const minutes = /([0-9]+)\s*min\b/i.exec(value)?.[1];
  if (!hours && !minutes) return value;
  const hourValue = hours ? Number(hours) : 0;
  const minuteValue = minutes ? Number(minutes) : 0;
  if (hourValue > 0 && minuteValue > 0) return `${hourValue}h ${minuteValue}m`;
  if (hourValue > 0) return `${hourValue}h`;
  return `${minuteValue}m`;
}

function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function inferLanguage(country: string | null | undefined): string {
  const countries = clean(country).split(/\s*[,;]\s*/).filter(Boolean);
  const languages = countries.map((entry) => COUNTRY_LANGUAGES.find(([pattern]) => pattern.test(entry))?.[1]);
  const inferred = [...new Set(languages.filter((language): language is string => Boolean(language)))];
  return inferred.length ? `${inferred.join(", ")} (inferred)` : "Not listed";
}

function statusFromDates(value: string | null | undefined): string | undefined {
  const aired = clean(value);
  if (!aired) return undefined;
  if (/\b(ongoing|currently airing|airing|present)\b/i.test(aired)) return "Ongoing";
  const parts = aired.split(/\s+(?:to|through|–|—|-)\s+/i).filter(Boolean);
  const dates = parts.map((part) => Date.parse(part)).filter(Number.isFinite);
  if (!dates.length) return undefined;
  const now = Date.now();
  if (dates[0]! > now) return "Upcoming";
  if (dates.length > 1 && dates[dates.length - 1]! > now) return "Ongoing";
  return "Released";
}

function asianStatus(details: KuryanaDetails, type: AsianMediaType | undefined): string {
  const dateStatus = statusFromDates(type === "movie" ? details.release_date : details.aired);
  if (dateStatus) return dateStatus;
  const year = getAsianYear(details);
  if (year && year < new Date().getFullYear()) return "Released";
  if (year && year > new Date().getFullYear()) return "Upcoming";
  if ((details.episodes ?? 0) > 0) return "Released";
  return "Not listed";
}

function overviewBlock(text: string): string {
  const escaped = escapeMarkdownV2(text).split("\n").map((line, index) => index === 0 ? line : `>${line}`).join("\n");
  return `\n\n*Plot / Summary*\n**>${escaped}||`;
}

export function formatAsianCaption(details: KuryanaDetails, maxOverview = 600, maxLength = 1_020): string {
  const type = getAsianMediaType(details.type);
  const year = getAsianYear(details);
  const title = clean(details.complete_title) || `${clean(details.title) || "Untitled"}${year ? ` (${year})` : ""}`;
  const alternateTitles = (details.also_known_as ?? []).map((item) => clean(item)).filter(Boolean);
  const alternateTitleLine = alternateTitles.length
    ? `*Also known as:* ${escapeMarkdownV2(alternateTitles.slice(0, 3).join(" · "))}`
    : undefined;
  const status = asianStatus(details, type);
  const runtime = formatDuration(details.duration);
  const director = type === "movie"
    ? clean(details.screenwriter_and_director) || clean(details.director) || "Not listed"
    : clean(details.director) || "Not listed";
  const header = [
    `*${escapeMarkdownV2(title)}*`,
    ...(alternateTitleLine ? [alternateTitleLine] : []),
    `*Type:* ${type === "movie" ? "Movie" : "Drama"}`,
    `*Status:* ${escapeMarkdownV2(status)}`,
    ...(type === "movie"
      ? [`*Runtime:* ${escapeMarkdownV2(runtime)}`]
      : [
        `*Runtime per Episode:* ${escapeMarkdownV2(runtime)}`,
        ...(typeof details.seasons === "number" && details.seasons > 0 ? [`*Seasons:* ${details.seasons}`] : []),
        `*Episodes:* ${details.episodes ?? "Not listed"}`,
      ]),
    `*Genres:* ${escapeMarkdownV2(details.genres?.join(", ") || "Not listed")}`,
    `*Country:* ${escapeMarkdownV2(clean(details.country) || "Not listed")}`,
    `*Language:* ${escapeMarkdownV2(clean(details.language) || inferLanguage(details.country))}`,
    `*${type === "movie" ? "Director / Screenwriter" : "Director"}:* ${escapeMarkdownV2(director)}`,
  ].join("\n");

  let overview = clean(details.synopsis) || "No overview is available.";
  overview = overview.length > maxOverview ? `${overview.slice(0, maxOverview - 1).trimEnd()}…` : overview;
  while (overview.length > 0 && header.length + overviewBlock(overview).length > maxLength) overview = overview.slice(0, -1);
  return header + overviewBlock(overview);
}

export function formatAsianMoreDetails(details: KuryanaDetails, maxLength = 360): string {
  const type = getAsianMediaType(details.type);
  const writers = clean(details.screenwriter) || "Not listed";
  const rows = [
    "*More Details*",
    `*${type === "movie" ? "Release" : "Aired"}:* ${escapeMarkdownV2(details.release_date || details.aired || "Not listed")}`,
    ...(type === "drama" ? [`*Network:* ${escapeMarkdownV2(details.original_network || "Not listed")}`] : []),
    `*Native Title:* ${escapeMarkdownV2(details.native_title || "Not listed")}`,
    `*Screenwriter:* ${escapeMarkdownV2(writers)}`,
    `*Content Rating:* ${escapeMarkdownV2(details.content_rating || "Not listed")}`,
    `*Tags:* ${escapeMarkdownV2(details.tags?.slice(0, 8).join(", ") || "Not listed")}`,
  ];
  let output = rows[0]!;
  for (const row of rows.slice(1)) {
    if (output.length + row.length + 1 > maxLength) break;
    output += `\n${row}`;
  }
  return output;
}

const ROLE_ORDER = ["Main Role", "Support Role", "Guest Role", "Cameo", "Director", "Screenwriter"];

export function formatAsianCastCaption(groups: Record<string, KuryanaCredit[]>, maxLength = 700): string {
  const roleNames = Object.keys(groups).sort((left, right) => {
    const leftIndex = ROLE_ORDER.indexOf(left);
    const rightIndex = ROLE_ORDER.indexOf(right);
    return (leftIndex < 0 ? ROLE_ORDER.length : leftIndex) - (rightIndex < 0 ? ROLE_ORDER.length : rightIndex);
  });
  const lines = ["*Cast & Crew*"];
  let peopleShown = 0;
  for (const role of roleNames) {
    const people = groups[role] ?? [];
    if (people.length === 0) continue;
    const roleLine = `*${escapeMarkdownV2(role)}*`;
    if (lines.join("\n").length + roleLine.length + 1 > maxLength) break;
    lines.push(roleLine);
    for (const person of people) {
      if (peopleShown >= 12) break;
      const name = escapeMarkdownV2(clean(person.name));
      const character = clean(person.character);
      const line = `• ${name}${character ? ` as ${escapeMarkdownV2(character)}` : ""}`;
      if (lines.join("\n").length + line.length + 1 > maxLength) break;
      lines.push(line);
      peopleShown += 1;
    }
    if (peopleShown >= 12) break;
  }
  return lines.length === 1 ? `${lines[0]}\nCast details are not listed.` : lines.join("\n");
}

export function getAsianPosterUrl(
  id: number,
  type: AsianMediaType,
  poster: string | null | undefined,
  rating: number | null | undefined,
): string | undefined {
  if (!poster) return undefined;
  let source: URL;
  try {
    source = new URL(poster);
  } catch {
    return undefined;
  }
  if (source.protocol !== "https:" || source.hostname !== "i.mydramalist.com" || !/^\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(source.pathname)) return undefined;

  const configuredBase = process.env.POSTER_BASE_URL?.trim()
    || process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    || process.env.VERCEL_URL?.trim();
  if (!configuredBase) return poster;
  try {
    const base = new URL(configuredBase.includes("://") ? configuredBase : `https://${configuredBase}`);
    if (base.protocol !== "https:" && base.protocol !== "http:") return poster;
    const params = new URLSearchParams({ source: "mdl", kind: type, id: String(id), poster: source.pathname });
    const version = source.searchParams.get("v");
    if (version && /^\d+$/.test(version)) params.set("poster_v", version);
    if (typeof rating === "number" && Number.isFinite(rating) && rating > 0 && rating <= 10) params.set("mdl", rating.toFixed(1));
    params.set("v", "11");
    return `${base.origin}/api/poster?${params.toString()}`;
  } catch {
    return poster;
  }
}
