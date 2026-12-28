/** Scenariusze startowe: ta sama gra, inny pierwszy dzień. */
import { podziel } from './kadencja.ts';
import { dodajZuzycie } from './przeplywy.ts';
import { pchnij } from './rozped.ts';
import { skrocKadencje } from './rzad.ts';
import { zastosuj, zmienOcene } from './skutki.ts';
import { srednia } from './sondazeGry.ts';
import { grajace, partia, zapisz, type StanGry, type Swiat } from './stan.ts';

export function zastosujScenariusz(w: Swiat, s: StanGry, id: string | undefined): void {
  const x = w.t.scenariusze.find((y) => y.id === id);
  if (!x) return;
  s.scenariusz = x.id;
  const ja = partia(s, s.gracz);
  const najwieksza = (bez: string[]): string => grajace(w, s).filter((p) => !bez.includes(p.id)).map((p) => [srednia(w, s)[p.id] ?? 0, p.id] as const).sort((a, b) => b[0] - a[0])[0]![1];
  zapisz(s, 'wydarzenie', x.wstep, undefined, true);
  switch (x.zmiana) {
    case 'rozlam': {
      const p = partia(s, najwieksza([s.gracz]));
      const ludzie = s.osoby.filter((o) => o.partia === p.id && o.izba === 0).sort((a, b) => a.lojalnosc - b.lojalnosc);
      podziel(w, s, p, ludzie.slice(0, Math.ceil(ludzie.length * 0.22)).map((o) => o.id));
      dodajZuzycie(s, p.id, 22); pchnij(s, p.id, -14, 'Rozłam');
      break;
    }
    case 'przyspieszone': skrocKadencje(w, s, 'Koalicja nie ma już większości. Parlament skraca kadencję.'); break;
    case 'skandal': dodajZuzycie(s, ja.id, 34); zmienOcene(s, ja.id, 'wiarygodnosc', -12); zmienOcene(s, ja.id, 'lider', -5); pchnij(s, ja.id, -22, 'Skandal'); for (const f of ja.frakcje) f.zadowolenie = Math.max(18, f.zadowolenie - 18); break;
    case 'pustka': ja.kasa = Math.min(ja.kasa, 60_000); ja.kredyt += ja.nowa ? 0 : 8_000_000; break;
    case 'odwilz': for (const p of grajace(w, s)) if (p.id !== ja.id && (srednia(w, s)[p.id] ?? 0) > 0.1) dodajZuzycie(s, p.id, 16); break;
  }
  zastosuj(w, s, x.skutki, s.gracz, x.nazwa);
}
