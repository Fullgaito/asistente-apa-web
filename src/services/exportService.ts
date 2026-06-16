import type { Reference } from '../types';


function cleanString(str: string): string {
  return str.replace(/["\\]/g, '');
}

// Generate a BibTeX key from authors, year, and title
function generateBibtexKey(ref: Reference): string {
  const author = ref.metadata.authors.length > 0 
    ? ref.metadata.authors[0].split(/[ ,]/)[0].toLowerCase() 
    : 'anon';
  
  let year = 'nodate';
  if (ref.metadata.publishDate) {
    const m = ref.metadata.publishDate.match(/\b\d{4}\b/);
    if (m) year = m[0];
  }

  const titleWords = ref.metadata.title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 3)
    .slice(0, 2)
    .join('');
  
  const titlePart = titleWords || 'ref';
  
  return `${author}${year}${titlePart}`;
}

export const exportService = {
  // 1. Plain Text APA Reference list
  toTXT(references: Reference[]): string {
    return references
      .map((ref, idx) => {
        // Strip markdown asterisks (which represent italics in raw text)
        const cleanRef = ref.apaReference.replace(/\*/g, '');
        return `${idx + 1}. ${cleanRef}`;
      })
      .join('\n\n');
  },

  // 2. CSV exporter
  toCSV(references: Reference[]): string {
    const headers = ['ID', 'Tipo', 'Titulo', 'Autores', 'Fecha Publicacion', 'Sitio Web/Revista', 'Editor/Institucion', 'URL', 'Fecha Acceso', 'Referencia APA'];
    
    const rows = references.map(ref => [
      ref.id,
      ref.metadata.sourceType,
      ref.metadata.title,
      ref.metadata.author,
      ref.metadata.publishDate || 's.f.',
      ref.metadata.siteName,
      ref.metadata.publisher,
      ref.metadata.url,
      ref.metadata.accessedDate,
      ref.apaReference.replace(/\*/g, '') // strip markdown italics
    ]);

    const csvContent = [
      headers.map(h => `"${cleanString(h)}"`).join(','),
      ...rows.map(row => row.map(cell => `"${cleanString(String(cell))}"`).join(','))
    ].join('\n');

    return csvContent;
  },

  // 3. JSON format
  toJSON(references: Reference[]): string {
    return JSON.stringify(references, null, 2);
  },

  // 4. BibTeX format
  toBibTeX(references: Reference[]): string {
    return references.map(ref => {
      const key = generateBibtexKey(ref);
      const authorsFormatted = ref.metadata.authors.length > 0 
        ? ref.metadata.authors.map(a => a.replace(/,/g, '')).join(' and ') 
        : 'Anonymous';
      
      const year = ref.metadata.publishDate ? ref.metadata.publishDate.substring(0, 4) : 's.f.';
      const cleanTitle = ref.metadata.title.replace(/\*/g, '');
      const cleanSite = ref.metadata.siteName.replace(/\*/g, '');

      let bibEntry = '';

      switch (ref.metadata.sourceType) {
        case 'scientific':
          bibEntry = `@article{${key},\n` +
            `  author = {${authorsFormatted}},\n` +
            `  title = {${cleanTitle}},\n` +
            `  journal = {${cleanSite || 'Journal'}},\n` +
            `  year = {${year}},\n` +
            `  url = {${ref.metadata.url}},\n` +
            `  note = {Recuperado el ${ref.metadata.accessedDate}}\n` +
            `}`;
          break;

        case 'pdf':
          bibEntry = `@techreport{${key},\n` +
            `  author = {${authorsFormatted}},\n` +
            `  title = {${cleanTitle}},\n` +
            `  institution = {${cleanSite || ref.metadata.publisher || 'Unknown'}},\n` +
            `  year = {${year}},\n` +
            `  type = {PDF document},\n` +
            `  url = {${ref.metadata.url}},\n` +
            `  note = {Recuperado el ${ref.metadata.accessedDate}}\n` +
            `}`;
          break;

        default: // website, blog, newspaper
          bibEntry = `@misc{${key},\n` +
            `  author = {${authorsFormatted}},\n` +
            `  title = {${cleanTitle}},\n` +
            `  howpublished = {\\url{${ref.metadata.url}}},\n` +
            `  year = {${year}},\n` +
            `  note = {Sitio: ${cleanSite}. Accedido el ${ref.metadata.accessedDate}}\n` +
            `}`;
          }

      return bibEntry;
    }).join('\n\n');
  }
};
