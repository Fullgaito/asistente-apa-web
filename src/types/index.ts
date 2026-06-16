export type SourceType =
  | 'website'
  | 'blog'
  | 'newspaper'
  | 'scientific'
  | 'institutional'
  | 'pdf';

export interface ExtractedMetadata {
  title: string;
  author: string; // Plain string representation (comma-separated or original)
  authors: string[]; // Structured array of authors
  publishDate: string; // YYYY-MM-DD or partial or empty
  siteName: string;
  publisher: string;
  language: string;
  url: string;
  accessedDate: string; // YYYY-MM-DD when generated
  sourceType: SourceType;
}

export interface Reference {
  id: string;
  metadata: ExtractedMetadata;
  apaReference: string;
  narrativeCitation: string;
  parentheticalCitation: string;
  createdAt: string; // ISO string
  isFavorite: boolean;
}

export interface SearchFilters {
  query: string;
  sortBy: 'createdAt' | 'author' | 'title';
  sortOrder: 'asc' | 'desc';
  sourceType: SourceType | 'all';
  favoritesOnly: boolean;
}
