import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/base.css';
import './styles/shell.css';
import './styles/overlays.css';
import './styles/views-grid.css';
import './styles/views-home.css';
import './styles/views-rig.css';
import './styles/views-defense.css';
import './styles/responsive.css';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
