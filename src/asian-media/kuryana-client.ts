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

async function request<T>(baseUrl: string, path: string): Promise<T> {
  const base = new URL(baseUrl);
  const url = new URL(path, base);
  const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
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
    if (!response.success || !response.data || typeof response.data.id !== "number") {
      throw new Error("Kuryana returned invalid title details");
    }
    return response.data;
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
