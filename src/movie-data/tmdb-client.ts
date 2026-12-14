import { cache } from "../storage/cache.js";
import type { MediaKind, TmdbAggregateCredits, TmdbDetails, TmdbSearchItem, TmdbSearchResult, TmdbSearchResponse } from "./types.js";

const BASE_URL = "https://api.themoviedb.org/3";
const TTL_SECONDS = 6 * 60 * 60;
const RETRYABLE_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
]);

function getNetworkCode(error: unknown): string | undefined {
  if (!(error instanceof Error) || !error.cause || typeof error.cause !== "object") return undefined;
  const code = (error.cause as { code?: unknown }).code;
  return typeof code === "string" && RETRYABLE_NETWORK_CODES.has(code) ? code : undefined;
}

async function fetchWithTransientRetry(url: URL): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fetch(url, { signal: AbortSignal.timeout(8_000) });
    } catch (error) {
      if (attempt >= 2 || !getNetworkCode(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
}

async function request<T>(path: string, apiKey: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("language", "en-US");
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const response = await fetchWithTransientRetry(url);
  if (!response.ok) throw new Error(`TMDB request failed (${response.status})`);
  return (await response.json()) as T;
}

export function getPosterUrl(path: string | null | undefined): string | undefined {
  return path ? `https://image.tmdb.org/t/p/w500${path}` : undefined;
}

export function getTitle(item: TmdbSearchItem): string {
  return item.title ?? item.name ?? item.original_title ?? item.original_name ?? "Untitled";
}

export function getYear(item: Pick<TmdbSearchItem, "release_date" | "first_air_date">): string | undefined {
  const date = item.release_date ?? item.first_air_date;
  const year = date?.slice(0, 4);
  return year && /^\d{4}$/.test(year) ? year : undefined;
}

export function getReleaseLabel(details: TmdbDetails, kind: MediaKind): string | undefined {
  const start = (kind === "movie" ? details.release_date : details.first_air_date)?.slice(0, 4);
  if (!start || !/^\d{4}$/.test(start)) return undefined;
  if (kind === "movie") return start;
  const end = details.last_air_date?.slice(0, 4);
  if (details.status === "Ended" || details.status === "Canceled") {
    return end && /^\d{4}$/.test(end) && end !== start ? `${start}–${end}` : start;
  }
  return `${start}–present`;
}

export async function searchTitles(query: string, apiKey: string, kind?: MediaKind): Promise<TmdbSearchResult[]> {
  const normalized = query.trim();
  if (normalized.length < 2) return [];
  const searchType = kind ?? "multi";
  return cache.remember(`tmdb:search:${searchType}:${normalized.toLowerCase()}`, 15 * 60, async () => {
    const endpoint = kind === "movie" ? "/search/movie" : kind === "tv" ? "/search/tv" : "/search/multi";
    const data = await request<TmdbSearchResponse>(endpoint, apiKey, {
      query: normalized,
      include_adult: "false",
      page: "1",
    });
    const items = kind
      ? data.results
      : data.results.filter((item): item is TmdbSearchItem & { media_type: "movie" | "tv" } =>
        item.media_type === "movie" || item.media_type === "tv");
    return items
      .slice(0, 8)
      .map((item) => ({ item, kind: kind ?? (item.media_type === "movie" ? "movie" : "tv") }));
  });
}

export async function getDetails(id: number, kind: MediaKind, apiKey: string): Promise<TmdbDetails> {
  return cache.remember(`tmdb:details:v2:${kind}:${id}`, TTL_SECONDS, () =>
    request<TmdbDetails>(`/${kind === "movie" ? "movie" : "tv"}/${id}`, apiKey, {
      append_to_response: "credits,videos,external_ids",
    }),
  );
}

export async function getAggregateCredits(id: number, apiKey: string): Promise<TmdbAggregateCredits> {
  return cache.remember(`tmdb:aggregate-credits:v1:${id}`, TTL_SECONDS, () =>
    request<TmdbAggregateCredits>(`/tv/${id}/aggregate_credits`, apiKey),
  );
}
