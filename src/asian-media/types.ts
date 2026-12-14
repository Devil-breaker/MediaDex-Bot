export type AsianMediaType = "movie" | "drama";

export interface KuryanaSearchTitle {
  id: number;
  slug?: string;
  title: string;
  type?: string | null;
  year?: number | null;
  rating?: number | null;
  image?: string | null;
}

export interface KuryanaSearchResponse {
  success: boolean;
  data?: {
    dramas?: KuryanaSearchTitle[];
  } | null;
}

export interface KuryanaCredit {
  name: string;
  slug?: string | null;
  character?: string | null;
  role?: string | null;
}

export interface KuryanaCreditsResponse {
  success: boolean;
  data?: {
    cast?: Record<string, KuryanaCredit[]>;
  } | null;
}

export interface KuryanaDetails {
  id: number;
  slug?: string | null;
  title?: string | null;
  complete_title?: string | null;
  year?: number | null;
  native_title?: string | null;
  also_known_as?: string[] | null;
  type?: string | null;
  country?: string | null;
  language?: string | null;
  release_date?: string | null;
  aired?: string | null;
  aired_on?: string | null;
  original_network?: string | null;
  duration?: string | null;
  episodes?: number | null;
  seasons?: number | null;
  rating?: number | null;
  scored_by?: number | null;
  ranked?: number | null;
  popularity?: number | null;
  watchers?: number | null;
  content_rating?: string | null;
  genres?: string[] | null;
  tags?: string[] | null;
  poster?: string | null;
  synopsis?: string | null;
  director?: string | null;
  screenwriter?: string | null;
  screenwriter_and_director?: string | null;
}

export interface KuryanaDetailsResponse {
  success: boolean;
  data?: KuryanaDetails | null;
}
