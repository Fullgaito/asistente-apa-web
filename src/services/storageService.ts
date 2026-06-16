import type { Reference } from '../types';

import { logger } from '../utils/logger';

const KEY_REFERENCES = 'apa_assistant_references';
const KEY_HISTORY = 'apa_assistant_history';

// Check if chrome.storage.local is available
const isExtension = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

// Helper: Get item from storage
async function getStorageItem<T>(key: string, defaultValue: T): Promise<T> {
  if (isExtension) {
    return new Promise((resolve) => {
      chrome.storage.local.get([key], (result: { [key: string]: any }) => {
        if (result && result[key] !== undefined) {
          resolve(result[key] as T);
        } else {
          resolve(defaultValue);
        }
      });
    });

  } else {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    } catch (e) {
      logger.error('localStorage read error', e);
      return defaultValue;
    }
  }
}

// Helper: Set item in storage
async function setStorageItem<T>(key: string, value: T): Promise<void> {
  if (isExtension) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => {
        resolve();
      });
    });
  } else {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      logger.error('localStorage write error', e);
    }
  }
}

export const storageService = {
  // --- LIBRARY / SAVED REFERENCES ---
  
  async getReferences(): Promise<Reference[]> {
    return getStorageItem<Reference[]>(KEY_REFERENCES, []);
  },

  async saveReference(ref: Reference): Promise<void> {
    const refs = await this.getReferences();
    // Check if it already exists by URL or ID
    const existsIdx = refs.findIndex(r => r.id === ref.id || r.metadata.url === ref.metadata.url);
    
    if (existsIdx >= 0) {
      // Update existing
      refs[existsIdx] = { ...refs[existsIdx], ...ref, createdAt: new Date().toISOString() };
    } else {
      // Add new to start
      refs.unshift(ref);
    }
    
    await setStorageItem(KEY_REFERENCES, refs);
    logger.info('Saved reference', ref);
  },

  async updateReference(ref: Reference): Promise<void> {
    const refs = await this.getReferences();
    const idx = refs.findIndex(r => r.id === ref.id);
    if (idx >= 0) {
      refs[idx] = ref;
      await setStorageItem(KEY_REFERENCES, refs);
      logger.info('Updated reference', ref);
    }
  },

  async deleteReference(id: string): Promise<void> {
    const refs = await this.getReferences();
    const filtered = refs.filter(r => r.id !== id);
    await setStorageItem(KEY_REFERENCES, filtered);
    logger.info('Deleted reference with ID:', id);
  },

  async toggleFavorite(id: string): Promise<Reference | null> {
    const refs = await this.getReferences();
    const idx = refs.findIndex(r => r.id === id);
    if (idx >= 0) {
      refs[idx].isFavorite = !refs[idx].isFavorite;
      await setStorageItem(KEY_REFERENCES, refs);
      return refs[idx];
    }
    return null;
  },

  // --- HISTORY ---

  async getHistory(): Promise<Reference[]> {
    return getStorageItem<Reference[]>(KEY_HISTORY, []);
  },

  async addToHistory(ref: Reference): Promise<void> {
    const history = await this.getHistory();
    // Remove if already in history to move it to the top
    const filtered = history.filter(r => r.metadata.url !== ref.metadata.url);
    filtered.unshift(ref);
    
    // Cap history at 50 items
    if (filtered.length > 50) {
      filtered.pop();
    }
    
    await setStorageItem(KEY_HISTORY, filtered);
  },

  async clearHistory(): Promise<void> {
    await setStorageItem(KEY_HISTORY, []);
    logger.info('History cleared');
  }
};
