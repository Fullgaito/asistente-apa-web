import type { ExtractedMetadata } from '../types';


export function parsePdfMetadata(url: string, tabTitle: string): ExtractedMetadata {
  // Try to clean title from filename in URL
  let title = tabTitle || '';
  
  // If the title is just a URL or placeholder, try to parse it from the filename
  if (!title || title.startsWith('http') || title.toLowerCase().endsWith('.pdf')) {
    try {
      const decodedUrl = decodeURIComponent(url);
      const urlParts = decodedUrl.split('/');
      const lastPart = urlParts[urlParts.length - 1];
      if (lastPart && lastPart.toLowerCase().endsWith('.pdf')) {
        // Clean filename: e.g. "report_on_health_2024.pdf" -> "Report on health 2024"
        title = lastPart
          .replace(/\.pdf$/i, '')
          .replace(/[_-]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        
        // Capitalize first letter
        if (title) {
          title = title.charAt(0).toUpperCase() + title.slice(1);
        }
      }
    } catch (e) {
      // Keep title as is
    }
  }

  if (!title) {
    title = 'Documento PDF';
  }

  // Attempt to extract year from URL: e.g., /2023/12/file.pdf -> "2023"
  let publishDate = '';
  const yearMatch = url.match(/\b(19\d{2}|20\d{2})\b/);
  if (yearMatch) {
    publishDate = yearMatch[0];
  }

  // Attempt to extract institutional publisher or site name from URL
  let siteName = 'Documento PDF';
  let publisher = '';
  try {
    const parsedUrl = new URL(url);
    let hostname = parsedUrl.hostname;
    if (hostname.startsWith('www.')) hostname = hostname.substring(4);
    
    // e.g. "who.int" -> "WHO" or "who.int"
    const domainParts = hostname.split('.');
    if (domainParts.length >= 2) {
      const primaryDomain = domainParts[domainParts.length - 2];
      siteName = primaryDomain.toUpperCase();
      publisher = hostname;
    }
  } catch (e) {
    // Keep defaults
  }

  return {
    title,
    author: '', // Typically empty for PDF URL analysis, user can fill in
    authors: [],
    publishDate,
    siteName,
    publisher,
    language: 'es',
    url,
    accessedDate: new Date().toISOString().split('T')[0],
    sourceType: 'pdf'
  };
}
