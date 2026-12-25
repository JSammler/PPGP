/** Składa aplikację do dist/app: proces główny, most i interfejs. */
import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { build as interfejs } from 'vite';

const s = (x: string): string => fileURLToPath(new URL(x, import.meta.url));
await interfejs({ configFile: s('./vite.config.ts'), mode: 'aplikacja', logLevel: 'warn' });
await build({ entryPoints: [s('./glowny/main.ts')], outfile: s('../dist/app/main.js'), bundle: true, platform: 'node', format: 'esm', target: 'node24', external: ['electron'], logLevel: 'warning', banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } });
copyFileSync(s('./glowny/preload.cjs'), s('../dist/app/preload.cjs'));
