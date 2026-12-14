export type MangaSeriesType = "Manga" | "Manhwa" | "Manhua" | "Novel" | "OEL" | string;

export interface MangaAssociatedTitle {
  title: string;
}

export interface MangaGenre {
  genre: string;
}

export interface MangaCategory {
  category: string;
  votes?: number;
}

export interface MangaCreator {
  name: string;
  type?: string;
  author_id?: number;
}

export interface MangaPublisher {
  publisher_name: string;
  type?: string;
}

export interface MangaPublication {
  publication_name: string;
  publisher_name?: string;
}

export interface MangaSeries {
  series_id: number;
  title: string;
  url?: string;
  description?: string | null;
  image?: string | null;
  type?: MangaSeriesType | null;
  year?: string | number | null;
  bayesian_rating?: number | null;
  rating_votes?: number | null;
  genres?: MangaGenre[] | null;
  categories?: MangaCategory[] | null;
  latest_chapter?: number | null;
  status?: string | null;
  completed?: boolean | null;
  associated?: MangaAssociatedTitle[] | null;
  authors?: MangaCreator[] | null;
  publishers?: MangaPublisher[] | null;
  publications?: MangaPublication[] | null;
  licensed?: boolean | null;
  related_series?: Array<{ relation_type?: string; related_series_name?: string; related_series_id?: number }> | null;
}

export interface MangaSearchResponse {
  total_hits?: number;
  results?: Array<{ record?: MangaSeries } | MangaSeries>;
}

export interface MangaSeriesResponse extends MangaSeries {}
