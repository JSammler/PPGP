import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './styl.css';
import './wersja2.css';
import './raport.css';

createRoot(document.getElementById('okno')!).render(<App />);
