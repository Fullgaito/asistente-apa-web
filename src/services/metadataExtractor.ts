import type { ExtractedMetadata } from '../types';


export function normalizeMetadata(raw: Partial<ExtractedMetadata>): ExtractedMetadata {
  const title = (raw.title || 'Sin título').trim();
  let authors = raw.authors || [];
  let author = (raw.author || '').trim();

  // If we have an author string but no structured array, split it
  if (authors.length === 0 && author) {
    authors = author
      .split(/,|\band\b|\by\b/gi)
      .map(a => a.trim())
      .filter(Boolean);
  }

  // Deduplicate and clean authors list
  authors = Array.from(new Set(authors))
    .map(a => a.replace(/^(por|by|escrito por)\s+/i, '').trim())
    .filter(Boolean);

  // Re-synchronize single string field
  author = authors.join(', ');

  // Clean date
  let publishDate = (raw.publishDate || '').trim();
  // If date looks like a full timestamp, extract just the date part
  if (publishDate.includes('T')) {
    publishDate = publishDate.split('T')[0];
  }

  return {
    title,
    author,
    authors,
    publishDate,
    siteName: (raw.siteName || '').trim(),
    publisher: (raw.publisher || '').trim(),
    language: (raw.language || 'es').substring(0, 2).toLowerCase(),
    url: (raw.url || '').trim(),
    accessedDate: raw.accessedDate || new Date().toISOString().split('T')[0],
    sourceType: raw.sourceType || 'website'
  };
}
