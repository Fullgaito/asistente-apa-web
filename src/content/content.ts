import type { ExtractedMetadata, SourceType } from '../types';
import { logger } from '../utils/logger';


// Extractor helper functions
function getMetaValue(selectors: string[]): string {
  for (const selector of selectors) {
    const el = document.querySelector(selector);
    if (el) {
      const content = el.getAttribute('content') || el.getAttribute('value');
      if (content) return content.trim();
    }
  }
  return '';
}

function getMultipleMetaValues(selectors: string[]): string[] {
  const values: string[] = [];
  for (const selector of selectors) {
    const elements = document.querySelectorAll(selector);
    elements.forEach((el) => {
      const content = el.getAttribute('content') || el.getAttribute('value');
      if (content && !values.includes(content.trim())) {
        values.push(content.trim());
      }
    });
  }
  return values;
}

// Scrape JSON-LD
function extractJsonLd(): Partial<ExtractedMetadata> & { authors?: string[] } {
  const jsonLdElements = document.querySelectorAll('script[type="application/ld+json"]');
  const extracted: Partial<ExtractedMetadata> & { authors?: string[] } = {};

  for (const el of jsonLdElements) {
    try {
      const data = JSON.parse(el.textContent || '{}');
      
      // Handle array of schemas or single object
      const schemas = Array.isArray(data) ? data : [data];
      
      for (const schema of schemas) {
        // Find article, webpage or creative work types
        const type = schema['@type'];
        if (!type) continue;

        const isArticle = /Article|NewsArticle|BlogPosting|TechArticle|ScholarlyArticle/i.test(type);
        const isWebPage = /WebPage|WebSite/i.test(type);

        if (isArticle || isWebPage) {
          // Title
          if (!extracted.title && (schema.headline || schema.name)) {
            extracted.title = (schema.headline || schema.name).trim();
          }

          // Authors
          if (!extracted.authors && schema.author) {
            const authorsList: string[] = [];
            const authorData = Array.isArray(schema.author) ? schema.author : [schema.author];
            
            for (const auth of authorData) {
              if (typeof auth === 'string') {
                authorsList.push(auth.trim());
              } else if (auth && typeof auth === 'object' && auth.name) {
                authorsList.push(auth.name.trim());
              }
            }
            if (authorsList.length > 0) {
              extracted.authors = authorsList;
            }
          }

          // Date
          if (!extracted.publishDate && (schema.datePublished || schema.dateCreated)) {
            const dateStr = schema.datePublished || schema.dateCreated;
            if (typeof dateStr === 'string') {
              extracted.publishDate = dateStr.split('T')[0]; // YYYY-MM-DD
            }
          }

          // Site Name / Publisher
          if (!extracted.siteName && schema.publisher?.name) {
            extracted.siteName = schema.publisher.name.trim();
          }
          if (!extracted.publisher && schema.publisher?.name) {
            extracted.publisher = schema.publisher.name.trim();
          }

          // Language
          if (!extracted.language && schema.inLanguage) {
            extracted.language = typeof schema.inLanguage === 'string' 
              ? schema.inLanguage.trim() 
              : (schema.inLanguage.name || '');
          }
        }
      }
    } catch (e) {
      // Ignore JSON parse errors for malformed schemas
    }
  }

  return extracted;
}

// Scrape Dublin Core, OG, Meta Tags
function extractMetaTags(): Partial<ExtractedMetadata> & { authors?: string[] } {
  const extracted: Partial<ExtractedMetadata> & { authors?: string[] } = {};

  // Title
  extracted.title = getMetaValue([
    'meta[property="og:title"]',
    'meta[name="twitter:title"]',
    'meta[name="dc.title"]',
    'meta[name="title"]',
    'meta[name="citation_title"]'
  ]);

  // Authors (handling multiple citation_author meta tags)
  const citationAuthors = getMultipleMetaValues(['meta[name="citation_author"]']);
  if (citationAuthors.length > 0) {
    extracted.authors = citationAuthors;
  } else {
    const singleAuthor = getMetaValue([
      'meta[name="author"]',
      'meta[property="article:author"]',
      'meta[name="dc.creator"]',
      'meta[name="dc.publisher"]'
    ]);
    if (singleAuthor) {
      // Split by common delimiters if it looks like a list
      if (/,|y|and/i.test(singleAuthor) && !/^[A-Z][a-z]+,\s[A-Z]\.?$/.test(singleAuthor)) {
        extracted.authors = singleAuthor
          .split(/,|\band\b|\by\b/gi)
          .map(a => a.trim())
          .filter(Boolean);
      } else {
        extracted.authors = [singleAuthor];
      }
    }
  }

  // Publish Date
  const rawDate = getMetaValue([
    'meta[property="article:published_time"]',
    'meta[name="publish-date"]',
    'meta[name="pubdate"]',
    'meta[name="dc.date"]',
    'meta[name="dc.date.issued"]',
    'meta[name="citation_publication_date"]',
    'meta[name="date"]'
  ]);
  if (rawDate) {
    extracted.publishDate = rawDate.split('T')[0]; // Extract date portion YYYY-MM-DD
  }

  // Site Name & Publisher
  extracted.siteName = getMetaValue([
    'meta[property="og:site_name"]',
    'meta[name="citation_journal_title"]'
  ]);
  extracted.publisher = getMetaValue([
    'meta[name="publisher"]',
    'meta[name="dc.publisher"]',
    'meta[name="citation_publisher"]'
  ]);

  // Language
  extracted.language = getMetaValue([
    'meta[name="dc.language"]',
    'meta[property="og:locale"]',
    'meta[name="language"]'
  ]);

  // URL
  extracted.url = getMetaValue([
    'meta[property="og:url"]',
    'meta[name="twitter:url"]',
    'link[rel="canonical"]'
  ]);

  return extracted;
}

