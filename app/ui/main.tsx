import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './styl.css';

createRoot(document.getElementById('okno')!).render(<App />);
