import type { ExtractedMetadata, Reference, SourceType } from '../types';


// Helper: Format single author name into APA style (LastName, A. A.)
export function formatAuthorName(name: string): string {
  name = name.trim();
  if (!name) return '';

  // Check if it's a corporate/institutional author
  const corporateKeywords = [
    'organization', 'organización', 'association', 'asociación', 'university', 'universidad',
    'government', 'gobierno', 'ministry', 'ministerio', 'department', 'departamento', 'institute',
    'instituto', 'society', 'sociedad', 'company', 'compañía', 'corp', 'inc', 'ltd', 'center', 'centro',
    'who', 'oms', 'un', 'onu', 'nasa', 'wikipedia', 'bbc', 'nytimes', 'cnn', 'el país', 'elmundo', 'reuters',
    'office', 'oficina', 'banco', 'bank', 'foundation', 'fundación'
  ];
  
  const isCorporate = corporateKeywords.some(keyword => name.toLowerCase().includes(keyword)) ||
                      (name.split(' ').length > 3 && !name.includes(','));
  
  if (isCorporate) {
    return name; // Keep corporate/institutional names unchanged
  }

  // If already inverted (contains comma)
  if (name.includes(',')) {
    const parts = name.split(',');
    const lastName = parts[0].trim();
    const firstMiddle = parts[1].trim();
    
    // Check if firstMiddle is already initials (e.g. "J. H." or "J.")
    if (/^[A-Z]\.?(\s+[A-Z]\.?)*$/.test(firstMiddle)) {
      return `${lastName}, ${firstMiddle}`;
    }
    
    // Convert firstMiddle to initials
    const initials = firstMiddle
      .split(/\s+/)
      .map(part => part.charAt(0).toUpperCase() + '.')
      .join(' ');
    return `${lastName}, ${initials}`;
  }

  // Otherwise, split by space and assume last word is last name
  const nameParts = name.split(/\s+/).filter(Boolean);
  if (nameParts.length === 1) {
    return name;
  }

  // Check for common compound last names or particles (de, del, van, von)
  const particles = ['de', 'del', 'la', 'las', 'van', 'von', 'der'];
  let lastNameIndex = nameParts.length - 1;
  
  if (nameParts.length > 2 && particles.includes(nameParts[nameParts.length - 2].toLowerCase())) {
    lastNameIndex = nameParts.length - 2;
  }

  const lastName = nameParts.slice(lastNameIndex).join(' ');
  const firstNames = nameParts.slice(0, lastNameIndex);
  const initials = firstNames.map(part => part.charAt(0).toUpperCase() + '.').join(' ');

  return `${lastName}, ${initials}`;
}

// Helper: Format list of authors
export function formatAuthorsList(authors: string[], lang: string = 'es'): string {
  if (authors.length === 0) return '';
  
  const formatted = authors.map(a => formatAuthorName(a)).filter(Boolean);
  if (formatted.length === 0) return '';

  const ampersand = lang === 'es' ? '&' : '&';

  if (formatted.length === 1) {
    return formatted[0];
  }
  if (formatted.length === 2) {
    return `${formatted[0]} ${ampersand} ${formatted[1]}`;
  }
  
  if (formatted.length <= 20) {
    const mainList = formatted.slice(0, -1).join(', ');
    return `${mainList}, ${ampersand} ${formatted[formatted.length - 1]}`;
  }

  // APA 7: for more than 20 authors, list the first 19, then an ellipsis (...), then the final one.
  const first19 = formatted.slice(0, 19).join(', ');
  const last = formatted[formatted.length - 1];
  return `${first19}, ... ${last}`;
}

// Helper: Extract last name or corporate name for short citation citations
function getCitationName(name: string): string {
  name = name.trim();
  if (!name) return '';

  const corporateKeywords = [
    'organization', 'organización', 'association', 'asociación', 'university', 'universidad',
    'government', 'gobierno', 'ministry', 'ministerio', 'department', 'departamento', 'institute',
    'instituto', 'society', 'sociedad', 'company', 'compañía', 'corp', 'inc', 'ltd', 'center', 'centro',
    'who', 'oms', 'un', 'onu', 'nasa', 'wikipedia', 'bbc', 'nytimes', 'cnn', 'el país', 'elmundo'
  ];
  
  const isCorporate = corporateKeywords.some(keyword => name.toLowerCase().includes(keyword)) ||
                      (name.split(' ').length > 3 && !name.includes(','));
                      
  if (isCorporate) {
    // Shorten very long corporate names for citations (e.g. WHO instead of World Health Organization)
    if (name.toLowerCase().includes('world health organization')) return 'WHO';
    if (name.toLowerCase().includes('organización mundial de la salud')) return 'OMS';
    if (name.toLowerCase().includes('united nations')) return 'UN';
    if (name.toLowerCase().includes('naciones unidas')) return 'ONU';
    
    const words = name.split(' ');
    if (words.length > 3) {
      return words.slice(0, 3).join(' ') + '...';
    }
    return name;
  }

  if (name.includes(',')) {
    return name.split(',')[0].trim();
  }

  const parts = name.split(/\s+/);
  return parts[parts.length - 1];
}

