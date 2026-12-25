import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initThemeMode } from './lib/theme';

initThemeMode();

createRoot(document.getElementById('root')!).render(<App />);
