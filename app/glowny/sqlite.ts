/** Zapisy gry w jednym pliku SQLite. */
import { DatabaseSync } from 'node:sqlite';
import type { Magazyn, OpisZapisu } from '../wspolne/sesja.ts';

const MIGRACJE = [
  `CREATE TABLE zapisy (id TEXT PRIMARY KEY, nazwa TEXT NOT NULL, zapisano TEXT NOT NULL, data TEXT NOT NULL, partia TEXT NOT NULL, kolor TEXT NOT NULL, koniec INTEGER NOT NULL, wersja INTEGER NOT NULL, stan TEXT NOT NULL) STRICT`,
];
export class MagazynSqlite implements Magazyn {
  private readonly db: DatabaseSync;
  constructor(plik: string) {
    this.db = new DatabaseSync(plik);
    this.db.exec('PRAGMA journal_mode = WAL');
    const { user_version: jest } = this.db.prepare('PRAGMA user_version').get() as { user_version: number };
    if (jest > MIGRACJE.length) throw new Error('Plik zapisów pochodzi z nowszej wersji gry.');
    MIGRACJE.slice(jest).forEach((sql, i) => this.db.exec(`BEGIN; ${sql}; PRAGMA user_version = ${jest + i + 1}; COMMIT`));
  }
  async lista(): Promise<OpisZapisu[]> {
    return this.db.prepare('SELECT id, nazwa, zapisano, data, partia, kolor, koniec, wersja FROM zapisy ORDER BY zapisano DESC').all().map((x) => ({ ...x, koniec: !!x['koniec'] }) as unknown as OpisZapisu);
  }
  async zapisz(o: OpisZapisu, stan: string): Promise<void> {
    this.db.prepare('INSERT OR REPLACE INTO zapisy (id, nazwa, zapisano, data, partia, kolor, koniec, wersja, stan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(o.id, o.nazwa, o.zapisano, o.data, o.partia, o.kolor, o.koniec ? 1 : 0, o.wersja, stan);
  }
  async wczytaj(id: string): Promise<string | null> { return ((this.db.prepare('SELECT stan FROM zapisy WHERE id = ?').get(id) as { stan: string } | undefined)?.stan) ?? null; }
  async usun(id: string): Promise<void> { this.db.prepare('DELETE FROM zapisy WHERE id = ?').run(id); }
  zamknij(): void { this.db.close(); }
}
