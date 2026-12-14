export type MediaKind = "movie" | "tv";

export interface TmdbSearchItem {
  id: number;
  media_type?: "movie" | "tv" | "person";
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  overview?: string;
  vote_average?: number;
  vote_count?: number;
}

export interface TmdbSearchResponse {
  results: TmdbSearchItem[];
}

export interface TmdbCredit {
  id: number;
  name: string;
  character?: string;
  job?: string;
  department?: string;
  order?: number;
}

export interface TmdbAggregateCrewCredit {
  id: number;
  name: string;
  department?: string;
  jobs?: Array<{ job: string; episode_count?: number }>;
}

export interface TmdbAggregateCredits {
  crew?: TmdbAggregateCrewCredit[];
}

export interface TmdbVideo {
  key: string;
  name: string;
  site: string;
  type: string;
  official?: boolean;
}

export interface TmdbDetails {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  last_air_date?: string;
  status?: string;
  poster_path?: string | null;
  overview?: string;
  vote_average?: number;
  vote_count?: number;
  runtime?: number | null;
  episode_run_time?: number[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  last_episode_to_air?: { runtime?: number | null };
  created_by?: Array<{ id: number; name: string }>;
  genres?: Array<{ id: number; name: string }>;
  production_countries?: Array<{ iso_3166_1: string; name: string }>;
  spoken_languages?: Array<{ english_name?: string; iso_639_1: string; name: string }>;
  production_companies?: Array<{ id: number; name: string }>;
  origin_country?: string[];
  networks?: Array<{ id: number; name: string }>;
  credits?: {
    cast?: TmdbCredit[];
    crew?: TmdbCredit[];
  };
  videos?: { results?: TmdbVideo[] };
  external_ids?: { imdb_id?: string | null };
}

export interface TmdbSearchResult {
  item: TmdbSearchItem;
  kind: MediaKind;
}

export interface Rating {
  source: string;
  value: string | number | null;
  score: number | null;
  votes: number | null;
  fresh?: number | null;
}

export interface MdbListResponse {
  ratings?: Rating[];
}
