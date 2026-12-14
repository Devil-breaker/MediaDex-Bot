import { cache } from "../storage/cache.js";
import type {
  KuryanaCreditsResponse,
  KuryanaDetails,
  KuryanaDetailsResponse,
  KuryanaSearchResponse,
  KuryanaSearchTitle,
} from "./types.js";

const SEARCH_TTL_SECONDS = 15 * 60;
const DETAILS_TTL_SECONDS = 6 * 60 * 60;

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asTextList(value: unknown): string[] | null {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean);
  }
  return typeof value === "string" && value.trim()
    ? value.split(/\s*,\s*/).map((item) => item.trim()).filter(Boolean)
    : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function normalizeDetails(value: unknown, requestedSlug: string): KuryanaDetails {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Kuryana returned invalid title details");
  }
  const raw = value as Record<string, unknown>;
  const id = asNumber(raw.id) ?? asNumber(/^\d+/.exec(requestedSlug)?.[0]);
  if (id === null) throw new Error("Kuryana returned details without a title ID");
  return {
    id,
    slug: asText(raw.slug) ?? requestedSlug,
    title: asText(raw.title),
    complete_title: asText(raw.complete_title),
    year: asNumber(raw.year),
    native_title: asText(raw.native_title),
    also_known_as: asTextList(raw.also_known_as),
    type: asText(raw.type),
    country: Array.isArray(raw.country) ? asTextList(raw.country)?.join(", ") ?? null : asText(raw.country),
    language: asText(raw.language),
    release_date: asText(raw.release_date),
    aired: asText(raw.aired),
    aired_on: asText(raw.aired_on),
    original_network: Array.isArray(raw.original_network) ? asTextList(raw.original_network)?.join(", ") ?? null : asText(raw.original_network),
    duration: asText(raw.duration),
    episodes: asNumber(raw.episodes),
    seasons: asNumber(raw.seasons ?? raw.number_of_seasons),
    rating: asNumber(raw.rating),
    scored_by: asNumber(raw.scored_by),
    ranked: asNumber(raw.ranked),
    popularity: asNumber(raw.popularity),
    watchers: asNumber(raw.watchers),
    content_rating: asText(raw.content_rating),
    genres: asTextList(raw.genres),
    tags: asTextList(raw.tags),
    poster: asText(raw.poster),
    synopsis: asText(raw.synopsis),
    director: Array.isArray(raw.director) ? asTextList(raw.director)?.join(", ") ?? null : asText(raw.director),
    screenwriter: Array.isArray(raw.screenwriter) ? asTextList(raw.screenwriter)?.join(", ") ?? null : asText(raw.screenwriter),
    screenwriter_and_director: asText(raw.screenwriter_and_director),
  };
}

async function request<T>(baseUrl: string, path: string): Promise<T> {
  const base = new URL(baseUrl);
  const url = new URL(path, base);
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(7_000) });
  } catch (error) {
    // Kuryana documents occasional first-request failures while its live scrape starts.
    if (!(error instanceof TypeError)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 250));
    response = await fetch(url, { signal: AbortSignal.timeout(7_000) });
  }
  if (!response.ok) throw new Error(`Kuryana request failed (${response.status})`);
  return await response.json() as T;
}

export function searchAsianTitles(query: string, baseUrl: string): Promise<KuryanaSearchTitle[]> {
  const normalized = query.trim();
  if (normalized.length < 2) return Promise.resolve([]);
  return cache.remember(`kuryana:search:${normalized.toLowerCase()}`, SEARCH_TTL_SECONDS, async () => {
    const url = new URL("/v2/search", baseUrl);
    url.searchParams.set("q", normalized);
    url.searchParams.set("page", "1");
    const response = await request<KuryanaSearchResponse>(baseUrl, `${url.pathname}${url.search}`);
    if (!response.success || !Array.isArray(response.data?.dramas)) {
      throw new Error("Kuryana returned an invalid title search response");
    }
    return response.data.dramas;
  });
}

function normalizeSlug(slugOrId: string | number): string {
  const value = String(slugOrId).trim();
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(value)) throw new Error("Invalid Kuryana title identifier");
  return value;
}

export function getAsianDetails(slugOrId: string | number, baseUrl: string): Promise<KuryanaDetails> {
  const slug = normalizeSlug(slugOrId);
  return cache.remember(`kuryana:details:${slug.toLowerCase()}`, DETAILS_TTL_SECONDS, async () => {
    const response = await request<KuryanaDetailsResponse>(baseUrl, `/v2/dramas/${encodeURIComponent(slug)}`);
    if (!response.success || !response.data) {
      throw new Error("Kuryana returned invalid title details");
    }
    return normalizeDetails(response.data, slug);
  });
}

export function getAsianCredits(slugOrId: string | number, baseUrl: string): Promise<KuryanaCreditsResponse["data"]> {
  const slug = normalizeSlug(slugOrId);
  return cache.remember(`kuryana:credits:${slug.toLowerCase()}`, DETAILS_TTL_SECONDS, async () => {
    const response = await request<KuryanaCreditsResponse>(baseUrl, `/v2/dramas/${encodeURIComponent(slug)}/cast`);
    if (!response.success || !response.data) throw new Error("Kuryana returned invalid credits");
    return response.data;
  });
}
