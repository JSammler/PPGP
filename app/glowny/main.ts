/** Okno aplikacji. Silnik działa tutaj, a okno z interfejsem nie ma dostępu do plików ani do pełnego stanu gry. */
import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell } from 'electron';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Swiat } from '../../engine/src/index.ts';
import { wczytajTresc } from '../../engine/node/gra.ts';
import { obsluga, Sesja } from '../wspolne/sesja.ts';
import { MagazynSqlite } from './sqlite.ts';

const katalog = fileURLToPath(new URL('.', import.meta.url));
const zapisy = process.env['PPGP_ZAPISY'];
if (zapisy) app.setPath('userData', zapisy);
// Gra działa bez internetu: żadnych aktualizacji składników ani słowników pisowni
app.commandLine.appendSwitch('disable-component-update');
const pierwsza = app.requestSingleInstanceLock();
if (!pierwsza) app.quit();

// Electron zgłasza gotowość dopiero po wczytaniu tego modułu, więc czekanie na nią na najwyższym poziomie zawiesza start
if (pierwsza) app.whenReady().then(uruchom).catch((b: unknown) => { dialog.showErrorBox('PPGP nie uruchomiła się', b instanceof Error ? b.message : String(b)); app.exit(1); });

async function uruchom(): Promise<void> {
  Menu.setApplicationMenu(null);
  const magazyn = new MagazynSqlite(join(app.getPath('userData'), 'zapisy.sqlite'));
  const wywolaj = obsluga(new Sesja(new Swiat(wczytajTresc()), magazyn));
  session.defaultSession.setPermissionRequestHandler((_w, _p, odpowiedz) => odpowiedz(false));

  const okno = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1024, minHeight: 700, show: false, title: 'PPGP', backgroundColor: '#f3f1ea',
    webPreferences: { preload: join(katalog, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  ipcMain.handle('gra', (e, metoda: unknown, dane: unknown) => (e.sender === okno.webContents && typeof metoda === 'string' ? wywolaj(metoda, dane) : { ok: false, blad: 'Odmowa' }));
  // Raport do pliku: ten sam układ co w druku, z marginesami i stopką z arkusza stylów
  ipcMain.handle('pdf', async (e, nazwa: unknown) => {
    if (e.sender !== okno.webContents || typeof nazwa !== 'string') return null;
    const w = await dialog.showSaveDialog(okno, { defaultPath: join(app.getPath('documents'), `${nazwa.slice(0, 120)}.pdf`), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (w.canceled || !w.filePath) return null;
    await writeFile(w.filePath, await okno.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true }));
    return w.filePath;
  });
  okno.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
  okno.webContents.on('will-navigate', (e) => e.preventDefault());
  okno.webContents.on('before-input-event', (_e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11') okno.setFullScreen(!okno.isFullScreen());
    if (i.key === 'F12' && !app.isPackaged) okno.webContents.toggleDevTools();
  });
  okno.once('ready-to-show', () => okno.show());
  app.on('second-instance', () => { if (okno.isMinimized()) okno.restore(); okno.focus(); });
  app.on('window-all-closed', () => { magazyn.zamknij(); app.quit(); });
  await okno.loadFile(join(katalog, 'ui', 'index.html'));
}
