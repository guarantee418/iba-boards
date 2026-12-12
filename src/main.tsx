import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import { installCheckBursts, installSliders } from './motion';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Micro-interactions: tab highlights slide, and checking a task off gives a small burst.
installSliders('.tabs, .m-tabs', '.on, .active');
installCheckBursts('.m-check', { colors: ['#00c875', '#fdab3d', '#579bfc', '#a25ddc'] });
