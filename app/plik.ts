/** Wersja próbna w jednym pliku HTML, do otwarcia dwuklikiem: dist/PPGP-proba.html. Zapisy trzyma przeglądarka. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const s = (x: string): string => fileURLToPath(new URL(x, import.meta.url));
await build({ configFile: s('./vite.config.ts'), logLevel: 'warn', build: { outDir: s('../dist/plik'), rollupOptions: { output: { codeSplitting: false } } } });
const pliki = readdirSync(s('../dist/plik/assets'));
const jeden = (koniec: string): string => {
  const x = pliki.filter((p) => p.endsWith(koniec));
  if (x.length !== 1) throw new Error(`Oczekiwano jednego pliku ${koniec}, jest ${x.length}`);
  return readFileSync(s(`../dist/plik/assets/${x[0]}`), 'utf8');
};
// Funkcje w replace, bo w kodzie zdarzają się znaki $&
const html = readFileSync(s('../dist/plik/index.html'), 'utf8')
  .replace(/<script[^>]*src=[^>]*><\/script>/, '').replace(/<link[^>]*stylesheet[^>]*>/, () => `<style>${jeden('.css')}</style>`)
  .replace('</body>', () => `<script type="module">${jeden('.js').replaceAll('</script', '<\\/script')}</script></body>`);
writeFileSync(s('../dist/PPGP-proba.html'), html);