// Scrape HTML DOM Elements directly
function scrapeDomHeuristics(): Partial<ExtractedMetadata> & { authors?: string[] } {
  const extracted: Partial<ExtractedMetadata> & { authors?: string[] } = {};

  // Title fallback
  const h1 = document.querySelector('h1');
  if (h1) {
    extracted.title = h1.textContent?.trim() || '';
  } else {
    extracted.title = document.title?.trim() || '';
  }

  // Author heuristic
  const authorEl = document.querySelector('[itemprop="author"], [class*="author" i], [id*="author" i], [class*="byline" i]');
  if (authorEl) {
    const text = authorEl.textContent?.replace(/by\b/i, '').trim();
    if (text && text.length < 100) { // Safety check to prevent grabbing giant blocks of text
      extracted.authors = [text];
    }
  }

  // Date heuristic
  const timeEl = document.querySelector('time');
  if (timeEl) {
    const datetime = timeEl.getAttribute('datetime') || timeEl.textContent;
    if (datetime) {
      extracted.publishDate = datetime.trim().split('T')[0];
    }
  } else {
    const dateEl = document.querySelector('[class*="date" i], [class*="published" i]');
    if (dateEl) {
      const text = dateEl.textContent?.trim() || '';
      // Quick regex match for YYYY-MM-DD or readable dates
      const match = text.match(/\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/);
      if (match) {
        extracted.publishDate = match[0];
      }
    }
  }

  return extracted;
}

// Detect language from HTML node
function getDocumentLanguage(): string {
  return document.documentElement.lang || 'es';
}

// Classify Source Type automatically based on document markers
function detectSourceType(url: string, title: string, siteName: string): SourceType {
  const lowerUrl = url.toLowerCase();
  const lowerTitle = title.toLowerCase();
  const lowerSite = siteName.toLowerCase();

  if (lowerUrl.endsWith('.pdf') || document.contentType === 'application/pdf') {
    return 'pdf';
  }

  if (/journal|scientific|sciencedirect|scholar|doi\.org|arxiv/i.test(lowerUrl) || 
      /revista|redalyc|scielo|academic|researchgate/i.test(lowerUrl)) {
    return 'scientific';
  }

  if (/gov|gob|mil|who\.int|un\.org|unesco|cepal|imf\.org|worldbank/i.test(lowerUrl) || 
      /org/i.test(lowerUrl)) {
    return 'institutional';
  }

  if (/blog|medium\.com|substack|wordpress|blogspot/i.test(lowerUrl) || 
      /blog/i.test(lowerTitle) || /blog/i.test(lowerSite)) {
    return 'blog';
  }

  if (/news|newspaper|nytimes|bbc|cnn|elpais|elmundo|lanacion|infobae|reuters|apnews/i.test(lowerUrl) || 
      /news|diario|periodico/i.test(lowerSite)) {
    return 'newspaper';
  }

  return 'website';
}

// Extract full metadata with cascading fallback strategy
function extractPageMetadata(): ExtractedMetadata {
  const jsonLd = extractJsonLd();
  const metaTags = extractMetaTags();
  const dom = scrapeDomHeuristics();

  logger.info('Extracted JSON-LD:', jsonLd);
  logger.info('Extracted Meta Tags:', metaTags);
  logger.info('Extracted DOM:', dom);

  // Cascading merge
  const title = jsonLd.title || metaTags.title || dom.title || document.title || 'Sin título';
  
  let authors = jsonLd.authors || metaTags.authors || dom.authors || [];
  // Clean up author list: remove numbers, emails, words like "por", "by", etc.
  authors = authors.map(author => {
    return author
      .replace(/^(por|by|escrito por)\s+/i, '')
      .replace(/\s+-\s+.*$/, '') // Remove trailing descriptions
      .trim();
  }).filter(Boolean);

  const author = authors.join(', ') || '';
  const publishDate = jsonLd.publishDate || metaTags.publishDate || dom.publishDate || '';
  
  // Clean domain name for Site Name fallback
  let host = window.location.hostname;
  if (host.startsWith('www.')) host = host.substring(4);
  const domainName = host.split('.')[0].toUpperCase();

  const siteName = jsonLd.siteName || metaTags.siteName || dom.siteName || domainName;
  const publisher = jsonLd.publisher || metaTags.publisher || siteName || '';
  const language = jsonLd.language || metaTags.language || getDocumentLanguage() || 'es';
  const url = metaTags.url || window.location.href;
  const accessedDate = new Date().toISOString().split('T')[0];
  const sourceType = detectSourceType(url, title, siteName);

  return {
    title,
    author,
    authors,
    publishDate,
    siteName,
    publisher,
    language: language.substring(0, 2).toLowerCase(), // Ensure e.g. "en-US" -> "en"
    url,
    accessedDate,
    sourceType,
  };
}

// Set up communication channel
chrome.runtime.onMessage.addListener((
  request: { action: string }, 
  _sender: chrome.runtime.MessageSender, 
  sendResponse: (response?: any) => void
) => {
  if (request.action === 'extractMetadata') {
    logger.info('Received extractMetadata request');
    try {
      const metadata = extractPageMetadata();
      sendResponse({ success: true, metadata });
    } catch (err) {
      logger.error('Scraping error', err);
      sendResponse({ success: false, error: String(err) });
    }
  }
  return true; // Keep message channel open for async response
});


logger.info('Content script initialized and listening.');
