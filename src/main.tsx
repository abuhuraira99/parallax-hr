import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/big-shoulders-display';
import '@fontsource/kalam/400.css';
import '@fontsource/kalam/700.css';
import './styles/base.css';
import './styles/ui.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
