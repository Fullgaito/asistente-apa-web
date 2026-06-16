import { useEffect, useState } from 'react';
import { 
  Copy, 
  Check, 
  Bookmark, 
  History, 
  Settings, 
  BookOpen, 
  Moon, 
  Sun,
  PenSquare,
  AlertTriangle,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import type { ExtractedMetadata, Reference, SourceType } from '../types';
import { generateReference } from '../services/apaGenerator';
import { normalizeMetadata } from '../services/metadataExtractor';
import { storageService } from '../services/storageService';
import { parsePdfMetadata } from '../services/pdfParser';
import { logger } from '../utils/logger';


export default function Popup() {
  const [activeTab, setActiveTab] = useState<'scan' | 'history'>('scan');
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Scraping / editing states
  const [metadata, setMetadata] = useState<ExtractedMetadata>({
    title: '',
    author: '',
    authors: [],
    publishDate: '',
    siteName: '',
    publisher: '',
    language: 'es',
    url: '',
    accessedDate: new Date().toISOString().split('T')[0],
    sourceType: 'website',
  });
  
  const [currentReference, setCurrentReference] = useState<Reference | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  
  // Quick history state
  const [recentRefs, setRecentRefs] = useState<Reference[]>([]);

  // Load theme preference
  useEffect(() => {
    const isDark = localStorage.getItem('theme') === 'dark' || 
      (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    setDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  // Toggle theme
  const toggleTheme = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  // Run scraper on popup load
  useEffect(() => {
    initScraper();
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const history = await storageService.getHistory();
      setRecentRefs(history.slice(0, 5)); // Show top 5
    } catch (e) {
      logger.error('Failed to load history', e);
    }
  };

  const initScraper = () => {
    setLoading(true);
    setError(null);
    setIsSaved(false);

    const isExtension = typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query;

    if (!isExtension) {
      // Mock Data for local developer environment testing
      setTimeout(() => {
        const mockMetadata: ExtractedMetadata = {
          title: 'Vite 8.0: The next generation of front-end tooling',
          author: 'Evan You, John Doe',
          authors: ['Evan You', 'John Doe'],
          publishDate: '2026-06-01',
          siteName: 'Vite Blog',
          publisher: 'Vite Core Team',
          language: 'en',
          url: 'https://vite.dev/blog/vite8',
          accessedDate: new Date().toISOString().split('T')[0],
          sourceType: 'blog',
        };
        updateMetadataState(mockMetadata);
        setLoading(false);
      }, 800);
      return;
    }

    // Step 1: Detect PDF from background check
    chrome.runtime.sendMessage({ action: 'checkPdfTab' }, (response: any) => {
      if (chrome.runtime.lastError) {
        logger.warn('Background message error', chrome.runtime.lastError);
      }

      if (response && response.isPdf) {
        // It's a PDF tab, extract metadata from title and url
        const pdfMeta = parsePdfMetadata(response.url, response.title);
        updateMetadataState(pdfMeta);
        setLoading(false);
      } else {
        // Step 2: Regular Web Page - query active tab content script
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs: chrome.tabs.Tab[]) => {
          const tab = tabs[0];
          if (!tab || !tab.id) {
            setError('No se pudo acceder a la pestaña activa.');
            setLoading(false);
            return;
          }

          // Don't inject on restricted pages (chrome://, extension pages, chrome web store)
          const restrictedUrl = !tab.url || 
            tab.url.startsWith('chrome://') || 
            tab.url.startsWith('chrome-extension://') || 
            tab.url.startsWith('https://chromewebstore.google.com');

          if (restrictedUrl) {
            setError('Las extensiones de Chrome no pueden analizar páginas de configuración ni la Chrome Web Store.');
            // Initialize empty metadata so user can type it manually
            const emptyMetadata: ExtractedMetadata = {
              title: tab.title || '',
              author: '',
              authors: [],
              publishDate: '',
              siteName: '',
              publisher: '',
              language: 'es',
              url: tab.url || '',
              accessedDate: new Date().toISOString().split('T')[0],
              sourceType: 'website',
            };
            updateMetadataState(emptyMetadata);
            setLoading(false);
            return;
          }

          // Request metadata extraction from content.ts
          chrome.tabs.sendMessage(tab.id, { action: 'extractMetadata' }, (res: any) => {
            if (chrome.runtime.lastError) {
              logger.warn('Content script not responsive, trying to execute manually', chrome.runtime.lastError);
              
              // If content script is not injected yet, initialize with page titles as fallback
              const fallbackMetadata: ExtractedMetadata = {
                title: tab.title || '',
                author: '',
                authors: [],
                publishDate: '',
                siteName: '',
                publisher: '',
                language: 'es',
                url: tab.url || '',
                accessedDate: new Date().toISOString().split('T')[0],
                sourceType: 'website',
              };
              updateMetadataState(fallbackMetadata);
              setError('No se pudo extraer metadatos automáticamente. Rellena los campos editables.');
              setLoading(false);
              return;
            }

            if (res && res.success && res.metadata) {
              updateMetadataState(res.metadata);
            } else {
              setError(res?.error || 'Error desconocido al extraer metadatos.');
            }
            setLoading(false);
          });
        });
      }
    });
  };

  const updateMetadataState = (newMeta: ExtractedMetadata) => {
    const normalized = normalizeMetadata(newMeta);
    setMetadata(normalized);
    const ref = generateReference(normalized);
    setCurrentReference(ref);
  };

  // Recalculate APA Reference when metadata fields change
  const handleFieldChange = (field: keyof ExtractedMetadata, value: any) => {
    let updated = { ...metadata, [field]: value };
    if (field === 'author') {
      // Re-split authors array
      const rawString = String(value);
      const parts = rawString.split(/,|\band\b|\by\b/gi).map(p => p.trim()).filter(Boolean);
      updated.authors = parts;
    }
    const normalized = normalizeMetadata(updated);
    setMetadata(normalized);
    const ref = generateReference(normalized);
    setCurrentReference(ref);
  };

  const handleCopy = (text: string, fieldName: string) => {
    // Strip markdown formatting (italics asterisks) for clean clipboard copying
    const plainText = text.replace(/\*/g, '');
    
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(plainText)
        .then(() => {
          setCopiedField(fieldName);
          setTimeout(() => setCopiedField(null), 1500);
        })
        .catch(err => logger.error('Clipboard error', err));
    } else {
      // Fallback
      const textArea = document.createElement('textarea');
      textArea.value = plainText;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        setCopiedField(fieldName);
        setTimeout(() => setCopiedField(null), 1500);
      } catch (err) {
        logger.error('Fallback copy failed', err);
      }
      document.body.removeChild(textArea);
    }
  };

  const handleSave = async () => {
    if (!currentReference) return;
    try {
      await storageService.saveReference(currentReference);
      await storageService.addToHistory(currentReference);
      setIsSaved(true);
      await loadHistory();
      setTimeout(() => setIsSaved(false), 2000);
    } catch (e) {
      logger.error('Error saving reference', e);
    }
  };

  const openOptionsPage = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open('/options.html', '_blank');
    }
  };

  // Helper: Render Markdown italics as JSX
  const renderItalicsText = (text: string) => {
    const parts = text.split(/(\*[^*]+\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={idx} className="italic font-serif">{part.slice(1, -1)}</em>;
      }
      return part;
    });
  };

  return (
    <div className="w-[420px] min-h-[520px] bg-slate-50 dark:bg-slate-950 font-sans flex flex-col antialiased text-slate-800 dark:text-slate-200">
      
      {/* Header bar */}
      <header className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-indigo-600 rounded-lg text-white">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight bg-gradient-to-r from-indigo-600 to-violet-500 dark:from-indigo-400 dark:to-violet-400 bg-clip-text text-transparent">
              APA Assistant
            </h1>
            <span className="text-[10px] text-slate-400 font-medium dark:text-slate-500">
              Formato APA 7ª Edición
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-1.5">
          {/* Dark Mode toggle */}
          <button 
            onClick={toggleTheme}
            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg transition-all"
            title="Cambiar tema"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
          </button>
          
          {/* Library Link */}
          <button 
            onClick={openOptionsPage}
            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg transition-all"
            title="Biblioteca completa"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Tabs selector */}
      <nav className="flex bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-2">
        <button
          onClick={() => setActiveTab('scan')}
          className={`flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-all ${
            activeTab === 'scan'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Escanear Página
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-all ${
            activeTab === 'history'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Recientes
        </button>
      </nav>

      {/* Main Container */}
      <main className="flex-1 p-4 overflow-y-auto max-h-[500px]">
        {activeTab === 'scan' ? (
          loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <div className="relative w-10 h-10">
                <div className="absolute inset-0 rounded-full border-4 border-indigo-200 dark:border-indigo-900/50"></div>
                <div className="absolute inset-0 rounded-full border-4 border-t-indigo-600 dark:border-t-indigo-400 animate-spin"></div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 animate-pulse">
                Analizando estructura y metadatos de la página...
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              
              {/* Warnings and errors warnings */}
              {error && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-xl flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-[11px] text-amber-700 dark:text-amber-300">
                    {error}
                  </div>
                </div>
              )}

              {/* Source Details Form */}
              <section className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800/80">
                  <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <PenSquare className="w-3.5 h-3.5" />
                    Metadatos Detectados
                  </h2>
                  <button 
                    onClick={initScraper}
                    className="text-[10px] text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 font-semibold flex items-center gap-1 hover:underline transition-all"
                  >
                    <RotateCcw className="w-3 h-3" /> Re-escanear
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  {/* Source Type Dropdown */}
                  <div className="col-span-1">
                    <label className="block text-[10px] font-semibold text-slate-400 dark:text-slate-500 mb-1">
                      Tipo de Fuente
                    </label>
                    <select
                      value={metadata.sourceType}
                      onChange={(e) => handleFieldChange('sourceType', e.target.value as SourceType)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                    >
                      <option value="website">Página Web</option>
                      <option value="blog">Art. de Blog</option>
                      <option value="newspaper">Periódico / Noticia</option>
                      <option value="scientific">Revista Científica</option>
                      <option value="institutional">Doc. Institucional</option>
                      <option value="pdf">Documento PDF</option>
                    </select>
                  </div>

                  {/* Language Selector */}
                  <div className="col-span-1">
                    <label className="block text-[10px] font-semibold text-slate-400 dark:text-slate-500 mb-1">
                      Idioma
                    </label>
                    <select
                      value={metadata.language}
                      onChange={(e) => handleFieldChange('language', e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                    >
                      <option value="es">Español (s.f.)</option>
                      <option value="en">Inglés (n.d.)</option>
                    </select>
                  </div>

                  {/* Title Input */}
                  <div className="col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-400 dark:text-slate-500 mb-1">
                      Título
                    </label>
                    <input
                      type="text"
                      value={metadata.title}
                      onChange={(e) => handleFieldChange('title', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Author Input */}
                  <div className="col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-400 dark:text-slate-500 mb-1 flex items-center justify-between">
                      <span>Autor / Institución</span>
                      <span className="text-[9px] text-slate-400 font-normal italic">Separar con coma para múltiples autores</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Organización Mundial de la Salud o Pérez, Juan"
                      value={metadata.author}
                      onChange={(e) => handleFieldChange('author', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Date Input */}
                  <div className="col-span-1">
                    <label className="block text-[10px] font-semibold text-slate-400 dark:text-slate-500 mb-1">
                      Fecha Publicación
                    </label>
                    <input
                      type="text"
                      placeholder="AAAA-MM-DD o AAAA"
                      value={metadata.publishDate}
                      onChange={(e) => handleFieldChange('publishDate', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Site Name Input */}
                  <div className="col-span-1">
                    <label className="block text-[10px] font-semibold text-slate-400 dark:text-slate-500 mb-1">
                      Nombre del Sitio / Editorial
                    </label>
                    <input
                      type="text"
                      value={metadata.siteName}
                      onChange={(e) => handleFieldChange('siteName', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </section>

              {/* Generated References Results */}
              {currentReference && (
                <div className="space-y-3">
                  
                  {/* Reference APA Box */}
                  <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800 shadow-sm relative group">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Referencia APA 7ª Edición</span>
                      <button
                        onClick={() => handleCopy(currentReference.apaReference, 'reference')}
                        className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-md transition-all flex items-center gap-1 text-[10px]"
                        title="Copiar referencia"
                      >
                        {copiedField === 'reference' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" />
                            <span className="text-emerald-500 font-semibold">Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="text-xs font-sans leading-relaxed text-slate-800 dark:text-slate-100 pr-8 pl-1 select-all break-words">
                      {renderItalicsText(currentReference.apaReference)}
                    </div>
                  </div>

                  {/* Citations Box (2 columns) */}
                  <div className="grid grid-cols-2 gap-3">
                    {/* Narrative */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 shadow-sm relative">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Narrativa</span>
                        <button
                          onClick={() => handleCopy(currentReference.narrativeCitation, 'narrative')}
                          className="p-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 rounded transition-all"
                          title="Copiar cita narrativa"
                        >
                          {copiedField === 'narrative' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                      <div className="text-[11px] font-medium text-slate-800 dark:text-slate-200 select-all truncate pr-3" title={currentReference.narrativeCitation}>
                        {currentReference.narrativeCitation}
                      </div>
                    </div>

                    {/* Parenthetical */}
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 shadow-sm relative">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Parentética</span>
                        <button
                          onClick={() => handleCopy(currentReference.parentheticalCitation, 'parenthetical')}
                          className="p-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 rounded transition-all"
                          title="Copiar cita parentética"
                        >
                          {copiedField === 'parenthetical' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                      <div className="text-[11px] font-medium text-slate-800 dark:text-slate-200 select-all truncate pr-3" title={currentReference.parentheticalCitation}>
                        {currentReference.parentheticalCitation}
                      </div>
                    </div>
                  </div>

                  {/* Actions buttons */}
                  <div className="pt-1 flex gap-2">
                    <button
                      onClick={handleSave}
                      className={`flex-1 py-2 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm ${
                        isSaved 
                          ? 'bg-emerald-500 hover:bg-emerald-600 text-white' 
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-indigo-500 dark:hover:bg-indigo-600'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <Check className="w-4 h-4 animate-scale" />
                          ¡Guardado con éxito!
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-4 h-4" />
                          Guardar en Biblioteca
                        </>
                      )}
                    </button>
                    
                    <button
                      onClick={openOptionsPage}
                      className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-xs transition-all flex items-center gap-1 shadow-sm"
                    >
                      Ver Biblioteca
                    </button>
                  </div>

                </div>
              )}
            </div>
          )
        ) : (
          /* History / Saved List Tab */
          <div className="space-y-3">
            <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-1">
              Últimas referencias generadas
            </h2>
            
            {recentRefs.length === 0 ? (
              <div className="py-12 px-4 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                <Bookmark className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-700" />
                <p className="text-xs text-slate-500 dark:text-slate-400">No hay referencias guardadas aún.</p>
                <button
                  onClick={() => setActiveTab('scan')}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 inline-block hover:underline"
                >
                  Escanear mi primera página
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentRefs.map((ref) => (
                  <div 
                    key={ref.id}
                    className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm transition-all text-xs space-y-2 group"
                  >
                    <div className="flex justify-between items-start gap-1">
                      <div className="font-semibold text-slate-800 dark:text-slate-200 line-clamp-1 pr-6 flex-1">
                        {ref.metadata.title}
                      </div>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 uppercase tracking-wider font-semibold">
                        {ref.metadata.sourceType}
                      </span>
                    </div>

                    <p className="text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed text-[11px]">
                      {renderItalicsText(ref.apaReference)}
                    </p>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-50 dark:border-slate-800/80">
                      <span className="text-[10px] text-slate-400 font-medium">
                        {new Date(ref.createdAt).toLocaleDateString()}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleCopy(ref.apaReference, ref.id)}
                          className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-0.5"
                        >
                          {copiedField === ref.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500" />
                              <span className="text-emerald-500">Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                <button
                  onClick={openOptionsPage}
                  className="w-full py-2 border border-dashed border-slate-300 dark:border-slate-800 hover:border-indigo-500 rounded-xl text-center text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-all mt-4"
                >
                  Administrar y exportar biblioteca completa
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer info */}
      <footer className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-[10px] text-slate-400 flex items-center justify-between font-medium">
        <span>Extracción local & segura</span>
        <span>© {new Date().getFullYear()} APA Assistant</span>
      </footer>
    </div>
  );
}