// Helper: Format date for references
export function formatPublicationDate(dateStr: string, sourceType: SourceType, lang: string = 'es'): string {
  if (!dateStr) {
    return lang === 'es' ? 's.f.' : 'n.d.';
  }

  // Try parsing the date
  const dateObj = new Date(dateStr);
  const isValidDate = !isNaN(dateObj.getTime()) && dateStr.includes('-');

  if (!isValidDate) {
    // If it's just a year
    if (/^\d{4}$/.test(dateStr.trim())) {
      return dateStr.trim();
    }
    return dateStr; // Return raw string if we can't parse it
  }

  const year = dateObj.getFullYear();
  
  // For journals and books/pdfs, APA 7 only needs the year
  if (sourceType === 'scientific' || sourceType === 'pdf') {
    return `${year}`;
  }

  // For websites, blogs, and newspapers, APA 7 uses (Year, Month Day)
  const monthNamesEs = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];
  
  const monthNamesEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const day = dateObj.getDate() + 1; // Correct for timezone offset if needed, but simple getDate is fine
  const monthIdx = dateObj.getMonth();

  if (lang === 'es') {
    const month = monthNamesEs[monthIdx];
    return `${year}, ${day} de ${month}`;
  } else {
    const month = monthNamesEn[monthIdx];
    return `${year}, ${month} ${day}`;
  }
}

// Main generation function
export function generateReference(metadata: ExtractedMetadata): Reference {
  const { title, authors, publishDate, siteName, publisher, url, language, sourceType } = metadata;
  const lang = language === 'es' ? 'es' : 'en';

  // 1. Author section
  let authorSection = '';
  let citationAuthor = '';

  if (authors.length > 0) {
    authorSection = formatAuthorsList(authors, lang);
    
    // Citation Author logic
    if (authors.length === 1) {
      citationAuthor = getCitationName(authors[0]);
    } else if (authors.length === 2) {
      const name1 = getCitationName(authors[0]);
      const name2 = getCitationName(authors[1]);
      const connector = lang === 'es' ? 'y' : 'and';
      citationAuthor = `${name1} ${connector} ${name2}`;
    } else {
      // 3 or more authors: et al.
      const name1 = getCitationName(authors[0]);
      citationAuthor = `${name1} et al.`;
    }
  } else {
    // If no author: Title moves to the author position
    authorSection = title;
    // For citation, use a shortened title in quotes
    const words = title.split(' ');
    citationAuthor = words.length > 3 
      ? `"${words.slice(0, 3).join(' ')}..."` 
      : `"${title}"`;
  }

  // Ensure authorSection ends with a period unless it already has punctuation
  if (authorSection && !authorSection.endsWith('.') && !authorSection.endsWith('?')) {
    authorSection += '.';
  }

  // 2. Date section
  const dateFormatted = formatPublicationDate(publishDate, sourceType, lang);
  const dateSection = `(${dateFormatted}).`;

  // 3. Citations Year
  let citationYear = lang === 'es' ? 's.f.' : 'n.d.';
  if (publishDate) {
    const match = publishDate.match(/\b\d{4}\b/);
    if (match) {
      citationYear = match[0];
    } else if (/^\d{4}$/.test(publishDate.trim())) {
      citationYear = publishDate.trim();
    }
  }

  // 4. Source specific formatting (Rules for APA 7)
  let formattedTitle = '';
  let sourceSection = '';

  switch (sourceType) {
    case 'website':
      // Title is italicized, site name is plain
      formattedTitle = `*${title}*`;
      if (siteName && siteName !== publisher) {
        sourceSection = `${siteName}.`;
      }
      break;

    case 'blog':
      // Title is plain, Blog name is italicized
      formattedTitle = title;
      sourceSection = siteName ? `*${siteName}*.` : '';
      break;

    case 'newspaper':
      // Title is plain, Newspaper name is italicized
      formattedTitle = title;
      sourceSection = siteName ? `*${siteName}*.` : '';
      break;

    case 'scientific':
      // Title is plain, Journal name is italicized
      formattedTitle = title;
      sourceSection = siteName ? `*${siteName}*.` : '';
      break;

    case 'pdf':
      // Title is italicized, followed by [Archivo PDF] or [PDF document]
      const pdfLabel = lang === 'es' ? '[Archivo PDF]' : '[PDF document]';
      formattedTitle = `*${title}* ${pdfLabel}`;
      if (siteName) {
        sourceSection = `${siteName}.`;
      }
      break;

    case 'institutional':
      // Title is italicized, publisher is plain
      formattedTitle = `*${title}*`;
      const pub = publisher || siteName;
      if (pub && pub !== authorSection.replace(/\.$/, '')) {
        sourceSection = `${pub}.`;
      }
      break;

    default:
      formattedTitle = `*${title}*`;
      if (siteName) {
        sourceSection = `${siteName}.`;
      }
  }

  // Ensure formattedTitle ends with a period if there's no sourceSection
  if (formattedTitle && !formattedTitle.endsWith('.') && !formattedTitle.endsWith('?') && !sourceSection) {
    formattedTitle += '.';
  } else if (formattedTitle && !formattedTitle.endsWith('.') && !formattedTitle.endsWith('?') && sourceSection) {
    formattedTitle += '.';
  }

  // Join sections. Note that authors list has a period, date has a period, title has a period, source has a period.

  // We need to format the space between them nicely
  let apaReference = '';
  if (authors.length > 0) {
    apaReference = `${authorSection} ${dateSection} ${formattedTitle} ${sourceSection ? sourceSection + ' ' : ''}${url}`;
  } else {
    // If no author, Title is first
    apaReference = `${formattedTitle} ${dateSection} ${sourceSection ? sourceSection + ' ' : ''}${url}`;
  }

  // 6. Citations
  // Narrative: Author (Year)
  const narrativeCitation = `${citationAuthor} (${citationYear})`;
  
  // Parenthetical: (Author, Year)
  const parentheticalCitation = `(${citationAuthor}, ${citationYear})`;

  return {
    id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 9),
    metadata,
    apaReference,
    narrativeCitation,
    parentheticalCitation,
    createdAt: new Date().toISOString(),
    isFavorite: false
  };
}
