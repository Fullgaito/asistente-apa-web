import { logger } from '../utils/logger';

// When the extension is installed or updated
chrome.runtime.onInstalled.addListener(() => {
  logger.info('APA Assistant extension installed successfully.');
});

// Listener to check if current tab is a PDF URL
chrome.runtime.onMessage.addListener((
  request: { action: string }, 
  _sender: chrome.runtime.MessageSender, 
  sendResponse: (response?: any) => void
) => {
  if (request.action === 'checkPdfTab') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs[0];
      if (!activeTab || !activeTab.url) {
        sendResponse({ isPdf: false });
        return;
      }
      
      const url = activeTab.url;
      const isPdf = url.toLowerCase().endsWith('.pdf') || 
                    url.toLowerCase().includes('.pdf?') ||
                    activeTab.title?.toLowerCase().endsWith('.pdf');
      
      sendResponse({ 
        isPdf, 
        url, 
        title: activeTab.title || 'Documento PDF'
      });
    });
    return true; // Keep connection open
  }
});

