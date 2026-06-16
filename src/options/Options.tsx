import React, { useEffect, useState } from 'react';
import { 
  BookOpen, 
  Search, 
  Trash2, 
  Download, 
  Star, 
  Edit2, 
  Plus, 
  Copy, 
  Check, 
  FileText, 
  Globe, 
  Newspaper, 
  BookMarked,
  Filter,
  ArrowUpDown,
  Moon,
  Sun,
  X,
  ExternalLink
} from 'lucide-react';
import type { Reference, SourceType, SearchFilters } from '../types';
import { storageService } from '../services/storageService';
import { exportService } from '../services/exportService';
import { generateReference } from '../services/apaGenerator';
import { normalizeMetadata } from '../services/metadataExtractor';
import { logger } from '../utils/logger';


export default function Options() {
  const [references, setReferences] = useState<Reference[]>([]);
  const [filteredRefs, setFilteredRefs] = useState<Reference[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [darkMode, setDarkMode] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Filter & Search states
  const [filters, setFilters] = useState<SearchFilters>({
    query: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    sourceType: 'all',
    favoritesOnly: false
  });

  // Modal states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingRef, setEditingRef] = useState<Reference | null>(null);
  
  // Form state (for both edit and manually add)
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    publishDate: '',
    siteName: '',
    publisher: '',
    language: 'es',
    url: '',
    sourceType: 'website' as SourceType
  });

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

  // Load saved references
  useEffect(() => {
    loadReferences();
  }, []);

  // Filter and sort references when list or filters change
  useEffect(() => {
    let result = [...references];

    // Search query
    if (filters.query.trim()) {
      const q = filters.query.toLowerCase().trim();
      result = result.filter(ref => 
        ref.metadata.title.toLowerCase().includes(q) ||
        ref.metadata.author.toLowerCase().includes(q) ||
        ref.metadata.url.toLowerCase().includes(q) ||
        ref.metadata.siteName.toLowerCase().includes(q)
      );
    }

    // Source Type filter
    if (filters.sourceType !== 'all') {
      result = result.filter(ref => ref.metadata.sourceType === filters.sourceType);
    }

    // Favorites filter
    if (filters.favoritesOnly) {
      result = result.filter(ref => ref.isFavorite);
    }

    // Sorting
    result.sort((a, b) => {
      let comparison = 0;
      if (filters.sortBy === 'createdAt') {
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (filters.sortBy === 'author') {
        comparison = a.metadata.author.localeCompare(b.metadata.author);
      } else if (filters.sortBy === 'title') {
        comparison = a.metadata.title.localeCompare(b.metadata.title);
      }

      return filters.sortOrder === 'desc' ? -comparison : comparison;
    });

    setFilteredRefs(result);
  }, [references, filters]);

  const loadReferences = async () => {
    try {
      const saved = await storageService.getReferences();
      setReferences(saved);
    } catch (e) {
      logger.error('Failed to load references', e);
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleCopyText = (text: string, id: string, name: string) => {
    const plain = text.replace(/\*/g, '');
    navigator.clipboard.writeText(plain)
      .then(() => {
        setCopiedId(`${id}-${name}`);
        showToast(`Cita ${name} copiada al portapapeles.`);
        setTimeout(() => setCopiedId(null), 1500);
      })
      .catch(err => logger.error('Copy failed', err));
  };

  const handleToggleFavorite = async (id: string) => {
    try {
      const updated = await storageService.toggleFavorite(id);
      if (updated) {
        setReferences(prev => prev.map(r => r.id === id ? { ...r, isFavorite: updated.isFavorite } : r));
        showToast(updated.isFavorite ? 'Añadido a favoritos' : 'Eliminado de favoritos');
      }
    } catch (e) {
      logger.error('Error toggling favorite', e);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('¿Estás seguro de que quieres eliminar esta referencia?')) return;
    try {
      await storageService.deleteReference(id);
      setReferences(prev => prev.filter(r => r.id !== id));
      setSelectedIds(prev => prev.filter(selectedId => selectedId !== id));
      showToast('Referencia eliminada.');
    } catch (e) {
      logger.error('Error deleting reference', e);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`¿Estás seguro de que quieres eliminar las ${selectedIds.length} referencias seleccionadas?`)) return;
    
    try {
      for (const id of selectedIds) {
        await storageService.deleteReference(id);
      }
      setReferences(prev => prev.filter(r => !selectedIds.includes(r.id)));
      setSelectedIds([]);
      showToast('Referencias seleccionadas eliminadas.');
    } catch (e) {
      logger.error('Error in bulk delete', e);
    }
  };

  // Trigger editing a reference
  const openEditModal = (ref: Reference) => {
    setEditingRef(ref);
    setFormData({
      title: ref.metadata.title,
      author: ref.metadata.author,
      publishDate: ref.metadata.publishDate,
      siteName: ref.metadata.siteName,
      publisher: ref.metadata.publisher,
      language: ref.metadata.language,
      url: ref.metadata.url,
      sourceType: ref.metadata.sourceType
    });
    setIsEditModalOpen(true);
  };

  // Submit edit form
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRef) return;

    const authorsList = formData.author
      .split(/,|\band\b|\by\b/gi)
      .map(a => a.trim())
      .filter(Boolean);

    const updatedMetadata = normalizeMetadata({
      ...formData,
      authors: authorsList,
      accessedDate: editingRef.metadata.accessedDate
    });

    const regenerated = generateReference(updatedMetadata);
    const updatedRef: Reference = {
      ...editingRef,
      metadata: updatedMetadata,
      apaReference: regenerated.apaReference,
      narrativeCitation: regenerated.narrativeCitation,
      parentheticalCitation: regenerated.parentheticalCitation,
      isFavorite: editingRef.isFavorite
    };

    try {
      await storageService.saveReference(updatedRef);
      setReferences(prev => prev.map(r => r.id === editingRef.id ? updatedRef : r));
      setIsEditModalOpen(false);
      setEditingRef(null);
      showToast('Referencia modificada con éxito.');
    } catch (e) {
      logger.error('Edit submit failed', e);
    }
  };

  // Trigger manual creation
  const openAddModal = () => {
    setFormData({
      title: '',
      author: '',
      publishDate: '',
      siteName: '',
      publisher: '',
      language: 'es',
      url: '',
      sourceType: 'website'
    });
    setIsAddModalOpen(true);
  };

  // Submit add form
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const authorsList = formData.author
      .split(/,|\band\b|\by\b/gi)
      .map(a => a.trim())
      .filter(Boolean);

    const newMetadata = normalizeMetadata({
      ...formData,
      authors: authorsList,
      accessedDate: new Date().toISOString().split('T')[0]
    });

    const newRef = generateReference(newMetadata);

    try {
      await storageService.saveReference(newRef);
      await storageService.addToHistory(newRef);
      setReferences(prev => [newRef, ...prev]);
      setIsAddModalOpen(false);
      showToast('Referencia creada y guardada.');
    } catch (e) {
      logger.error('Manual add failed', e);
    }
  };

  // Select logic
  const handleSelectToggle = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredRefs.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRefs.map(r => r.id));
    }
  };

  // Export functions helper to trigger browser download
  const downloadFile = (content: string, filename: string, contentType: string) => {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExport = (format: 'txt' | 'csv' | 'json' | 'bib') => {
    const exportTargets = selectedIds.length > 0 
      ? references.filter(r => selectedIds.includes(r.id))
      : filteredRefs;

    if (exportTargets.length === 0) {
      showToast('No hay referencias para exportar.');
      return;
    }

    let fileContent = '';
    let filename = `referencias_apa_${new Date().toISOString().split('T')[0]}`;
    let contentType = 'text/plain;charset=utf-8;';

    switch (format) {
      case 'txt':
        fileContent = exportService.toTXT(exportTargets);
        filename += '.txt';
        break;
      case 'csv':
        fileContent = exportService.toCSV(exportTargets);
        filename += '.csv';
        contentType = 'text/csv;charset=utf-8;';
        break;
      case 'json':
        fileContent = exportService.toJSON(exportTargets);
        filename += '.json';
        contentType = 'application/json;charset=utf-8;';
        break;
      case 'bib':
        fileContent = exportService.toBibTeX(exportTargets);
        filename += '.bib';
        break;
    }

    downloadFile(fileContent, filename, contentType);
    showToast(`Exportadas ${exportTargets.length} referencias en formato ${format.toUpperCase()}.`);
  };

  const getSourceIcon = (type: SourceType) => {
    switch (type) {
      case 'pdf': return <FileText className="w-4 h-4 text-rose-500" />;
      case 'scientific': return <BookMarked className="w-4 h-4 text-emerald-500" />;
      case 'newspaper': return <Newspaper className="w-4 h-4 text-amber-500" />;
      case 'blog': return <BookOpen className="w-4 h-4 text-violet-500" />;
      default: return <Globe className="w-4 h-4 text-sky-500" />;
    }
  };

  const getSourceLabel = (type: SourceType) => {
    switch (type) {
      case 'pdf': return 'PDF';
      case 'scientific': return 'Revista Científica';
      case 'newspaper': return 'Periódico / Noticia';
      case 'blog': return 'Blog';
      case 'institutional': return 'Doc. Institucional';
      default: return 'Página Web';
    }
  };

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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans antialiased text-slate-800 dark:text-slate-100 pb-12 transition-colors duration-200">
      
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold text-xs rounded-xl shadow-xl border border-slate-800 dark:border-slate-100 flex items-center gap-2 animate-bounce">
          <Check className="w-4 h-4 text-emerald-500" />
          {toastMsg}
        </div>
      )}

      {/* Hero Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800/80 sticky top-0 z-40 shadow-sm transition-colors duration-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-xl text-white shadow-md">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-indigo-600 to-violet-500 dark:from-indigo-400 dark:to-violet-400 bg-clip-text text-transparent flex items-center gap-2">
                APA Assistant <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Biblioteca</span>
              </h1>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">Gestor de referencias bibliográficas en formato APA 7ª Edición</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-xl border border-slate-200 dark:border-slate-800 transition-all shadow-sm"
              title="Cambiar tema"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
            </button>
            
            <button
              onClick={openAddModal}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-md flex items-center gap-1.5 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Añadir Cita Manual
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="max-w-6xl mx-auto px-6 mt-8 grid grid-cols-12 gap-8">
        
        {/* Sidebar Filters */}
        <section className="col-span-12 md:col-span-3 space-y-6">
          
          {/* Searching */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 p-4 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" /> Búsqueda
            </h3>
            <div className="relative">
              <input
                type="text"
                placeholder="Buscar por título, autor, sitio..."
                value={filters.query}
                onChange={(e) => setFilters(prev => ({ ...prev, query: e.target.value }))}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 dark:bg-slate-950 dark:border-slate-800 transition-all"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          {/* Filtering */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 p-4 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5" /> Filtrar por
            </h3>
            
            {/* Source type */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400">Tipo de Fuente</label>
              <select
                value={filters.sourceType}
                onChange={(e) => setFilters(prev => ({ ...prev, sourceType: e.target.value as SourceType | 'all' }))}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-800 rounded-lg focus:outline-none font-medium"
              >
                <option value="all">Todas las fuentes</option>
                <option value="website">Página Web</option>
                <option value="blog">Art. de Blog</option>
                <option value="newspaper">Periódico / Noticia</option>
                <option value="scientific">Revista Científica</option>
                <option value="institutional">Doc. Institucional</option>
                <option value="pdf">Documento PDF</option>
              </select>
            </div>

            {/* Favorite toggle */}
            <label className="flex items-center gap-2 py-1 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.favoritesOnly}
                onChange={(e) => setFilters(prev => ({ ...prev, favoritesOnly: e.target.checked }))}
                className="rounded border-slate-300 dark:border-slate-800 text-indigo-600 focus:ring-indigo-500/20"
              />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> Ver favoritos únicamente
              </span>
            </label>
          </div>

          {/* Sorting */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 p-4 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5" /> Ordenar
            </h3>
            
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="col-span-2">
                <select
                  value={filters.sortBy}
                  onChange={(e) => setFilters(prev => ({ ...prev, sortBy: e.target.value as any }))}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-800 rounded-lg focus:outline-none font-medium"
                >
                  <option value="createdAt">Fecha Guardado</option>
                  <option value="author">Autor</option>
                  <option value="title">Título</option>
                </select>
              </div>
              <button
                onClick={() => setFilters(prev => ({ ...prev, sortOrder: 'asc' }))}
                className={`py-1 rounded font-semibold transition-all ${
                  filters.sortOrder === 'asc' 
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-100 dark:border-indigo-900' 
                    : 'bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                Ascendente
              </button>
              <button
                onClick={() => setFilters(prev => ({ ...prev, sortOrder: 'desc' }))}
                className={`py-1 rounded font-semibold transition-all ${
                  filters.sortOrder === 'desc' 
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-100 dark:border-indigo-900' 
                    : 'bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                Descendente
              </button>
            </div>
          </div>
        </section>

        {/* References list & Actions */}
        <section className="col-span-12 md:col-span-9 space-y-6">
          
          {/* Top Actions Panel */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
            
            <div className="flex items-center gap-3">
              {/* Select All */}
              <button
                onClick={handleSelectAll}
                className="px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-slate-600 dark:text-slate-300 transition-all"
              >
                {selectedIds.length === filteredRefs.length && filteredRefs.length > 0 
                  ? 'Deseleccionar todos' 
                  : `Seleccionar todos (${filteredRefs.length})`}
              </button>

              {/* Bulk delete action */}
              {selectedIds.length > 0 && (
                <button
                  onClick={handleBulkDelete}
                  className="px-3 py-1.5 text-xs bg-rose-50 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/20 dark:border-rose-900 text-rose-600 dark:text-rose-400 rounded-xl font-semibold transition-all flex items-center gap-1 active:scale-95"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar ({selectedIds.length})
                </button>
              )}
            </div>

            {/* Export action list */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                {selectedIds.length > 0 ? `Exportar ${selectedIds.length} seleccionadas:` : 'Exportar todo:'}
              </span>
              
              <div className="inline-flex rounded-xl shadow-sm">
                <button
                  onClick={() => handleExport('txt')}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300 rounded-l-xl transition-all border-r-0 flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> TXT
                </button>
                <button
                  onClick={() => handleExport('csv')}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300 transition-all border-r-0 flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> CSV
                </button>
                <button
                  onClick={() => handleExport('json')}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300 transition-all border-r-0 flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> JSON
                </button>
                <button
                  onClick={() => handleExport('bib')}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300 rounded-r-xl transition-all flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> BibTeX
                </button>
              </div>
            </div>

          </div>

          {/* References Grid */}
          {filteredRefs.length === 0 ? (
            <div className="py-24 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-4 transition-all">
              <BookOpen className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700" />
              <div className="space-y-1">
                <p className="font-semibold text-slate-600 dark:text-slate-400">No se encontraron referencias.</p>
                <p className="text-xs text-slate-400">Intenta cambiar los filtros o introduce una nueva referencia manual.</p>
              </div>
              <button
                onClick={openAddModal}
                className="px-4 py-2 border border-slate-200 dark:border-slate-850 hover:border-indigo-500 rounded-xl text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-all"
              >
                Crear Referencia Manual
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRefs.map(ref => {
                const isSelected = selectedIds.includes(ref.id);
                return (
                  <div 
                    key={ref.id}
                    className={`bg-white dark:bg-slate-900 border rounded-2xl shadow-sm p-5 transition-all flex items-start gap-4 hover:shadow-md ${
                      isSelected 
                        ? 'border-indigo-500 ring-2 ring-indigo-500/10' 
                        : 'border-slate-200 dark:border-slate-850'
                    }`}
                  >
                    
                    {/* Checkbox select */}
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleSelectToggle(ref.id)}
                      className="rounded border-slate-300 dark:border-slate-800 text-indigo-600 focus:ring-indigo-500/20 mt-1 cursor-pointer"
                    />

                    {/* Content Area */}
                    <div className="flex-1 min-w-0 space-y-4">
                      
                      {/* Top Meta info */}
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                          <span className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850">
                            {getSourceIcon(ref.metadata.sourceType)}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                            {getSourceLabel(ref.metadata.sourceType)}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold flex items-center gap-1">
                            • Accedido el {new Date(ref.metadata.accessedDate).toLocaleDateString()}
                          </span>
                        </div>

                        {/* Favorite star */}
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleToggleFavorite(ref.id)}
                            className="p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-amber-500 transition-all"
                            title="Marcar como favorito"
                          >
                            <Star className={`w-4 h-4 ${ref.isFavorite ? 'text-amber-500 fill-amber-500' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {/* Title & Ref info */}
                      <div className="space-y-1.5">
                        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 hover:underline">
                          <a href={ref.metadata.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                            {ref.metadata.title}
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 inline" />
                          </a>
                        </h2>
                        
                        {/* Rendered APA Reference block */}
                        <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 rounded-xl text-xs leading-relaxed text-slate-700 dark:text-slate-200 select-all font-sans break-words pr-8 relative group">
                          {renderItalicsText(ref.apaReference)}
                          
                          <button
                            onClick={() => handleCopyText(ref.apaReference, ref.id, 'referencia')}
                            className="p-1 bg-white hover:bg-slate-100 border border-slate-200 dark:bg-slate-900 dark:border-slate-800 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg absolute right-2.5 top-2.5 transition-all opacity-0 group-hover:opacity-100 shadow-sm"
                            title="Copiar referencia completa"
                          >
                            {copiedId === `${ref.id}-referencia` ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      {/* Citation narrative & parenthetical columns */}
                      <div className="grid grid-cols-2 gap-4">
                        
                        {/* Narrative Box */}
                        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 p-2.5 rounded-xl text-xs space-y-1 relative group">
                          <div className="flex justify-between items-center text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                            <span>Cita Narrativa</span>
                            <button
                              onClick={() => handleCopyText(ref.narrativeCitation, ref.id, 'narrativa')}
                              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-all opacity-0 group-hover:opacity-100"
                              title="Copiar cita narrativa"
                            >
                              {copiedId === `${ref.id}-narrativa` ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </div>
                          <div className="font-semibold text-slate-700 dark:text-slate-200 select-all truncate pr-4">
                            {ref.narrativeCitation}
                          </div>
                        </div>

                        {/* Parenthetical Box */}
                        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-850 p-2.5 rounded-xl text-xs space-y-1 relative group">
                          <div className="flex justify-between items-center text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                            <span>Cita Parentética</span>
                            <button
                              onClick={() => handleCopyText(ref.parentheticalCitation, ref.id, 'parentetica')}
                              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-all opacity-0 group-hover:opacity-100"
                              title="Copiar cita parentética"
                            >
                              {copiedId === `${ref.id}-parentetica` ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </div>
                          <div className="font-semibold text-slate-700 dark:text-slate-200 select-all truncate pr-4">
                            {ref.parentheticalCitation}
                          </div>
                        </div>

                      </div>

                      {/* Bottom action buttons */}
                      <div className="flex justify-between items-center pt-2 border-t border-slate-50 dark:border-slate-850">
                        <span className="text-[10px] text-slate-400">
                          ID: {ref.id.substring(0, 8)}...
                        </span>
                        
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openEditModal(ref)}
                            className="p-1.5 hover:bg-slate-50 dark:hover:bg-slate-850 text-indigo-600 dark:text-indigo-400 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all"
                            title="Editar metadatos"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Editar
                          </button>
                          <button
                            onClick={() => handleDelete(ref.id)}
                            className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-rose-400 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Eliminar
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </section>
      </main>

      {/* Edit Reference Modal Dialog */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl p-6 space-y-6 overflow-y-auto max-h-[90vh]">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-indigo-600" />
                Editar Referencia
              </h2>
              <button 
                onClick={() => { setIsEditModalOpen(false); setEditingRef(null); }}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-850 rounded-xl transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 text-xs font-medium text-slate-600 dark:text-slate-300">
              <div className="grid grid-cols-2 gap-4">
                
                {/* Source Type */}
                <div className="col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Tipo de fuente</label>
                  <select
                    value={formData.sourceType}
                    onChange={(e) => setFormData(prev => ({ ...prev, sourceType: e.target.value as SourceType }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  >
                    <option value="website">Página Web</option>
                    <option value="blog">Art. de Blog</option>
                    <option value="newspaper">Periódico / Noticia</option>
                    <option value="scientific">Revista Científica</option>
                    <option value="institutional">Doc. Institucional</option>
                    <option value="pdf">Documento PDF</option>
                  </select>
                </div>

                {/* Language */}
                <div className="col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Idioma de cita</label>
                  <select
                    value={formData.language}
                    onChange={(e) => setFormData(prev => ({ ...prev, language: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  >
                    <option value="es">Español (s.f.)</option>
                    <option value="en">Inglés (n.d.)</option>
                  </select>
                </div>

                {/* Title */}
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Título</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                {/* Author */}
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 flex items-center justify-between">
                    <span>Autor / Institución</span>
                    <span className="text-[9px] font-normal italic lowercase text-slate-400">Múltiples autores separados por coma</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Pérez, J. o Ministerio de Salud"
                    value={formData.author}
                    onChange={(e) => setFormData(prev => ({ ...prev, author: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                {/* Publish Date */}
                <div className="col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Fecha Publicación</label>
                  <input
                    type="text"
                    placeholder="AAAA-MM-DD o AAAA"
                    value={formData.publishDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, publishDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                {/* Site Name */}
                <div className="col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Sitio Web / Editorial</label>
                  <input
                    type="text"
                    value={formData.siteName}
                    onChange={(e) => setFormData(prev => ({ ...prev, siteName: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                {/* URL */}
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Enlace URL</label>
                  <input
                    type="url"
                    required
                    value={formData.url}
                    onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => { setIsEditModalOpen(false); setEditingRef(null); }}
                  className="px-4 py-2 border border-slate-205 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850 rounded-xl font-semibold transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-md transition-all active:scale-95"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      {/* Add Reference Modal Dialog */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 rounded-3xl w-full max-w-lg shadow-2xl p-6 space-y-6 overflow-y-auto max-h-[90vh]">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-600" />
                Crear Cita Manual
              </h2>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-850 rounded-xl transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 text-xs font-medium text-slate-600 dark:text-slate-300">
              <div className="grid grid-cols-2 gap-4">
                
                {/* Source Type */}
                <div className="col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Tipo de fuente</label>
                  <select
                    value={formData.sourceType}
                    onChange={(e) => setFormData(prev => ({ ...prev, sourceType: e.target.value as SourceType }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  >
                    <option value="website">Página Web</option>
                    <option value="blog">Art. de Blog</option>
                    <option value="newspaper">Periódico / Noticia</option>
                    <option value="scientific">Revista Científica</option>
                    <option value="institutional">Doc. Institucional</option>
                    <option value="pdf">Documento PDF</option>
                  </select>
                </div>

                {/* Language */}
                <div className="col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Idioma de cita</label>
                  <select
                    value={formData.language}
                    onChange={(e) => setFormData(prev => ({ ...prev, language: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  >
                    <option value="es">Español (s.f.)</option>
                    <option value="en">Inglés (n.d.)</option>
                  </select>
                </div>

                {/* Title */}
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Título</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Estructura cristalina del agua"
                    value={formData.title}
                    onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                {/* Author */}
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 flex items-center justify-between">
                    <span>Autor / Institución</span>
                    <span className="text-[9px] font-normal italic lowercase text-slate-400">Múltiples autores separados por coma</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Pérez, J., Gómez, L. o Banco Mundial"
                    value={formData.author}
                    onChange={(e) => setFormData(prev => ({ ...prev, author: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                {/* Publish Date */}
                <div className="col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Fecha Publicación</label>
                  <input
                    type="text"
                    placeholder="AAAA-MM-DD o AAAA"
                    value={formData.publishDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, publishDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                {/* Site Name */}
                <div className="col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Sitio Web / Editorial</label>
                  <input
                    type="text"
                    placeholder="Ej: National Geographic"
                    value={formData.siteName}
                    onChange={(e) => setFormData(prev => ({ ...prev, siteName: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>

                {/* URL */}
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Enlace URL</label>
                  <input
                    type="url"
                    required
                    placeholder="https://ejemplo.com/articulo"
                    value={formData.url}
                    onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  />
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-slate-205 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850 rounded-xl font-semibold transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-md transition-all active:scale-95"
                >
                  Crear Cita
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}
