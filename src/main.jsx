import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import * as Tooltip from '@radix-ui/react-tooltip';
import { useStore } from './store.js';
import { T, detectLang } from './lib/i18n.js';
import App from './App.jsx';
import './styles.css';

const root = createRoot(document.getElementById('root'));
fetch('/data/catalog.json')
  .then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  })
  .then((catalog) => {
    useStore.getState().init(catalog);
    root.render(
      <StrictMode>
        <Tooltip.Provider delayDuration={150} disableHoverableContent>
          <App />
        </Tooltip.Provider>
      </StrictMode>,
    );
  })
  .catch((err) => root.render(<p className="load-error">{T[detectLang()].loadError(String(err.message ?? err))}</p>));
