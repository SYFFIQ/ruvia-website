import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './styles/main.scss';
import App from './App';
import { AppProvider } from './state/store';
import { startCatalogue } from './data/catalogue';

// Product edits saved in Ruvia Admin (same browser) replace the sample catalogue values.
startCatalogue();

// HashRouter keeps every page working when the built file is opened
// straight from disk (file://) or from any static host.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <AppProvider>
        <App />
      </AppProvider>
    </HashRouter>
  </StrictMode>,
);
