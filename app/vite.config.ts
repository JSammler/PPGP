import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { surowaTresc } from '../engine/node/gra.ts';

const sciezka = (x: string): string => fileURLToPath(new URL(x, import.meta.url));
/** Treść i mapa trafiają do paczki jako dane, bez kopiowania plików. */
const dane: Plugin = {
  name: 'dane-gry',
  resolveId: (id) => (id.startsWith('virtual:') ? `\0${id}` : undefined),
  load(id) {
    if (id === '\0virtual:tresc') return `export default JSON.parse(${JSON.stringify(JSON.stringify(surowaTresc()))})`;
    if (id === '\0virtual:mapa') return `export default JSON.parse(${JSON.stringify(readFileSync(sciezka('../data/processed/jednostki/powiaty.topojson'), 'utf8'))})`;
    return undefined;
  },
};
/** Tryb „aplikacja” nie zawiera silnika w oknie; tryb domyślny działa sam w przeglądarce. */
export default defineConfig(({ mode }) => ({
  root: sciezka('./ui'), base: './', plugins: [react(), dane], define: { __PRZEGLADARKA__: JSON.stringify(mode !== 'aplikacja') },
  build: { outDir: sciezka(mode === 'aplikacja' ? '../dist/app/ui' : '../dist/web'), emptyOutDir: true, chunkSizeWarningLimit: 2000 },
}));
