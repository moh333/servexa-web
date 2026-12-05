import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@servexa/shared/src/styles/tokens.css';
import '@servexa/shared/src/styles/base.css';
import { captureTenantFromUrl, configureClient, configurePush } from '@servexa/shared';
import { appServiceWorker } from '../modules/notifications/lib/serviceWorker';
import { App } from './App';

configureClient({
  baseURL: import.meta.env.VITE_API_URL as string,
});

captureTenantFromUrl();

configurePush({ app: 'app', serviceWorker: appServiceWorker });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
