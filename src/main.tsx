import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router';
import './styles/tokens.css';
import './styles/ui.css';
import App from './App';
import { createQueryClient } from './lib/queries';
import { ToastProvider } from './app/ToastContext';
import { PrivacyProvider } from './app/PrivacyContext';
import ErrorBoundary from './app/ErrorBoundary';
import { ThemeProvider } from './app/ThemeContext';
import { registerServiceWorker } from './lib/pwa';

registerServiceWorker();
const queryClient = createQueryClient();
const root = document.getElementById('root');
if (!root) throw new Error('Elemen #root tidak ditemukan');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ThemeProvider>
            <ToastProvider>
              <PrivacyProvider>
                <App />
              </PrivacyProvider>
            </ToastProvider>
          </ThemeProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
